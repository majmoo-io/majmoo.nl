# Majmoo.nl

Astro 7 renders the Dutch agenda (`/`), archive (`/afgelopen`) and published
listings (`/<organisation>/<event>`) on demand. A publishing agent manages events, speakers and organisations through
`/api/private`. Flyers are private S3 objects streamed through the listing's
current `/flyers/<slug>/<version>` URL.

Share the `url` returned by the publishing API, or the appropriate link from
`urls` for a co-organiser. The first organisation is primary for the agenda,
canonical tag and `url`. All links serve the same event directly, with the same
event slug, e.g. `/moskee-de-horizon/kennis-doorgeven` and `/stichting-wijsheid/kennis-doorgeven`.
Without a known organiser it uses `/agenda/kennis-doorgeven`. Repeated titles
get the event date and, if necessary, a number under all participating organisations.
Ordinary corrections keep the links. When organisers change, previous paths
redirect to the new primary (non-cached 302). Withdrawn paths stay reserved.
Addresses contain only `a-z`, `0-9` and hyphens. Accents are folded (`é` becomes
`e`, `ı` becomes `i`), other non-Latin letters such as Arabic are dropped, and an
empty result becomes `activiteit` or `organisatie`. An address is permanent after
creation, so give the first title in Latin letters and set the full title by
correction afterwards. Older addresses that were not URL-safe redirect (302) to
their clean address, including dated links and `/og` cover URLs.
The `slug` field remains the UUID for
flyer links and old `/agenda/<uuid>` bookmarks. Published bookmarks and
`/?periode=afgelopen` redirect permanently. Both periods support `q` and `stad`.

## Calendar subscription

Choose **Abonneren** on the upcoming agenda or subscribe by URL to
`https://majmoo.nl/agenda.ics`. The read-only calendar includes all upcoming
one-off events and confirmed recurring lessons for the next 90 calendar days,
including today in Amsterdam. Search, city and language filters only affect
the website. **Zet in agenda** still saves a single date.

The calendar app decides when to refresh. Check Majmoo.nl for last-minute
changes. Importing a downloaded file creates a one-time copy.

Apply migration `0013` before deploying the feed. It gives existing events
an initial revision timestamp at migration time. Later edits update the
timestamp and sequence together so unchanged entries stay stable on refresh.

## License

Copyright © 2026 Majmoo.nl contributors. The application code is free software
under the [GNU Affero General Public License, version 3 only](LICENSE)
(`AGPL-3.0-only`), without warranty.

If you run a modified version, prominently offer everyone who interacts with it
over a network free access to the corresponding source for that version. For
example, link to the exact deployed revision from the site (see section 13).

- **Brand and artwork:** The software license grants no trademark rights in the
  Majmoo.nl name or logo. All rights are reserved in the original [logo](public/brand/majmoo-mark.svg)
  and [Moonrise illustration](public/brand/moonrise.svg), including copies in the
  [design archive](docs/design/resonance-split/). Use your own branding and
  artwork for an independent site unless you have permission.
- **Event data and flyers:** The software license does not cover these materials.
  Their respective rights holders determine the terms of reuse.
- **Third-party materials:** See [third-party notices](THIRD_PARTY_NOTICES.md)
  for shadcn/ui and the Manrope font.

## Local setup

Use Node 24, npm and Docker Compose 2.30+ (for `post_start`). Run these
commands from the project root in a POSIX shell. On a fresh checkout, generate
an ignored `.env` with random local credentials. The generator refuses to
overwrite an existing file.

```sh
npm ci
node scripts/create-env.mjs
docker compose up -d --wait
npm run db:migrate
npm run db:test
npm run dev -- --host 127.0.0.1 --port 4321
```

Open <http://127.0.0.1:4321>. The development agenda starts empty. Compose
initialises PostgreSQL on loopback port 55437 and Silo on 59037. Fresh setups
use a non-admin application login, a migration login and a test login with
access only to `majmoo_test`. Each S3 client can read, write and delete objects
only in its own private bucket. `docker compose down` stops the services and
keeps their data; keep the same `.env` when reusing the volumes.

| Server environment | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Local PostgreSQL bootstrap password. |
| `POSTGRES_APP_PASSWORD`, `POSTGRES_MIGRATION_PASSWORD`, `POSTGRES_TEST_PASSWORD` | Initial role passwords, also used in the corresponding URLs. |
| `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `TEST_DATABASE_URL` | App and migration URLs for `majmoo`, plus the separate `majmoo_test` URL. |
| `SITE_ORIGIN` | Origin for absolute listing URLs and the privacy form. Match the public origin exactly, including its port, without a trailing slash. |
| `UMAMI_ENABLED` | Optional. Omit to keep pageviews off. Read [Pageviews and privacy](#pageviews-and-privacy) before enabling. |
| `PUBLISH_TOKEN`, `TEST_PUBLISH_TOKEN` | Distinct bearer credentials for development and tests. |
| `S3_ENDPOINT`, `S3_REGION` | Path-style S3 endpoint and signing region (`us-east-1` locally). |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` | Local Silo administrator credentials. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Application object credentials. |
| `TEST_S3_ACCESS_KEY_ID`, `TEST_S3_SECRET_ACCESS_KEY` | Test object credentials. |
| `S3_BUCKET`, `TEST_S3_BUCKET` | Separate private development and test buckets. |

