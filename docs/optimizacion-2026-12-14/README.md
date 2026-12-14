# Optimización 2026-12-14 (después de la caída de 02:01–03:09 UTC)

## Aplicado en producción
| Cambio | Antes | Después | Cómo volver |
|---|---|---|---|
| `feed_post_stats_refresh` con ids en tabla temporal + `analyze` (`20261214030000`) | 56–200 s cada 10 min (timeouts) | 0,5–1,4 s | redefinir la función anterior (historial de git) |
| `ANALYZE` de las tablas principales (stats perdidas por el reinicio) | planes con estimaciones de 1–13 filas | estimaciones reales | no hace falta |
| `VACUUM` simple (sin FULL) de comments, reposts, comment_likes, favorites, feed_seen, feed_views | index-only scans con Heap Fetches | visibility map al día | no hace falta |
| Índice `reposts_created_at_idx` (CONCURRENTLY) | seq scan de reposts | index scan | `drop index concurrently public.reposts_created_at_idx` |
| `feed_discover_v6` / `feed_discover_reposts_v3`: vistas de la persona leídas una vez (`20261214040000`) | 393 / 237 ms promedio | 110–127 / 132–138 ms | `rollback_20261214040000.sql` |
| `boost_unseen` (solo por ANALYZE/VACUUM) | 45 ms | 3,4 ms | — |

Mismos resultados antes y después (24 posts / 15 reposts para la persona más pesada, misma semilla).

## Código (Vercel)
- `/api/media/thumbs`: la copia quieta s240 se hace primero; un error en una copia ya no corta las demás; si las
  copias ya existen no descarga ni renderiza.
- `thumbMissing.ts` + `ThumbFallback` + `thumbImages.ts`: una copia que falló en este navegador se recuerda 1 día y se
  pide la original directo (la misma imagen que ya se mostraba, sin el pedido fallido). Si la foto es de la persona
  logueada, pide sus copias una vez (máx. 1 vez cada 30 días por foto).
- Línea base para medir (edge logs, hora pico): ~8–9 mil 400 de copias s240 por hora (~8% de todos los pedidos),
  ~600–800 400 de `explore-thumb.jpg` por hora.
- Volver: revertir el commit.
