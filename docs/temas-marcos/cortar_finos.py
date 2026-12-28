"""Segunda tanda de marcos (2026-12-28): 7 imágenes del usuario (docs/temas-marcos/fuentes) cortadas para el mismo motor (`at: "marco"`).
Estos van con su dibujo fino (`smooth`), no en pixel art: 1 celda = 3 px de la imagen que sale. La esquina nunca se deforma; entre esquinas
va una columna lisa o una pieza chica que se repite entera (`tile`, con las dos puntas iguales para que no se vea la unión).
Uso: python3 docs/temas-marcos/cortar_finos.py   (desde la raíz; imprime las medidas que van en artBoxesMarcos.ts)"""
from PIL import Image, ImageFilter
from collections import deque
import numpy as np
SRC, OUT = "docs/temas-marcos/fuentes/", "public/temas/"
def src(n): return np.array(Image.open(f"{SRC}{n}.webp").convert("RGB")).astype(float)
def off_white(a, color=None, k=1.0):
    """Tinta sobre blanco: cuánto tapa y de qué color es, sin el borde blanquecino."""
    al = np.clip((1 - a.min(2) / 255) * k, 0, 1); c = np.where(al[..., None] > .02, (a - 255 * (1 - al[..., None])) / np.maximum(al[..., None], .02), 0) if color is None else np.broadcast_to(np.array(color, float), a.shape)
    return np.dstack([np.clip(c, 0, 255), al * 255])
def off_black(a, k):
    al = np.clip(a.max(2) / 255 * k, 0, 1); return np.dstack([np.clip(a / np.maximum(al[..., None], .02), 0, 255), al * 255])
def fit(a, w, h):
    """A w × h celdas, con los colores pesados por lo que tapan (si no, sale un borde sucio)."""
    p = a.copy(); p[..., :3] *= p[..., 3:] / 255
    r = np.dstack([np.array(Image.fromarray(p[..., i].astype("float32"), "F").resize((w * 3, h * 3), Image.LANCZOS)) for i in range(4)])
    r = np.clip(r, 0, 255); r[..., :3] = np.clip(r[..., :3] * 255 / np.maximum(r[..., 3:], 1), 0, 255); return r
fx, fy, tr = lambda a: a[:, ::-1], lambda a: a[::-1], lambda a: np.swapaxes(a, 0, 1)
def zeros(h, w): return np.zeros((h, w, 4))
def over(a, b, y=0, x=0):
    h, w = b.shape[:2]; d = a[y:y + h, x:x + w]; b = b[:d.shape[0], :d.shape[1]]; k = b[..., 3:] / 255; o = k + d[..., 3:] / 255 * (1 - k)
    d[..., :3] = np.where(o > 0, (b[..., :3] * k + d[..., :3] * d[..., 3:] / 255 * (1 - k)) / np.maximum(o, 1e-6), 0); d[..., 3:] = o * 255; return a
def diagonal(a):
    """Los dos brazos iguales: el de arriba, y el mismo dado vuelta para el costado."""
    n = min(a.shape[:2]); a = a[:n, :n].copy(); y, x = np.mgrid[0:n, 0:n]; t = tr(a); a[y > x] = t[y > x]; return a
def save(a, n, q=82):
    a = np.clip(a, 0, 255); k = a[..., 3] > 8; a[~k] = [*(a[k][:, :3].mean(0)), 0]  # Lo transparente, del color del dibujo: pesa menos y no ensucia el borde.
    Image.fromarray(a.astype("uint8")).save(f"{OUT}{n}.webp", quality=q, alpha_quality=80, method=6)