Keep `.env` private. Environment variables already set in the shell take
precedence. After changing `src/server/schema.ts`, run
`npm run db:generate -- --name=change_name`, review the SQL under `drizzle/`,
then apply `npm run db:migrate` and `npm run db:test` to their respective databases.

### Upgrading an existing local setup

Back up the two databases and buckets. Keep the existing `.env` and run
`docker compose up -d --wait`, `npm run db:migrate` and `npm run db:test`.
This updates the service images while preserving the original volumes, shared
logins and storage ownership. Fresh Silo volumes run as UID 1000.

To switch an older setup to separate logins:

1. Export `majmoo` and `majmoo_test` separately with `pg_dump -U majmoo
   --no-owner --no-acl -d <database>` and mirror both buckets to a private
   backup. Stop the old stack with `docker compose down`.
2. Use a separate checkout with a new `.env` and a different Compose project
   name: `docker compose -p majmoo-fresh up -d --wait`. Keep using
   `-p majmoo-fresh` for this project.
3. Before migrating, restore each dump using `psql -v ON_ERROR_STOP=1` as
   `majmoo_migrate` in `majmoo` or `majmoo_test` in `majmoo_test`. Restore
   the objects to their matching buckets, then run both migration commands.
   Keep the old `.env` and volumes until you have verified listings and flyers.

Upgrade the app and publishing client together with migrations `0004` and `0005`.
They preserve existing event URLs and effective locations, treating blank
legacy address fields as unknown. Previous
organisers keep their IDs. The old `places` data remains in `legacy_places`
for recovery; `/api/private/places`, `venueId` and `organiserId` are retired.
Migration `0006` adds attendance fields. Existing listings start with all
three answers unknown. Migration `0007` adds optional social links to
organisations and their event snapshots. Existing records start with no links.
Migration `0009` adds optional spoken languages. Existing events and saved
lessons have no confirmed language until one is supplied. Migration `0010`
lets corrections remember if a one-off has already started. Migration `0011`
adds livestream links. Existing events start with an empty list.

## Pageviews and privacy

The [middleware](src/middleware.ts) counts successful public HTML GETs when
`UMAMI_ENABLED=true`, `SITE_ORIGIN=https://majmoo.nl` and the actual Host is
`majmoo.nl` (optionally `:443`). Collection defaults to off. The browser never
contacts Umami. The [server](src/server/pageviews.ts) sends the property ID,
site hostname and public path with a fixed User-Agent. Umami sees the server's
network connection and the time of each report. Use **pageviews** in the
dashboard. Visitor, device and location reports cannot describe the audience.

Reloads and searches count again. Query strings, fragments, titles, referrers
and visitor headers stay out of reports. Co-organiser links use the same
lecture path; dated archive pages keep their date. Redirects, errors, feeds,
assets, APIs, recognised crawlers and prefetches are excluded. Counts are
approximate: cache restores and failed sends may be missed, and some bots
can look like visitors. Each process allows 16 pending reports, with a
two-second timeout and no retries. A delivery failure leaves the page available.

New server-rendered pages count under their Astro route pattern by default.
Pass a trusted public `path` to `Site` for separate dynamic page totals.
Never use arbitrary request data for that path. Set `Astro.locals.pageviewPath = false`
in private or sensitive pages before rendering. Check coverage separately if a
new page bypasses middleware through prerendering or caching.

The [Dutch privacy page](src/pages/privacy.astro) lets visitors opt out even
when reporting is off. Only an objection sets `majmoo_opt_out=1`, a host-only
HTTP-only cookie at `/` with `SameSite=Lax`, `Secure` on HTTPS and a one-year
lifetime. Opting back in deletes it. A redirect checks the resulting cookie;
the page offers a retry if the choice did not persist.

