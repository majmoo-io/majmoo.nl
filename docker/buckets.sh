set -eu
test "$S3_BUCKET" != "$TEST_S3_BUCKET"
export MC_HOST_local="http://${MINIO_ROOT_USER}:${MINIO_ROOT_PASSWORD}@127.0.0.1:9000"
mc ready local
for bucket in "$S3_BUCKET" "$TEST_S3_BUCKET"; do
  mc mb --ignore-existing "local/$bucket"
  mc anonymous set none "local/$bucket"
done

# Legacy .env files have just one pair of root credentials.
if [ "$MINIO_ROOT_USER" = "$S3_ACCESS_KEY_ID" ] &&
   [ "$MINIO_ROOT_PASSWORD" = "$S3_SECRET_ACCESS_KEY" ] &&
   [ -z "$TEST_S3_ACCESS_KEY_ID$TEST_S3_SECRET_ACCESS_KEY" ]; then
  exit 0
fi
: "${TEST_S3_ACCESS_KEY_ID:?Set TEST_S3_ACCESS_KEY_ID in .env}"
: "${TEST_S3_SECRET_ACCESS_KEY:?Set TEST_S3_SECRET_ACCESS_KEY in .env}"
if [ "$MINIO_ROOT_USER" = "$S3_ACCESS_KEY_ID" ] ||
   [ "$MINIO_ROOT_USER" = "$TEST_S3_ACCESS_KEY_ID" ] ||
   [ "$S3_ACCESS_KEY_ID" = "$TEST_S3_ACCESS_KEY_ID" ]; then
  echo 'Use separate Silo root, application and test access keys.' >&2
  exit 1
fi

grant_objects() {
  mc admin policy create local "flyers-$1" /dev/stdin <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
    "Resource": ["arn:aws:s3:::$1/*"]
  }]
}
JSON
  printf '%s\n%s\n' "$2" "$3" | mc admin user add local >/dev/null
  mc admin policy attach local "flyers-$1" --user "$2" >/dev/null
}

grant_objects "$S3_BUCKET" "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY"
grant_objects "$TEST_S3_BUCKET" "$TEST_S3_ACCESS_KEY_ID" "$TEST_S3_SECRET_ACCESS_KEY"
