#!/usr/bin/env bash
# Prueba la migración de Creem (test) en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/creem_test/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=creem_test_check
psql -v ON_ERROR_STOP=1 -qX -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -v ON_ERROR_STOP=1 -qX -d $DB -f supabase/tests/creem_test/00_stub.sql
M="-f supabase/migrations/20261215140000_creem_test.sql -f supabase/migrations/20261216010000_creem_test_bundle.sql"
psql -v ON_ERROR_STOP=1 -qX -d $DB $M
# Aplicarlas dos veces no debe fallar (create if not exists / or replace).
psql -v ON_ERROR_STOP=1 -qX -d $DB $M
if out=$(psql -v ON_ERROR_STOP=1 -qX -d $DB -f supabase/tests/creem_test/10_apply.test.sql -f supabase/tests/creem_test/20_bundle.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "creem_test: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR" ; echo "creem_test: FALLÓ"; exit 1
fi
