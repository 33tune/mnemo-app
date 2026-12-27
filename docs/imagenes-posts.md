# Imágenes en los posts: cómo se prende

Cualquier cuenta verificada sube una imagen por post. La foto va del navegador a Cloudflare R2 y se ve desde ahí: ni Supabase ni Vercel la cargan.
Pro conserva los GIF, los boards y todo lo de la card y la sala.

## Cómo funciona
1. El navegador la redibuja en dos copias (1280 y 480 px). Así tampoco viaja la ubicación donde se sacó.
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
8. Vercel: `NEXT_PUBLIC_POST_IMAGES_URL` = lo mismo que `POST_IMAGES_URL`, y volver a publicar.

Para apagarlo: borrar la variable de Vercel y volver a publicar. Los posts con foto siguen, pero las listas usan la imagen grande.

## Pruebas
- `supabase/tests/post_images/run.sh` (Postgres local) y `src/lib/postImagesServer.test.ts`.
- Contra R2 de verdad (2026-12-27): las claves y el borrado andan. Falta ver una subida real (peso firmado y «una sola vez»).
- **Vista previa** (modo prueba, ver CLAUDE.md): `https://mnemo-app-git-claude-vigilant-hamilton-xjt3zw-33tunes-projects.vercel.app`. Esa dirección va también en `AllowedOrigins` mientras se prueba; después, sacarla.

## Reportes (`20261228120000_post_reports.sql`, va después; no depende de las imágenes)
A la tercera persona que reporta un post, se esconde solo y espera en Admin › Muros › «Por revisar». Quien lo escribió lo sigue viendo, sin aviso.
«Está bien, mostrar» lo devuelve y ya no se esconde solo; «Borrar post» lo saca. Cuentan solo cuentas verificadas, sin baneo y con más de 2 días.
Se cuenta únicamente al reportar (46 reportes en el primer mes): no hay tareas automáticas ni lecturas de más. Pruebas: `supabase/tests/post_reports/run.sh`.
