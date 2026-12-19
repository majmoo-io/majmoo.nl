set -eu
test "$S3_BUCKET" != "$TEST_S3_BUCKET"
export MC_HOST_local="http://${MINIO_ROOT_USER}:${MINIO_ROOT_PASSWORD}@127.0.0.1:9000"
mc ready local
for bucket in "$S3_BUCKET" "$TEST_S3_BUCKET"; do
  mc mb --ignore-existing "local/$bucket"
  mc anonymous set none "local/$bucket"
done
