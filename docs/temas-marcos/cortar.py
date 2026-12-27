"""Corta los marcos (fr_*.webp) en piezas para el motor de marcos (ArtBox.tsx, `at: "marco"`). Todo en celdas (1 celda = 3 px de la imagen).
Por marco salen dos imágenes: mc_<n> = esquinas + tramo liso (se alarga sin que se note: son columnas iguales) y
mc_<n>_o = los adornos, que se repiten enteros a lo largo del borde (border-image-repeat: space).
Uso: python3 docs/temas-marcos/cortar.py   (desde la raíz; imprime las medidas que van en artBoxesDark.ts)"""
from PIL import Image
import numpy as np
D = "public/temas/"; S = 4  # celdas del tramo liso
def load(n):
    a = np.array(Image.open(f"{D}fr_{n}.webp").convert("RGBA"))[1::3, 1::3].copy(); a[a[..., 3] < 128] = 0; return a
def save(a, n):
    im = Image.fromarray(a.astype("uint8")); im = im.resize((im.width * 3, im.height * 3), 0)
    im.save(f"{D}{n}.webp", lossless=True, quality=100, method=6)
def zeros(h, w): return np.zeros((h, w, 4), "uint8")
flipx, flipy = lambda a: a[:, ::-1], lambda a: a[::-1]
def over(a, b, y=0, x=0):
    h, w = b.shape[:2]; m = b[..., 3] > 0; a[y:y + h, x:x + w][m] = b[m]; return a
def base(n, tl, bl, top, bot, side):
    """tl, bl = esquinas izquierdas; top, bot = una columna del tramo liso (alto de la esquina); side = filas del costado izquierdo."""
    cx, ct, cb, sh = tl.shape[1], tl.shape[0], bl.shape[0], side.shape[0]; a = zeros(ct + sh + cb, 2 * cx + S)
    for y, l, m in ((0, tl, np.repeat(top[:, None], S, 1)), (ct + sh, bl, np.repeat(bot[:, None], S, 1))): over(a, l, y, 0); over(a, m, y, cx); over(a, flipx(l), y, cx + S)
    over(a, side, ct, 0); over(a, flipx(side), ct, cx + S); save(a, f"mc_{n}"); print(n, "cut:", [ct, cx, cb], a.shape[:2])
def orn(n, top, bot, side, ct, cb, cx):
    w = (top if top is not None else bot).shape[1]; h = side.shape[0] if side is not None else 1; a = zeros(ct + h + cb, 2 * cx + w)
    if top is not None: over(a, top[:ct], 0, cx)
    if bot is not None: over(a, bot[-cb:], ct + h + cb - min(cb, bot.shape[0]), cx)
    if side is not None: over(a, side[:, :cx], ct, 0); over(a, flipx(side[:, :cx]), ct, a.shape[1] - min(cx, side.shape[1]))
    save(a, f"mc_{n}_o"); print(n, "orn:", [ct, cx, cb], "tile", w, h)
