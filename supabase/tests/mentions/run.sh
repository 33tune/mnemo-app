#!/usr/bin/env bash
# Prueba 20261226120000_mentions.sql y 20261226130000_free_post_colors.sql en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/mentions/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=mentions_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations/20261226120000_mentions.sql
M2=supabase/migrations/20261226130000_free_post_colors.sql
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
# Dos veces: aplicarla de nuevo no debe fallar.
$P -d $DB -f supabase/tests/creem_test/00_stub.sql -f supabase/tests/mentions/00_stub.sql -f $M -f $M -f $M2 -f $M2
if out=$($P -d $DB -f supabase/tests/mentions/10_mentions.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "mentions: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR"; echo "mentions: FALLÓ"; exit 1
fi
