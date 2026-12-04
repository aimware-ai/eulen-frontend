#!/bin/sh
# Applies eulen-backend's auth bootstrap to the test database, in the order its entrypoint does
# (`vendors/supabase_auth/image/entrypoint.sh` step 4): the roles and schema, then the
# `email_verified` access-token hook. The two .sql files are copied unchanged from eulen-backend
# `vendors/supabase_auth/sql/` (commit aff88958); see README.md beside this directory.
set -eu
export PGOPTIONS="-c eulen.auth_admin_password=${AUTH_DB_ADMIN_PASSWORD:?}"
for file in /eulen-sql/0001_auth_roles.sql /eulen-sql/0002_email_verified_hook.sql; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$file"
done