def widen(a, w):
    o = zeros(a.shape[0], w); return over(o, a, 0, (w - a.shape[1]) // 2)
def tall(a, h):
    o = zeros(h, a.shape[1]); return over(o, a, (h - a.shape[0]) // 2, 0)

# Huesos: calavera y principio del hueso; las manos con sus dos medios huesos se repiten enteras.
a = load("bones"); H = a.shape[0]
base("bones", a[:45, :58], a[H - 45:, :58], a[:45, 57], a[H - 45:, 57], a[45:59, :58])
orn("bones", a[:45, 58:178], a[H - 45:, 58:178], None, 45, 45, 58)

# Hierro: la voluta queda en la esquina y la ramita que la pisa pasa al adorno.
a = load("iron"); W = a.shape[1]; H = a.shape[0]; yy, xx = np.mgrid[0:H, 0:W]
twig = ((yy >= 31) & (xx >= 85)) | ((yy >= 35) & (xx >= 79)) | ((yy >= 28) & (xx >= 86))
c = a.copy(); c[twig] = 0; c = c[:56, :89]; c[12:, 88:] = 0; rail = a[:56, 100].copy(); rail[13:] = 0
r = a[42:43, :89].copy(); r[:, 12:] = 0
base("iron", c, flipy(c), rail, rail[::-1], np.repeat(r, S, 0))
t = a[:46, 79:157].copy(); tx = xx[:46, 79:157]; ty = yy[:46, 79:157]; tw = twig[:46, 79:157]; left = (tx < 89) & ~tw; left |= (tx < 91) & (ty < 28) & (ty > 12)
t[left | left[:, ::-1]] = 0; t[:, :10][:13] = rail[:13][:, None]; t[:, -10:][:13] = rail[:13][:, None]
s = a[56:100, :80].copy(); s[:, 40:] = 0
orn("iron", t, flipy(t), s, 46, 46, 80)

# Telaraña: un solo murciélago, en el medio; los bordes de los costados y de abajo son los que crecen.
a = load("bat"); H = a.shape[0]
band = zeros(57, 1)[:, 0]; band[11:17] = (0, 0, 0, 255); band[13] = (70, 70, 74, 255)
c = a[:57, :57].copy(); c[:44, 31:] = 0; q = np.mgrid[0:44, 0:31]; c[:44, :31][(q[1] > 32 - (q[0] - 16) * .36) & (c[:44, :31, 0] < 70)] = 0; c[:, 31:][11:17] = band[11:17][:, None]
low = zeros(40, 1)[:, 0]; low[22:26] = a[122:126, 60]; b = a[100:140, :57].copy()
base("bat", c, b, band, low, a[57:69, :57])
h = zeros(40, 60); over(h, a[122:137, 70:88], 22, 21); over(h, np.repeat(low[:, None], 60, 1)[22:26], 22, 0)
orn("bat", None, h, None, 57, 40, 57)
w = a[:44, 31:189].copy(); m = np.mgrid[0:44, 0:158]; cutx = np.minimum(m[1], 157 - m[1]); w[(m[0] > 17 + cutx * 2) & (cutx < 9)] = 0; save(w, "mc_bat_1"); print("bat one:", w.shape[1], w.shape[0])

# Espejo: la voluta del costado queda entera en la esquina; entre una y otra, la columna.
a = load("baroque"); H = a.shape[0]
c = a[:57, :76].copy(); p = np.repeat(a[14:15, :76].copy(), S, 0); p[:, :9] = 0; p[:, 20:] = 0
base("baroque", c, flipy(c), a[:57, 82] * (np.arange(57) < 8)[:, None], (a[:57, 82] * (np.arange(57) < 8)[:, None])[::-1], p)
t = widen(a[:24, 96:124], 76); k = a[50:59, :40].copy(); k[:, 38:] = 0
orn("baroque", t, flipy(t), tall(k, 48), 24, 24, 40)

# Carmesí: la punta de la esquina, espejada, es el adorno.
a = load("crimson"); c = a[:75, :78].copy(); r = np.repeat(a[82:83, :78].copy(), S, 0); r[:, 20:] = 0; top = a[:75, 85].copy()
base("crimson", c, flipy(c), top, top[::-1], r)
v = a[:30, 54:78]; t = widen(np.concatenate([flipx(v), v], 1), 72); u = a[51:75, :32]; s = tall(np.concatenate([flipy(u), u], 0), 72)
orn("crimson", t, flipy(t), s, 32, 32, 32)

# Rubíes: piedra con una ramita a cada lado.
a = load("ruby"); c = a[:57, :57].copy(); r = np.repeat(a[72:73, :57].copy(), S, 0); r[:, 12:] = 0
base("ruby", c, flipy(c), a[:57, 72], a[:57, 72][::-1], r)
f = a[:14, 42:57]; t = widen(np.concatenate([f, a[:14, 57:68], flipx(f)], 1), 65); q = a[43:57, :14]; s = tall(np.concatenate([q, a[57:69, :14], flipy(q)], 0), 60)
orn("ruby", t, flipy(t), s, 14, 14, 14)
