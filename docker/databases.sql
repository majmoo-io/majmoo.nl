CREATE DATABASE majmoo_test;

-- A legacy .env uses the bootstrap login for both databases.
\getenv app_password POSTGRES_APP_PASSWORD
\if :{?app_password}
\getenv migration_password POSTGRES_MIGRATION_PASSWORD
\getenv test_password POSTGRES_TEST_PASSWORD
CREATE ROLE majmoo_app LOGIN PASSWORD :'app_password';
CREATE ROLE majmoo_migrate LOGIN PASSWORD :'migration_password';
CREATE ROLE majmoo_test LOGIN PASSWORD :'test_password';

REVOKE ALL ON DATABASE majmoo, majmoo_test, postgres, template1 FROM PUBLIC;
GRANT CONNECT ON DATABASE majmoo TO majmoo_app;
GRANT CONNECT, CREATE ON DATABASE majmoo TO majmoo_migrate;
GRANT CREATE ON SCHEMA public TO majmoo_migrate;
ALTER DEFAULT PRIVILEGES FOR ROLE majmoo_migrate IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO majmoo_app;

-- The test login migrates its own catalog and creates disposable schemas.
GRANT CONNECT, CREATE ON DATABASE majmoo_test TO majmoo_test;
\connect majmoo_test
GRANT CREATE ON SCHEMA public TO majmoo_test;
\endif
