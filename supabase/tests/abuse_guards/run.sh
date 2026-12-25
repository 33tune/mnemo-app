#!/usr/bin/env bash
# Prueba 20261225140000_abuse_guards.sql en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/abuse_guards/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=abuse_guards_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations/20261225140000_abuse_guards.sql
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
# Dos veces: aplicarla de nuevo no debe fallar.
$P -d $DB -f supabase/tests/creem_test/00_stub.sql -f supabase/tests/abuse_guards/00_stub.sql -f $M -f $M
if out=$($P -d $DB -f supabase/tests/abuse_guards/10_guards.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "abuse_guards: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR"; echo "abuse_guards: FALLÓ"; exit 1
fi
