#!/usr/bin/env bash
set -euo pipefail

image=$1
arch=$2
origin=http://127.0.0.1:4321
echo "Smoke-testing $image on linux/$arch"
container=$(docker run --detach --pull=never --platform "linux/$arch" --network host \
  --read-only --cap-drop=ALL --security-opt=no-new-privileges \
  -e DATABASE_URL="${DATABASE_URL:?}" -e PUBLISH_TOKEN="${PUBLISH_TOKEN:?}" \
  -e S3_BUCKET="${S3_BUCKET:?}" -e S3_REGION="${S3_REGION:?}" -e S3_ENDPOINT="${S3_ENDPOINT:?}" \
  -e S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:?}" -e S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:?}" \
  -e SITE_ORIGIN="$origin" "$image")
trap 'docker logs "$container"; docker rm -f "$container"' EXIT

docker exec "$container" node -e '
  const assert = require("node:assert/strict");
  const { existsSync } = require("node:fs");
  assert.notEqual(process.getuid(), 0);
  assert.equal(process.arch, { amd64: "x64", arm64: "arm64" }[process.argv[1]]);
  for (const shell of ["/bin/sh", "/bin/bash", "/bin/ash", "/usr/bin/sh"]) {
    assert(!existsSync(shell), `unexpected shell: ${shell}`);
  }
  for (const dir of process.env.PATH.split(":")) {
    assert(!existsSync(`${dir}/npm`) && !existsSync(`${dir}/npx`), `npm tooling in ${dir}`);
  }
  for (const dir of ["/usr/local/lib", "/usr/lib", "/app"]) {
    assert(!existsSync(`${dir}/node_modules/npm`), `npm package in ${dir}`);
  }
  require("sharp")({ create: { width: 1, height: 1, channels: 3, background: "white" } })
    .png().toBuffer().then(bytes => assert.equal(bytes.toString("ascii", 1, 4), "PNG"));
' "$arch"

for ((i = 0; i < 60; i++)); do
  health=$(docker inspect --format '{{.State.Health.Status}}' "$container")
  [[ "$health" == starting ]] || break
  sleep 1
done
if [[ "$health" != healthy ]]; then
  echo "Expected healthy container, got $health" >&2
  exit 1
fi

check() {
  local status
  status=$(curl -sS -w '%{http_code}' -o "$2" "$origin$3" --max-time 15 "${@:4}")
  if [[ "$status" != "$1" ]]; then
    echo "Expected HTTP $1 for $3, got $status" >&2
    return 1
  fi
}
check 200 /dev/null /brand/moonrise.svg --retry 10 --retry-delay 1 --retry-connrefused
check 200 "$RUNNER_TEMP/agenda.html" /
grep -Fq 'Agenda · Majmoo.nl' "$RUNNER_TEMP/agenda.html"
cover=$(grep -oE '/og/agenda\.jpg\?v=[a-f0-9]+' "$RUNNER_TEMP/agenda.html" | head -n 1)
check 200 "$RUNNER_TEMP/agenda.jpg" "$cover"
node -e 'require("node:assert/strict").equal(require("node:fs").readFileSync(process.argv[1]).readUInt16BE(), 0xffd8)' "$RUNNER_TEMP/agenda.jpg"
check 401 /dev/null /api/private/events
check 200 /dev/null '/api/private/events?title=container-smoke' -H "Authorization: Bearer $PUBLISH_TOKEN"
