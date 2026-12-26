#!/usr/bin/env bash
# Prueba 20261226140000_post_titles.sql (con las dos anteriores) en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/post_titles/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=post_titles_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f supabase/tests/creem_test/00_stub.sql -f supabase/tests/mentions/00_stub.sql -f supabase/tests/post_titles/00_stub.sql -f $M/20261226120000_mentions.sql -f $M/20261226130000_free_post_colors.sql
# Dos veces: aplicarla de nuevo no debe fallar.
$P -1 -d $DB -f $M/20261226140000_post_titles.sql; $P -1 -d $DB -f $M/20261226140000_post_titles.sql
if out=$($P -d $DB -f supabase/tests/post_titles/10_titles.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "post_titles: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR"; echo "post_titles: FALLÓ"; exit 1
fi
