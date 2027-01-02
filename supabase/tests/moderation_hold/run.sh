#!/usr/bin/env bash
# Prueba 20270102120000_moderation_hold.sql en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/moderation_hold/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=moderation_hold_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations T=supabase/tests
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f $T/creem_test/00_stub.sql -f $T/moderation_hold/00_stub.sql -f $M/20261129000000_image_moderation.sql
$P -d $DB -f $M/20261213030000_moderation_queue.sql
$P -d $DB -c "$(sed -n '/^create table if not exists public.post_images/,/^);/p' $M/20261227180000_post_images.sql)"
# Dos veces: aplicarla de nuevo no debe fallar.
for i in 1 2; do $P -1 -d $DB -f $M/20270102120000_moderation_hold.sql; done
if out=$($P -d $DB -f $T/moderation_hold/10_hold.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "moderation_hold: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR"; echo "$out" | tail -3; echo "moderation_hold: FALLÓ"; exit 1
fi
