# Cómo usar este paquete con Claude Code

1. Descomprime esta carpeta dentro del repo `mnemo-app`, en `docs/alma/` (queda `docs/alma/HANDOFF.md`).
2. Abre Claude Code en el repo y pégale este mensaje:

```
Lee docs/alma/HANDOFF.md entero y mira las capturas de docs/alma/screens/.
Vamos a implementar Alma por fases. Empieza solo con la Fase 1 (sección 10).
Antes de escribir código: revisa los archivos que nombra la sección 8, confirma los nombres reales de las tablas
de la sección 7 (favoritos, visitas, likes) y muéstrame el plan. Crea la rama claude/alma.
Copia docs/alma/assets/public/alma/ a public/alma/.
Respeta la sección 2 (qué NO se toca) y las reglas de CLAUDE.md. No mergees a main sin mi OK.
```

3. Cuando termine cada fase, pídele las capturas de cada pantalla y compáralas con las de `screens/`.

Contenido: `HANDOFF.md` (la guía), `screens/` (cómo se ve cada pantalla), `mockups/` (las maquetas con medidas y
colores exactos), `assets/public/alma/` (las imágenes recortadas, con `manifest.json`).
