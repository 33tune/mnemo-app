#!/usr/bin/env bash
# Prueba 20261229120000_badges_invites.sql en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/badges_invites/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=badges_invites_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations T=supabase/tests
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f $T/creem_test/00_stub.sql -f $T/mentions/00_stub.sql -f $M/20261226120000_mentions.sql -c "alter table public.comments add column title text" -f $T/badges_invites/00_stub.sql
# Dos veces: aplicarla de nuevo no debe fallar.
for i in 1 2; do $P -1 -d $DB -f $M/20261229120000_badges_invites.sql -f $M/20261229150000_invite_premium.sql; done
if out=$($P -d $DB -f $T/badges_invites/10_badges.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "badges_invites: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR|ok  " | tail -5; echo "badges_invites: FALLÓ"; exit 1
fi