def base(n, c, top, side, q=82, low=None):
    """c = esquina de arriba a la izquierda (low = la de abajo, si cambia); top = lo que va entre las dos de arriba; side = entre arriba y abajo. Las demás son espejos."""
    h, w = c.shape[:2]; tw, sh = top.shape[1], side.shape[0]; a = zeros(h * 2 + sh, w * 2 + tw)
    for y, f, c in ((0, lambda q: q, c), (h + sh, fy, c if low is None else low)): over(a, f(c), y, 0); over(a, f(fx(c)), y, w + tw); over(a, f(pad(top, h, tw)), y, w)
    over(a, side, h, 0); over(a, fx(side), h, a.shape[1] - side.shape[1]); save(a, f"mc_{n}", q); print(n, "cut:", [h // 3, w // 3, h // 3], "tile", tw // 3, sh // 3)
def pad(a, h, w, y=0, x=0): return over(zeros(h, w), a, y, x)
def orn(n, d, top=None, side=None, bot=None):
    """Adornos: d = hasta dónde entran. Se reparten enteros."""
    d *= 3; tw = top.shape[1] if top is not None else 3; sh = side.shape[0] if side is not None else 3; a = zeros(d * 2 + sh, d * 2 + tw)
    if top is not None: over(a, top[:d], 0, d); b = fy(top[:d]) if bot is None else bot[-d:]; over(a, b, a.shape[0] - b.shape[0], d)
    if side is not None: over(a, side[:, :d], d, 0); s = fx(side[:, :d]); over(a, s, d, a.shape[1] - s.shape[1])
    save(a, f"mc_{n}_o"); print(n, "orn:", d // 3, "tile", tw // 3, sh // 3)

# Volutas (tinta negra): la esquina con mejor impresión, sin las motas del papel; entre una y otra, la doble línea.
a = src("volutas")[78:408, 740:1070][:, ::-1]; ink = np.array(Image.fromarray((a.min(2) < 128).astype("uint8") * 255).filter(ImageFilter.MedianFilter(3))) > 0
a = np.dstack([np.full(a.shape, 14.), ink * 255.]); c = diagonal(a); n = 330
line = np.zeros(n, bool); line[10:14] = line[18:25] = True
c[:, n - 9:, 3] = 0; c[n - 9:, :, 3] = 0; c[line, n - 9:, 3] = 255; c[n - 9:, line, 3] = 255; c[..., :3] = 14
# Abajo va sin la hoja del medio: ahí está quién lo escribió.
low = c.copy(); low[117:200, 129:200, 3] = 0; low[129:200, 117:200, 3] = 0
c, low = (pad(fit(q, 63, 63), 201, 201, 12, 12) for q in (c, low)); base("volutas", c, np.repeat(c[:, -1:], 12, 1), np.repeat(c[-1:], 12, 0), low=low)

# Encaje: la esquina es una onda; el borde, la onda de al lado repetida. Adentro de las puntillas va tela, o sobre un fondo oscuro no se verían.
a = off_white(src("encaje"), k=1.15); INK = (124, 30, 68)
a[..., :3] = INK
def cloth(q, from_below=False):
    """Pinta de tela todo lo que queda de la puntilla para adentro."""
    k = 3; g = np.array(Image.fromarray(q[..., 3].astype("uint8")).resize((q.shape[1] * k, q.shape[0] * k), Image.LANCZOS).filter(ImageFilter.MaxFilter(7))) > 70
    H, W = g.shape; out = np.zeros_like(g); todo = deque([(0, x) for x in range(W) if not g[0, x]] + ([] if from_below else [(y, 0) for y in range(H) if not g[y, 0]]))
    for p in todo: out[p] = True
    while todo:
        y, x = todo.popleft()
        for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= v < H and 0 <= u < W and not g[v, u] and not out[v, u]: out[v, u] = True; todo.append((v, u))
    out = np.array(Image.fromarray(out.astype("uint8") * 255).filter(ImageFilter.MaxFilter(5)).resize((q.shape[1], q.shape[0]), Image.LANCZOS)).astype(float)
    return over(np.dstack([np.full(q.shape[:2], 255.), np.full(q.shape[:2], 246.), np.full(q.shape[:2], 248.), 255 - out]), q)
c = diagonal(a[42:106, 42:106]); c[34:, 46:, 3] = 0; c[46:, 34:, 3] = 0; t = a[42:106, 106:130]; t = np.concatenate([t, fx(t)], 1)
o = cloth(np.concatenate([t[:, 24:], t, t], 1), True)[:, 24:72]; t = fit(o[:33], 15, 10); c = fit(cloth(np.concatenate([c, a[42:106, 106:112]], 1))[:, :64], 20, 20)
base("encaje", c, t, tr(t))
f, s = a[82:127, 358:397], a[78:116, 216:348].copy(); s[:9, 66:] = 0; s[:5] = 0; top = zeros(45, 200); over(top, f, 0, 3); over(top, s, 4, 54); v = a[372:524, 77:118].copy(); v[:68, :8] = 0; v[98:, :8] = 0; side = pad(v, 176, 41, 12, 0)
orn("encaje", 27, pad(fit(top, 62, 14), 81, 186, 36), pad(fit(side, 13, 57), 171, 81, 0, 36))

# Líneas (art nouveau): se corta donde los dos hilos van derechos, y ahí se alargan. El trazo es de 1 px: se engorda para que se lea.
a = src("lineas"); al = np.clip((255 - a.min(2)) / 100, 0, 1); big = Image.fromarray((al * 255).astype("uint8")).resize((392 * 4, 550 * 4), Image.BICUBIC).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
q = np.array(big).astype(float); q = np.clip(q * 1.5, 0, 255); q = np.dstack([np.full(q.shape, 122.), np.full(q.shape, 78.), np.full(q.shape, 190.), q])[:200 * 4, :196 * 4]
c = pad(fit(q, 72, 74), 231, 225, 9, 9); base("lineas", c, np.repeat(c[:, -1:], 12, 1), np.repeat(c[-1:], 12, 0))

# Campanas: no es un marco cerrado, es un gajo. Queda colgado como guirnalda entera, y abajo su reflejo en el agua, como en la imagen.
a = off_white(src("campanas"), k=1.05); g = a[38:300, 48:424].copy(); g[205:, 340:] = 0; g[140:, 352:] = 0; g[..., 3] *= np.clip((374 - np.arange(376)) / 40, 0, 1)
t = fit(g, 72, 50); h, w = t.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; r = t[yy, np.clip(xx + (np.sin(yy / 9.) * yy / 16).astype(int), 0, w - 1)]; r = fy(r).copy(); r = r[-108:]; r[..., 3] *= .55 * np.clip(np.arange(108) / 70, 0, 1)[:, None]
a = zeros(162 + 3 + 108, 18 + 234 + 18); over(a, t, 0, 27); over(a, r, 165, 27); save(a, "mc_campanas_o", 70); print("campanas orn: 54 6 36 tile 78")

# Espinas: aro con púas; el travesaño es liso donde llega a su punto más alto. Las púas sueltas del medio son el adorno.
a = off_white(src("espinas")); a[309:, 47:] = 0; c = fit(a[:316, :258], 64, 79); base("espinas", c, np.repeat(c[:, -2:-1], 12, 1), np.repeat(c[-2:-1], 12, 0))

# Estrellas: una por celda, siempre enteras.
a = off_black(src("estrellas"), 1.05); st = fit(a[10:65, 8:63], 18, 18); st[..., :3] = (255, 106, 196)
e = zeros(120, 120)
for y in (0, 66): over(e, st, y, 0); over(e, st, y, 66)
save(e, "mc_estrellas"); e = zeros(162, 162)
for y, x in ((0, 54), (108, 54), (54, 0), (54, 108)): over(e, st, y, x)
save(e, "mc_estrellas_o"); print("estrellas cut y orn: 18, tile 18")

# Tribal: se corta en los cuellos, y entre esquina y esquina se repite un tramo corto en espejo.
a = off_black(src("tribal"), 1.35); a[316:333, 82:102] = 0
c = fit(a[5:329, 20:236], 54, 81); t = a[5:329, 236:271].copy(); t[138:] = 0; t = fit(np.concatenate([t, fx(t)], 1), 17, 81); q = a[329:373, 20:236].copy(); q[:, 130:] = 0; q = fit(np.concatenate([q, fy(q)], 0), 54, 22)
base("tribal", c, t, q, 68)
