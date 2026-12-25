#!/usr/bin/env bash
# Prueba la migración de Creem REAL en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/creem_live/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=creem_live_check
P="psql -v ON_ERROR_STOP=1 -qX"
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f supabase/tests/creem_test/00_stub.sql -f supabase/tests/creem_live/00_stub_extra.sql
M="-f supabase/migrations/20261215140000_creem_test.sql -f supabase/migrations/20261216010000_creem_test_bundle.sql -f supabase/migrations/20261216120000_creem_live.sql -f supabase/migrations/20261216140000_creem_live_paid_check.sql -f supabase/migrations/20261225130000_cancel_keeps_paid_time.sql"
$P -d $DB $M
# Aplicarlas dos veces no debe fallar.
$P -d $DB $M
if out=$($P -d $DB -f supabase/tests/creem_live/20_bundle.test.sql -f supabase/tests/creem_live/30_live.test.sql -f supabase/tests/creem_live/40_paid.test.sql -f supabase/tests/creem_live/50_cancel.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "creem_live: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR" ; echo "creem_live: FALLÓ"; exit 1
fi
