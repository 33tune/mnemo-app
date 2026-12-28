# Imágenes en los posts: cómo se prende

Cualquier cuenta verificada sube una imagen por post. La foto va del navegador a Cloudflare R2 y se ve desde ahí: ni Supabase ni Vercel la cargan.
Pro conserva los GIF, los boards y todo lo de la card y la sala.

## Cómo funciona
1. El navegador la redibuja en dos copias (1280 px, hasta 360 kB, y 480 px, hasta 80 kB; si no entra, baja la calidad y después el tamaño). Así tampoco viaja la ubicación donde se sacó.
2. La función `post-image` da permiso para subir esas dos, con ese peso exacto y una sola vez.
3. Todo eso pasa mientras la persona escribe: la foto ya está en el post, y «Publicar» espera solo si no terminó. OpenAI mira las dos. Si no pasa, se borra y nunca se puede publicar. Si OpenAI no responde, se avisa y no se publica.
4. `post_wall_v2` acepta solo una foto propia, aprobada y sin usar.
5. Una vez por hora se borran los archivos de posts borrados y las fotos que no se publicaron en un día.

Frenos: 20 por día por cuenta; con 3 rechazadas por contenido en 24 horas, no sube más hasta el otro día.

## Pasos (una vez)
1. Cloudflare › R2: activarlo y crear el bucket `myland-posts`.
2. Agregar a Cloudflare un dominio aparte para las imágenes (no `myland.lol`) y conectarlo en el bucket: Settings › Custom Domains.
3. En el bucket, Settings › CORS Policy › Add › JSON:

```json
[
  {
    "AllowedOrigins": ["https://myland.lol", "https://www.myland.lol"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "cache-control", "if-none-match"],
    "MaxAgeSeconds": 3600
  }
]
```

4. R2 › Manage API tokens: uno con «Object Read & Write» solo para ese bucket.
5. Supabase › Edge Functions › Secrets: `R2_ENDPOINT` (`https://<cuenta>.r2.cloudflarestorage.com`), `R2_BUCKET`, `R2_KEY_ID`, `R2_SECRET` y
   `POST_IMAGES_URL` (`https://<dominio de las imágenes>`).
6. Desplegar la función `post-image` con `verify_jwt` apagado.
7. Aplicar `20261227180000_post_images.sql`.
8. Vercel: nada. La dirección está en `next.config.ts`.

Para apagarlo: `NEXT_PUBLIC_POST_IMAGES_URL=off` en Vercel y volver a publicar. Los posts con foto siguen, pero las listas usan la imagen grande.

## Pruebas
- `supabase/tests/post_images/run.sh` (Postgres local) y `src/lib/postImagesServer.test.ts`.
- Contra R2 de verdad (2026-12-27): las claves y el borrado andan. Falta ver una subida real (peso firmado y «una sola vez»).
- La dirección de la vista previa de Vercel quedó en `AllowedOrigins` del bucket: ya no hace falta.

## Cuánto cuesta (precios oficiales del 2026-12-28)
- **Descarga: gratis siempre** en R2, por mucho que se vea. No suma nada en Supabase ni en Vercel. Moderación de OpenAI: gratis (límite de pedidos por minuto; si se llena, la foto espera).
- **Guardar**: 10 GB gratis, después US$0,0185 por GB por mes. **Leer**: 10 millones gratis por mes, después US$0,36 el millón. **Subir**: 1 millón gratis (2 por foto), después US$4,50 el millón.
- Una foto normal pesa ~130 a 200 kB entre las dos copias; el peor caso, ~500 kB. Cuentas con 250 kB:

| Posts con foto por día | Se guarda por mes | Costo a los 12 meses, por mes |
| --- | --- | --- |
| 230 (hoy, si el 40% lleva foto) | 1,7 GB | US$0,20 |
| 2.300 (10 veces más) | 17 GB | ~US$4 |
| 23.000 (100 veces más) | 170 GB | ~US$38 |

- **Medido el 2026-12-28** (primeras 7 horas para todos): 185 fotos de 68 personas, 0 rechazadas. Pesan ~60 kB entre las dos copias (45 + 15, medidas 126), menos de la mitad de lo calculado: ~10,5 MB en total, 0,1% de lo gratis. El 43% de los posts lleva foto. A
  600 fotos por día, ~1,1 GB por mes: los 10 GB gratis alcanzan para unos 9 meses. Las copias se sirven desde la caché de Cloudflare (`cf-cache-status: HIT`).
- Lecturas: 490 personas por día × 80 fotos = 1,2 millones por mes, sin contar que Cloudflare guarda copias una hora y cada navegador una semana. Con 10 veces más gente, menos de US$1.
- Frenos: 20 fotos por día por cuenta, solo verificadas; lo que no se publica en un día se borra, y lo de un post borrado también.

## Reportes (`20261228120000_post_reports.sql`, va después; no depende de las imágenes)
A la tercera persona que reporta un post, se esconde solo y espera en Admin › Muros › «Por revisar». Quien lo escribió lo sigue viendo, sin aviso.
«Está bien, mostrar» lo devuelve y ya no se esconde solo; «Borrar post» lo saca. Cuentan solo cuentas verificadas, sin baneo y con más de 2 días.
Se cuenta únicamente al reportar (46 reportes en el primer mes): no hay tareas automáticas ni lecturas de más. Pruebas: `supabase/tests/post_reports/run.sh`.
