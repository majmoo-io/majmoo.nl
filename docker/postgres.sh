set -eu

# Check before initdb: once PG_VERSION exists, a restart skips role creation.
# Only legacy .env files omit all three passwords.
if [ -n "${POSTGRES_APP_PASSWORD+x}${POSTGRES_MIGRATION_PASSWORD+x}${POSTGRES_TEST_PASSWORD+x}" ]; then
  : "${POSTGRES_APP_PASSWORD:?Set POSTGRES_APP_PASSWORD in .env}"
  : "${POSTGRES_MIGRATION_PASSWORD:?Set POSTGRES_MIGRATION_PASSWORD in .env}"
  : "${POSTGRES_TEST_PASSWORD:?Set POSTGRES_TEST_PASSWORD in .env}"
fi

exec docker-entrypoint.sh "$@"