Majmoo.nl (info@majmoo.nl) uses legitimate interest to measure page popularity
and improve the agenda. The owner confirmed the [standard terms](https://umami.is/dpa)
and [Hobby retention of six months](https://umami.is/pricing). Review the notice
before changing the plan, purpose, data or recipient.

Keep the public Host and forward HTTPS from the trusted proxy. On Qurtuba,
`UMAMI_RELAY=true` selects the private `majmoo-umami` service. Only the relay
can reach the collector at `https://gateway.umami.is/api/send`. There is no
fallback on failure. Without the relay flag the server sends directly to
that same HTTPS endpoint. Check the [intercepted build test](tests/pageviews.spec.ts),
verify opt-out and confirm acknowledgements on real traffic. Unset
`UMAMI_ENABLED` to stop reporting.

See [decision 0014](decisions/accepted/0014-server-side-pageviews.md).

## Docker image

The [Dockerfile](Dockerfile) builds the standalone Astro server on Node 24.
It installs production dependencies separately for each platform and copies
Node and the app into a minimal glibc image without npm or a shell. The server
runs as UID/GID 65532 on port 4321. PostgreSQL and S3 run separately.

```sh
docker build -t majmoo:local .
docker run --rm --read-only --cap-drop=ALL --security-opt=no-new-privileges \
  --env-file /path/to/majmoo.env -p 127.0.0.1:4321:4321 majmoo:local
```

Keep the runtime file outside the checkout. Supply `DATABASE_URL`, `SITE_ORIGIN`,
`PUBLISH_TOKEN`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY` and `S3_BUCKET` at startup. Use addresses reachable
from the container: `127.0.0.1` inside it points to the container itself.
Set `SITE_ORIGIN` to the public origin used in published links.

Before deploying, run `npm ci` and `npm run db:migrate` once from the matching
source revision using `MIGRATION_DATABASE_URL` for the migration role.
Supply a separate runtime `DATABASE_URL` with only the required schema usage,
function execution and table permissions. When both URLs are set, they must
specify the same host, port and database.
Scope S3 access to `GetObject`, `PutObject` and `DeleteObject` on the flyer
bucket's objects. Without `ListBucket`, AWS S3 can report a missing original
as access denied. A still-linked flyer then returns 503; withdrawn or
superseded links return 404 before contacting storage. Starting a replica
does not run migrations.

The Docker health check requests a static brand asset from the local server.
Check `/` separately for database readiness. Public database failures return
503. The server logs a generated request ID and error category rather than
the failed query or its parameters. At the HTTPS proxy, rate-limit
`/api/private/` per client and cap request bodies at 12 MiB, matching the
standalone server. This leaves room for multipart framing on 10 MiB flyers.

### GitHub Actions and GHCR

[CI](.github/workflows/ci.yml) runs `npm audit`, Astro diagnostics, unit tests,
the production build and Chromium tests on pull requests. It builds one OCI
archive and scans both Linux platforms with Trivy. On disposable services,
CI applies migrations with the migration login, runs Chromium tests with
the test login and smoke-tests both images with the restricted application
login. High and critical findings block release.

The [Docker workflow](.github/workflows/docker.yml) runs the same checks before
publishing `ghcr.io/majmoo-io/majmoo.nl` for Linux amd64 and arm64:

| Git push | Image tags |
| --- | --- |
| `main` | `sha-<first seven characters of the commit>` and `latest` if still at the tip of `main` |
| Version tag such as `v1.0.0` | `v1.0.0` and the matching `sha-…` tag |

The publisher checks the archive's index digest against the CI build and
copies both platforms to GHCR without rebuilding. CI retains the archive for
one day. After it expires, rerun **all jobs** to rebuild and recheck it.
Builds queue per ref. Re-running an older commit on `main` only publishes its
revision tag. Deleting a branch or tag does not publish an image.

Only the publish job needs `packages: write`. It uses the repository's built-in
`GITHUB_TOKEN`. If the package already exists, grant this repository write
access in its Actions settings. For a private package, authenticate Docker
to `ghcr.io` with package read access before pulling.

```sh
docker pull ghcr.io/majmoo-io/majmoo.nl:latest
```

For deployments, use a specific revision tag or digest in place of `latest`.

## Verification

With Compose running:

```sh
npx playwright install chromium
npm run db:test
npm test
npm run check
npm run build
npm run e2e
E2E_BUILT=1 npm run e2e
```

Playwright starts its own server on `127.0.0.1:4322`, using the test database,
bucket and token for the server and workers. Test records and files persist
there. Use explicit database hosts: the isolation check rejects unspecified
addresses (`0.0.0.0`, `::` and equivalent forms) in either database URL.
The last command exercises the existing Node build instead of Astro dev.
For a local build using development settings, stop the dev server and run
`HOST=127.0.0.1 PORT=4321 node ./dist/server/entry.mjs`.

The npm overrides in [package.json](package.json) select `css-select` 7 with
patched `domutils` and `css-what` for SVGO, plus a patched `esbuild` for
Drizzle Kit's loader. When those tools
adopt patched versions directly, remove the respective override and verify
`npm audit`, the production build and the migration commands.

## Publishing over HTTP

Run this example against the **isolated** build after the tests finish. In one
terminal, preload the same environment checks and substitutions as Playwright:

```sh
HOST=127.0.0.1 PORT=4322 node --import ./playwright.config.ts ./dist/server/entry.mjs
```

In another terminal, use `curl`, `jq` and two local originals (`flyer.png` and
`flyer.pdf`). Run the following blocks in order. The helper supplies the
`Authorization: Bearer …` header on stdin. For real submissions, use the
target server's origin and `PUBLISH_TOKEN` instead.

```sh
. ./.env
base=http://127.0.0.1:4322
api="$base/api/private"
agent() {
  printf 'Authorization: Bearer %s\n' "$TEST_PUBLISH_TOKEN" | curl -sS -H @- "$@"
}
json() { agent -H 'Content-Type: application/json' "$@"; }
key=$(node -p 'crypto.randomUUID()')
title="Avondles $key"
date=2099-12-18
```

### Look up references and publish

Search `speakers` and `organisations` by name or alias (`?q=...`). Reuse matching
records and check ambiguous results before choosing an ID. Only `name` is
required to create either reference. An organisation may have a `description`
and any combination of `address`, `postalCode` and `city`. Use `PATCH` on
`/organisations/<id>` to change fields or clear optional ones with `null`.
The generated organisation slug survives renames.

An organisation can publish an ordered `socials` list, for example
`[{"label":"Instagram","url":"https://www.instagram.com/voorbeeld/"}]`.
Use a descriptive platform name and an HTTPS URL without credentials.
On the organisation, `PATCH` replaces the supplied list, `[]` clears it and
omitting it keeps the links. Each event saves the links with the organiser's
name and description. Resubmit `organiserIds` on the event to refresh these.

Set `showOrganiser: true` on an event or series to show the first linked
organiser alongside the location on the homepage agenda. It defaults to
`false`; an event lookup returns the current value. An omitted correction
keeps it, and `{"revision":1,"changes":{"showOrganiser":false}}` turns it off.

Here we create test records
with unique aliases before looking them up.

```sh
json -d "{\"name\":\"Zahra\",\"aliases\":[\"$key\"]}" "$api/speakers"
json -d "{\"name\":\"De Bron\",\"aliases\":[\"$key\"],\"address\":\"Singel 11\",\"city\":\"Leiden\"}" "$api/organisations"
json -d "{\"name\":\"Stichting Wijsheid\",\"aliases\":[\"partner-$key\"]}" "$api/organisations"
speaker=$(agent "$api/speakers?q=$key" | jq -er 'select(length == 1) | .[0].id')
primary=$(agent "$api/organisations?q=$key" | jq -er --arg key "$key" '.[] | select(.aliases | index($key)) | .id')
partner=$(agent "$api/organisations?q=partner-$key" | jq -er 'select(length == 1) | .[0].id')

listing=$(jq -nc --arg key "$key" --arg title "$title" --arg date "$date" \
  --arg speaker "$speaker" --arg primary "$primary" --arg partner "$partner" \
  '{key:$key,title:$title,kind:"Les",date:$date,startTime:"19:30",
    speakerIds:[$speaker],organiserIds:[$primary,$partner],spokenLanguages:["nl","ar"],
    womenInPerson:true,menInPerson:true,online:null,
    locationName:"Congrescentrum",address:"Voorbeeldstraat 12",postalCode:"3011 AB",city:"Rotterdam"}')
published=$(json -d "$listing" "$api/events")
url=$(printf '%s' "$published" | jq -er '.url')
revision=$(printf '%s' "$published" | jq -er '.revision')
curl -fsS -o /dev/null -w '%{http_code}\n' "$url"  # 200, immediately
```

Supply a stable `key` per one-off event or series, `title`, `kind` (`Les` or `Lezing`)
and `date` (`YYYY-MM-DD`). The key must be one URL-safe segment of 1–200 ASCII
characters (`A-Z`, `a-z`, `0-9`, `.`, `_`, `~`, `-`), excluding `.` and `..`.
Times use `HH:mm` in the organiser's timezone (default `Europe/Amsterdam`). For an overnight event include both
`endDate` and `endTime`. Optional references may be omitted. Supply the actual
event location independently: omit any unknown fields. Only copy a reference
address when confirmed for this event. Nothing is inherited automatically.
Blank location fields, invalid keys, unknown IDs and duplicate links
return 422 on creation with a field and message. Missing or invalid credentials
return 401. Private JSON requests are limited to 1 MiB, including streamed
bodies. A larger payload returns 413 (`json_too_large`); malformed JSON
returns 400 (`invalid_json`). Flyer uploads use a separate multipart limit.

### International lesson times

Enter the date and clock times just as announced. For an international lesson
include its confirmed IANA `timeZone`, for example `Asia/Riyadh`, `Africa/Casablanca`,
`America/New_York` or `UTC`. Do not convert the flyer to Dutch time first. If the
zone is unclear, check with the organiser. Ambiguous abbreviations such as `CST`,
numeric offsets, invalid zones and nonexistent explicit local times return 422.
The Dutch dates and calendar exports must also fit years 0001 through 9999.

```json
{
  "key": "al-fatiha-2027", "title": "De uitleg van Al-Fatiha", "kind": "Les",
  "date": "2027-03-19", "startTime": "20:00", "endTime": "21:30", "timeZone": "Asia/Riyadh",
  "online": true, "womenInPerson": false, "menInPerson": false,
  "recurrence": { "frequency": "weekly", "weeks": 4 }
}
```

In the Netherlands this lesson starts at 18:00 in March and 19:00 in April.
All readers see Dutch time, even when the Dutch date differs. Calendar downloads
use UTC instants for timed lessons. An untimed date remains a date reminder.
Only explicitly online-only lessons receive the “(Nederlandse tijd)” label.
When the Dutch clock repeats an hour in autumn, the reader distinguishes
`zomertijd` from `wintertijd`. A series whose Dutch weekday can shift shows the
cadence without promising a fixed weekday.

Private lookup returns the original `date`, `timeZone`, `startTime`, `endDate`
and `endTime`. Use source dates for lookup, exceptions, breaks, `until`,
`nextDate`, `skippedDates`, `confirmBy` and dated links. A `PATCH` without
`timeZone` keeps it. Changing it reinterprets the supplied wall clock in the new
zone; started occurrences in a series keep their old schedule. An omitted end
expires at the start of the next day in the source zone.

### Spoken languages (Voertaal)

Set `spokenLanguages` to the languages actually spoken, in display order.
For example, `["nl","ar"]` appears as **Nederlands en Arabisch** and matches
either `?taal=nl` or `?taal=ar`. An Arabic class taught in Dutch takes `["nl"]`.
Do not infer the language from the title, speaker, venue or flyer language.

Use two- or three-letter language codes with a Dutch name in Node's Intl data
(e.g. `nl`, `ar`, `tr`, `en`, `rif`, `ary`). Lookup returns normalized codes:
`NLD` becomes `nl`. Empty arrays, duplicate languages (including aliases),
unrecognized codes, region tags and placeholders such as `mul` return 422.
Omit the field on creation or send `null` for unknown. On `PATCH`, omit it
to keep the list, send the complete replacement list or use `null` to clear it.

For a series, lookup returns the default and the exceptions. A date inherits
the default unless its exception supplies a list or explicitly sets `null`.
Only the next lesson determines the upcoming filter match. Each archived
lesson keeps its own languages. Once a one-off has started, changing its
languages returns 422. Correcting its date or time to a future start does
not unlock its languages or attendance answers.

### Attendance

Set `womenInPerson`, `menInPerson` and `online` independently for a lesson
or lecture. Use JSON `true` (Ja), `false` (Nee) or `null` (Onbekend). Only use
`false` when the source explicitly rules out that option. Omitted answers
start as unknown, even when an address is known. A private event lookup
returns all three answers.

On `PATCH`, omitted answers keep their current values. For example,
`{"revision":1,"changes":{"online":null}}` clears just the online answer.
On a series these fields are the defaults. A date exception inherits omitted
answers; use `null` to mark a previously known option unknown for that date.
Started lessons keep the answers they had when they began. For a one-off,
changing an answer from the scheduled start onward returns 422. Other
corrections can still be made. A date without a start time begins at
the start of the local day in the event's timezone.

### Livestream links

For a hybrid or online-only lesson, set `online: true` and supply the stream
or channel the organiser announced for this lesson. Leave `livestreams` out
when no destination is known. The reader still shows **Online te volgen: Ja**.
Never infer a destination from an organiser's social links.

```json
{
  "online": true,
  "livestreams": [
    {"label": "YouTube", "url": "https://www.youtube.com/@voorbeeld/live"},
    {"label": "Mixlr", "url": "https://mixlr.com/voorbeeld"}
  ]
}
```

Use any platform, in display order. Labels are trimmed and must contain visible text.
Use absolute HTTPS URLs without credentials. Invalid entries, duplicate
normalized URLs and nonempty lists without online attendance return 422.

`PATCH /api/private/events/<key>` replaces the whole list. For example,
`{"revision":2,"changes":{"livestreams":[]}}` clears it. Omission keeps it,
except that changing `online` to `false` or `null` clears the links. A one-off's
links can be corrected even during or after the lesson.

On a series the list is the default for unstarted lessons. An exception can
override it, use `[]` for no link or omit it to inherit. Offline and unknown
dates never show inherited links. To change only one lesson's links, look up
`GET /api/private/events?date=2027-01-22` using the **actual source date**
after any move. Use `lessonLivestreams` for that lesson, `livestreams` for the
series default and the returned `revision` for the correction:

```json
{"revision":3,"changes":{"lessonDate":"2027-01-22","livestreams":[{"label":"Telegram","url":"https://t.me/voorbeeld"}]}}
```

Send only `lessonDate` and `livestreams` in `changes`. This preserves moves
and other exceptions and works at any time, including on archived lessons
from paused, stopped or ended series. Only real online lessons qualify.
Use `[]` to remove links. This does not change attendance or reopen a series.

### Attach and replace

`PUT` takes multipart fields `revision` and `file`. Use the correct MIME
type (`image/jpeg`, `image/png`, `image/webp` or `application/pdf`). The server
checks the signature (422 on mismatch) and accepts at most 10 MiB per file
(413 above that). Each successful write returns the new revision. Attachments
also return a same-origin `flyerUrl`. `HEAD` checks the current flyer using
only S3 metadata. Like `GET`, it returns `Cache-Control: no-store` and a 404
for a replaced flyer or a withdrawn listing.

```sh
upload="$api/events/$key/flyer"
attached=$(agent -X PUT -F "revision=$revision" -F 'file=@flyer.png;type=image/png' "$upload")
first=$(printf '%s' "$attached" | jq -er '.flyerUrl')
revision=$(printf '%s' "$attached" | jq -er '.revision')
curl -fsS "$base$first" | cmp - flyer.png

replaced=$(agent -X PUT -F "revision=$revision" -F 'file=@flyer.pdf;type=application/pdf' "$upload")
current=$(printf '%s' "$replaced" | jq -er '.flyerUrl')
curl -sS -o /dev/null -w '%{http_code}\n' "$base$first"  # 404
curl -fsS "$base$current" | cmp - flyer.pdf
```

### Recover the revision, correct and withdraw

Search by title and date to resume later. Each authenticated result includes
the current `revision`, `urls`, the event location and ordered `speakerIds` and
`organiserIds`. Check the match before editing. `PATCH` changes only supplied fields.

`changes.speakerIds` replaces the entire list in the supplied order and
refreshes **all** speaker names from the current records. To add a speaker
after a rename, append their ID to the recovered array and submit the full
array with the revision from that result. Send `[]` to remove every speaker.
Omit `speakerIds` to keep the existing links and name snapshots.

`changes.organiserIds` works the same way, refreshing names and descriptions.
Reorder it to change the primary, or send `[]` for an unorganised listing.
An event's `locationName`, `address`, `postalCode` and `city` can each be cleared
with `null`. Blank strings return 422 on correction too.

```sh
found=$(agent -G --data-urlencode "title=$title" --data-urlencode "date=$date" "$api/events" \
  | jq -ce 'select(length == 1) | .[0]')
key=$(printf '%s' "$found" | jq -er '.key')
revision=$(printf '%s' "$found" | jq -er '.revision')
change="{\"revision\":$revision,\"changes\":{\"startTime\":\"20:00\"}}"
corrected=$(json -X PATCH -d "$change" "$api/events/$key")
printf '%s' "$corrected" | jq .
json -d "$listing" "$api/events"                        # duplicate: 200, revision 4
json -X PATCH -d "$change" -w '\n%{http_code}\n' "$api/events/$key"  # stale: 409

revision=$(printf '%s' "$corrected" | jq -er '.revision')
json -X DELETE -d "{\"revision\":$revision}" "$api/events/$key"
curl -sS -o /dev/null -w '%{http_code}\n' "$url"           # 404
curl -sS -o /dev/null -w '%{http_code}\n' "$base$current"  # 404
json -d "$listing" "$api/events"                        # duplicate: 200, withdrawn
```

A repeated create returns the existing receipt without rewriting the listing,
even after withdrawal. For example, the last request returns HTTP 200:

```json
{"key":"<key>","slug":"<uuid>","revision":5,"state":"withdrawn","url":"http://127.0.0.1:4322/de-bron/avondles-<key>","urls":["http://127.0.0.1:4322/de-bron/avondles-<key>","http://127.0.0.1:4322/stichting-wijsheid/avondles-<key>"]}
```

A stale revision or an edit to a withdrawn listing returns HTTP 409:

```json
{"code":"revision_conflict","field":"revision","message":"Deze activiteit is al gewijzigd of ingetrokken."}
```

### Publish a lesson series once

`POST /api/private/events` accepts an optional `recurrence`:

```json
{
  "key": "woensdag-voorjaar-2027", "title": "Arabisch voor beginners", "kind": "Les",
  "date": "2027-01-06", "startTime": "19:30", "endTime": "21:00", "city": "Utrecht",
  "spokenLanguages": ["nl"],
  "womenInPerson": true, "menInPerson": true, "online": false,
  "recurrence": {
    "frequency": "weekly", "weeks": 6, "confirmEveryMonths": 3,
    "exceptions": [
      {"date": "2027-01-13", "cancelled": true},
      {"date": "2027-01-20", "moveTo": "2027-01-22", "startTime": "20:00", "city": "Leiden", "online": true,
       "spokenLanguages": ["nl", "ar"]}
    ],
    "breaks": [{"from": "2027-01-25", "to": "2027-01-31"}]
  }
}
```

`frequency` is `daily`, `weekly`, `biweekly` (every two weeks) or `monthly`
(same day number, skipping short months). Use `weeks` counted from the first
date, `until` for an inclusive last start date, or neither to continue indefinitely.
Breaks are inclusive and apply after moves. Cancellations don't extend the course.
An old anchor establishes the pattern without inventing past attendance.
The agenda shows only the next unexpired lesson. The series page shows up to
three more confirmed dates. Elapsed dates have `/YYYY-MM-DD` archive links
using their actual start dates and the series' current flyer.

`GET /api/private/events?date=2027-01-22` finds the series by actual date.
The result contains the anchor, rule, `nextDate`, `confirmBy`, `seriesStatus`
(`active`, `awaiting_confirmation`, `stopped`, `ended`) and any clock-gap
`skippedDates` found while looking ahead. Use `?seriesStatus=awaiting_confirmation`
for the confirmation queue. The organiser's wall times are preserved across clock
changes. A later missing time is skipped; a duplicated time uses the first instant.

Use the current revision for each `PATCH /api/private/events/<key>`. For example:

```json
{"revision":1,"changes":{"recurrence":{"exceptions":[{"date":"2027-02-03","startTime":"18:00","locationName":"Zaal B"}]}}}
```

- Each supplied exception replaces that original date's exception; other dates
  survive. Use `{"date":"2027-02-03","reset":true}` to restore the normal lesson.
  Supply a complete `breaks` array to change holidays, or `[]` to lift them.
- Shared details apply to unstarted lessons. The anchor and cadence stay fixed.
  Update `weeks` or `until` inside `changes.recurrence`; clear a limit with
  `null` when switching or making an unfinished course open-ended.
- Optional `confirmEveryMonths` counts from the later of publication and the
  first lesson. The series pauses when `confirmBy` begins in the event's timezone.
  `{"revision":2,"changes":{"confirm":true}}` starts a new interval today.
  Enabling checks later starts the interval on that edit; changing the interval
  keeps its origin. Clear checks with `null`. An overdue change requires confirmation.
  Late confirmation never backfills missed dates.
- `{"revision":3,"changes":{"stop":true}}` permanently stops new starts.
  Ongoing lessons finish normally. Start a new series after a stop or expiry.
  Use a plain `DELETE` to withdraw all dates, links and the flyer immediately.

### Cancellations

For **one lesson in a series**, set `{"date":"2027-01-13","cancelled":true}`
in `changes.recurrence.exceptions`, using the original date even after a move.
The agenda shows **Geannuleerd** at the last advertised time and place. The
series link advances at expiry. A `reset` restores the regular lesson; to
restore a move or other changes, supply the complete exception again.

For **a one-off event or the entire series**, send `DELETE /api/private/events/<key>`
with `{"revision":3,"cancelled":true}` using the current revision. This withdraws
the listing and leaves one notice on the agenda and existing links. A series
uses the first unexpired confirmed lesson at withdrawal, if any. The notice
expires at the scheduled end or, without an end time, at the next midnight
in the event's timezone. Cancelled dates stay out of the archive and calendars.

To **remove a mistaken notice**, send another `DELETE` with just the new
revision, e.g. `{"revision":4}`. The listing stays withdrawn. Repeated and
stale requests return 409. A plain withdrawal from the start is silent and
hides the page immediately. Previously saved calendar entries and cached
link previews may persist.

## WhatsApp drafts in Telegram

The optional worker sends Dutch copy to one editor in a private bot chat.
Copy the whole Telegram message, including the asterisks, and post it manually
to the WhatsApp channel. The link uses the existing Majmoo preview. WhatsApp
controls whether a preview appears. No message goes directly to WhatsApp.

- **✅ Gedeeld** confirms the version you posted. For a first announcement,
  this includes the linked practical details and the full series schedule.
  Until then, changes refresh the same draft. After confirmation a relevant
  change creates a separate update relative to the last shared facts.
- **⏭️ Overslaan** dismisses this version. Skipped details stay out of unrelated
  corrections until they change again. **🔗 Bekijken** opens the current listing.
- If Telegram says the draft changed, check the latest version against what
  you actually posted. Correct older or edited WhatsApp posts manually before
  confirming. The bot cannot observe posts or subscribers.

### Publishing facts for drafts

Use the following optional fields in `POST`, `PATCH` changes or a dated
exception. They affect the draft only. Check both when changing the time or
language. Use confirmed names, including the spellings Sheikh and Ustadh.

```json
{
  "startTime": "16:35",
  "afterPrayer": "Maghrib",
  "translationCredit": "Arabisch met Nederlandse vertaling door Ustadh Ayub As Somali."
}
```

`afterPrayer` accepts `Fajr`, `Dhuhr`, `Asr`, `Maghrib` or `Isha`. Here 16:35
is the prayer time used for the reminder; the lecture follows the prayer.
Omit an unknown time. For a confirmed lecture time, set `afterPrayer` to
`null` and use `startTime` for the lecture. `translationCredit` is one
verified line (up to 240 characters) replacing the generic language line.
It does not add a speaker. Clear it with `null`. On a new or replacement
exception omission inherits the default; `null` clears it for that date.
Authenticated lookup returns set values and the stored exceptions.

Follow [Cancellations](#cancellations) for confirmed cancellations. If the
listing was shared, the worker prepares a notice. Removing the public notice
retires a pending draft. Correct any posted WhatsApp message manually.

### Private worker setup

Keep the worker disabled until activation is authorised. First review the
editor and speaker data that will be sent to Telegram. With the editor's
permission, try a synthetic listing in an isolated database and a dedicated
private test chat. Check copy and paste on a phone in a private conversation.
Never use a public channel for this test.

1. Apply migrations with the migration role. Provision a separate login with
   `CONNECT` and schema `USAGE`. Use a direct PostgreSQL connection or session
   pooling for the advisory lock. Example grants, adapting the role names:

   ```sql
   REVOKE ALL ON channel_drafts, channel_worker FROM majmoo_app;
   GRANT SELECT, INSERT, UPDATE ON channel_drafts, channel_worker TO majmoo_channel;
   GRANT SELECT (key, state, cancelled, revision, revised_at, title, kind, date,
     time_zone, start_time, end_time, end_date, recurrence, location_name,
     address, postal_code, city, women_in_person, men_in_person, online,
     livestreams, spoken_languages, after_prayer, translation_credit)
     ON events TO majmoo_channel;
   GRANT SELECT (event_key, position, path) ON event_paths TO majmoo_channel;
   GRANT SELECT (event_key, position, name, speaker_id) ON event_speakers TO majmoo_channel;
   GRANT SELECT (event_key, position, name) ON event_organisers TO majmoo_channel;
   ```

2. Use a dedicated bot without a webhook or another poller. Have the editor
   start it. Verify the private chat ID and sender ID independently. They must
   match. Keep `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_EDITOR_ID`
   and `CHANNEL_DATABASE_URL` in the worker's deployment secrets. Set
   `SITE_ORIGIN=https://majmoo.nl`. Keep these credentials and outbound
   Telegram access out of the web process. Allow the worker only its database,
   DNS and HTTPS to `api.telegram.org`. Disable request URL and payload logging.
3. Run one separate process with `CHANNEL_ENABLED=true` and the command
   `node src/channel/main.ts` (`npm run channel` from source). In the app image
   override the web command and disable its HTTP health check. Monitor the
   process and the timestamps below. Allow a pending long poll to finish
   on shutdown. A second consumer exits without taking over.

The first run excludes every existing key in one transaction. Newly published
listings are processed on the next sweep, normally within 15 seconds. Restarts
resume the stored decisions. Telegram failures never block publishing.

### Status, recovery and rollback

Run `node src/channel/main.ts status` privately with the worker database URL
and site origin. `active` means initialisation took place. Check `lastSweep`,
`lastPoll`, `pollError` and `attention` for stale timestamps or blocked keys.
Polling and retryable edits back off up to five minutes, respecting longer
Telegram retry intervals. `retiring` removes the buttons after a decision.
A deleted pending message is recreated once. `manual` means the draft could
not be represented safely: check the facts, shorten oversized fields or post
manually. A corrected listing is checked again automatically.

Stop the worker before these commands. Use the publishing key, after checking
the current facts, including any older prayer reminder:

```sh
node src/channel/main.ts prepare <key>
node src/channel/main.ts shared <key>
node src/channel/main.ts retry <key>
```

- `prepare` opts in a historical listing or resets an accidental confirmation
  to a new first announcement. `shared` records the full current listing as
  already shared. These replace prior sharing history. Choose one only after
  reconciling the channel and resolving any active buttons.
- `uncertain` means a send might have arrived. Check the chat, delete any
  untracked duplicate and use `retry` only if a replacement is needed.
  If already posted, reconcile and use `shared` for an eligible current listing.
  For `failed`, fix permissions or delivery configuration before `retry`.
  If the replacement message was also deleted, `retry` authorises a fresh
  message. A Telegram delivery rate limit pauses all drafts in the same chat.
  Restart the worker to resume processing. Old buttons cannot confirm a new draft.

For rollback, stop the worker and unset `CHANNEL_ENABLED`. Keep the additive
schema and state for a later restart. Running sweeps clear redundant payloads
30 days after expiry, withdrawal or stop, once any cancellation notice has
expired. An excluded key and revision prevent replay. Telegram has its own
message retention; delete old chat messages separately. See the
[workflow and examples](docs/superpowers/specs/2026-12-22-whatsapp-channel-drafts-design.md).
