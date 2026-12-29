#!/usr/bin/env bash
# Prueba 20261229160000_founders.sql en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/founders/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=founders_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations T=supabase/tests
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f $T/creem_test/00_stub.sql -f $T/creem_live/00_stub_extra.sql -f $T/mentions/00_stub.sql -f $M/20261226120000_mentions.sql \
  -c "alter table public.comments add column title text" -f $T/badges_invites/00_stub.sql
$P -d $DB -f $M/20261215140000_creem_test.sql -f $M/20261216010000_creem_test_bundle.sql -f $M/20261216120000_creem_live.sql -f $M/20261216140000_creem_live_paid_check.sql
$P -1 -d $DB -f $M/20261229120000_badges_invites.sql
$P -d $DB -f $T/founders/00_stub.sql
# Dos veces: aplicarla de nuevo no debe fallar.
for i in 1 2; do $P -d $DB -f $M/20261229160000_founders.sql; done
if out=$($P -d $DB -f $T/founders/10_founders.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "founders: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR|ok  " | tail -5; echo "founders: FALLÓ"; exit 1
fi
