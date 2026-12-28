# Woolworld logos, drawn from the game's own characters: python3 tools/logo.py  (run tools/brand.mjs first)
import numpy as np, cv2, os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from skimage.morphology import skeletonize
B = os.path.join(os.path.dirname(__file__), '..', 'brand'); A = lambda n: Image.open(f'{B}/art/{n}.png').convert('RGBA'); F = lambda n, s: ImageFont.truetype(f'{B}/fonts/{n}.ttf', s)
rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], np.float32)
INK, CREAM, CORAL, TEAL, GOLD, GRASS = '#5a3d38', '#fff6e4', '#e07a63', '#4f9d98', '#f2bd57', '#8fbf35'
rs = np.random.RandomState(7)

def glyph(ch, font, size, angle=0, pad=.35):
    f = F(font, size); x0, y0, x1, y1 = f.getbbox(ch); p = int(size * pad); im = Image.new('L', (x1 - x0 + 2 * p, y1 - y0 + 2 * p)); ImageDraw.Draw(im).text((p - x0, p - y0), ch, font=f, fill=255); return im.rotate(angle, Image.BICUBIC), (x0 - p, y0 - p), f.getlength(ch)
def contour_pts(mask, step):
    out = []
    for c in cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)[0]:
        c = c[:, 0].astype(np.float32); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(c, axis=0).T)))]; n = max(6, int(d[-1] / step)); out += [c[min(len(c) - 1, np.searchsorted(d, d[-1] * i / n))] for i in range(n)]
    return out
def shade(h, light=(-.45, -.75, .62), soft=3):
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), soft); gy, gx = np.gradient(h); n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); L = np.array(light, np.float32); L /= np.linalg.norm(L); return np.clip((n @ L), -1, 1), n
def ramp(t, cols):
    t = np.clip(t, 0, 1)[..., None]; k = len(cols) - 1; i = np.minimum((t * k).astype(int), k - 1); f = t * k - i; C = np.array([rgb(c) for c in cols]); return C[i[..., 0]] * (1 - f) + C[i[..., 0] + 1] * f
def out(img, alpha): return Image.fromarray(np.dstack([np.clip(img, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8), 'RGBA')

def wool(mask, S, cols=('#94798a', '#c9ae9f', '#f6e6cd', '#fffdf6')):
    """turn a flat letter mask into a puffy woolly solid. S = cap height in px"""
    m = (np.array(mask) > 127).astype(np.uint8); r = S * .036; m = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(r * .62) + 1,) * 2)); H, W = m.shape; puffs = np.zeros((H, W), np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    def dome(cx, cy, R, z):
        x0, x1, y0, y1 = max(0, int(cx - R)), min(W, int(cx + R) + 1), max(0, int(cy - R)), min(H, int(cy + R) + 1)
        if x1 <= x0 or y1 <= y0: return
        d = ((xx[y0:y1, x0:x1] - cx) ** 2 + (yy[y0:y1, x0:x1] - cy) ** 2) / R ** 2; puffs[y0:y1, x0:x1] = np.maximum(puffs[y0:y1, x0:x1], np.where(d < 1, z + R * np.sqrt(np.clip(1 - d, 0, 1)), 0))
    dt0 = cv2.distanceTransform(m, cv2.DIST_L2, 5); R0 = S * .115; base = lambda d: R0 * np.sqrt(np.clip(1 - (1 - np.clip(d / R0, 0, 1)) ** 2, 0, 1))
    for x, y in contour_pts(m, r * 1.25): dome(x + rs.randn() * r * .1, y + rs.randn() * r * .1, r * rs.uniform(.92, 1.28), 1)
    ys, xs = np.where(m); pts = []
    for _ in range(9000):
        i = rs.randint(len(ys)); x, y = xs[i], ys[i]; R = r * rs.uniform(1.0, 1.5)
        if any((x - a) ** 2 + (y - b) ** 2 < (r * 1.12) ** 2 for a, b in pts): continue
        pts.append((x, y)); dome(x, y, R, base(dt0[y, x]) * .95 - R * .30)
    a = (puffs > 0).astype(np.uint8) | m; dt = cv2.distanceTransform(a, cv2.DIST_L2, 5); h = np.maximum(base(dt) * .96, puffs); l, n = shade(h, soft=S * .010); lf, _ = shade(base(dt), soft=S * .03); deep = cv2.GaussianBlur(h, (0, 0), S * .035) - h
    t = .10 + .50 * (l * .5 + .5) ** 1.15 + .34 * (lf * .5 + .5) ** 1.3 - np.clip(deep / (S * .05), 0, 1) * .42; img = ramp(t * 1.04, cols)
    # brushed strokes of wool, combed down and outward
    lay = np.zeros((H, W), np.float32); ys, xs = np.where(a > 0)
    for _ in range(int(len(ys) / (S * .055) ** 2 * 26)):
        i = rs.randint(len(ys)); x, y = float(xs[i]), float(ys[i]); L = S * rs.uniform(.018, .045); nx, ny = n[ys[i], xs[i], 0], n[ys[i], xs[i], 1]; dx, dy = nx * .9 + rs.randn() * .35, ny * .6 + .75 + rs.randn() * .25; k = math.hypot(dx, dy); q = np.array([[x, y], [x + dx / k * L * .5 + rs.randn() * 2, y + dy / k * L * .5], [x + dx / k * L, y + dy / k * L]], np.float32) * 16; cv2.polylines(lay, [q.astype(np.int32)], False, float(rs.choice([-1, 1]) * rs.uniform(.3, 1)), max(1, int(S * .0035)), cv2.LINE_AA, 4)
    img += cv2.GaussianBlur(lay, (0, 0), S * .0016)[..., None] * np.array([15, 16, 18], np.float32)
    al = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.3); return out(img, al)

def felt(mask, S, col, stitch=CREAM):
    """a letter cut from thick felt with a running stitch near the edge"""
    m = (np.array(mask) > 127).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(S * .03),) * 2)); dt = cv2.distanceTransform(m, cv2.DIST_L2, 5); e = S * .035; h = np.sqrt(np.clip(1 - (1 - np.clip(dt / e, 0, 1)) ** 2, 0, 1)) * e; l, _ = shade(h, soft=S * .006); H, W = m.shape; no = cv2.GaussianBlur(rs.randn(H, W).astype(np.float32), (0, 0), 2.2); no /= no.std(); fib = cv2.GaussianBlur(rs.randn(H, W).astype(np.float32), (0, 0), sigmaX=6, sigmaY=.8); fib /= fib.std(); img = rgb(col) * (.80 + .34 * (l * .5 + .5) + no * .016 + fib * .014)[..., None]
    st = np.zeros((H, W), np.float32); inner = (dt > S * .062).astype(np.uint8)
    for c in cv2.findContours(inner, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)[0]:
        c = c[:, 0].astype(np.float32); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(c, axis=0).T)))]; 
        if d[-1] < S * .3: continue
        n = max(4, round(d[-1] / (S * .085)))
        for i in range(n): a, b = [np.searchsorted(d, d[-1] * (i + k) / n) for k in (.16, .72)]; q = c[a:min(b, len(c) - 1) + 1:4]; len(q) > 1 and cv2.polylines(st, [(q * 16).astype(np.int32)], False, 1., int(S * .017), cv2.LINE_AA, 4)
    sh = np.roll(cv2.GaussianBlur(st, (0, 0), 2), 3, 0); img *= (1 - .32 * np.clip(sh - st, 0, 1))[..., None]; sl, _ = shade(cv2.GaussianBlur(st, (0, 0), 2) * 9, soft=1.5); img = img * (1 - st[..., None]) + rgb(stitch) * (.86 + .16 * sl)[..., None] * st[..., None]; return out(img, cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1))

def backing(img, grow, col, drop=0, soft=0, op=1):
    a = np.array(img.split()[3]); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1,) * 2); b = cv2.GaussianBlur(cv2.dilate(a, k), (0, 0), max(1.2, soft)); 
    if drop and not soft:
        for i in range(0, drop, 3): b = np.maximum(b, np.roll(cv2.GaussianBlur(cv2.dilate(a, k), (0, 0), 1.2), i, 0))
    elif drop: b = np.roll(b, drop, 0)
    return out(np.ones((*a.shape, 3), np.float32) * rgb(col), b / 255. * op)
def stack(*l): 
    r = Image.new('RGBA', l[0].size)
    for x in l: r.alpha_composite(x)
    return r
def trim(im, pad=30): b = im.getbbox(); return im.crop((max(0, b[0] - pad), max(0, b[1] - pad), min(im.width, b[2] + pad), min(im.height, b[3] + pad)))
def put(cv, im, cx, cy, h, ang=0): im = trim(im, 0); w = int(im.width * h / im.height); im = im.resize((w, int(h)), Image.LANCZOS).rotate(ang, Image.BICUBIC, expand=True); cv.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2))); return w

# ---- 1. the flock: two sheep and a planet stand in for the letter o
def flock():
    W, H, S = 2500, 1560, 620; let = Image.new('L', (W, H)); art = Image.new('RGBA', (W, H)); 
    def L(ch, x, base, ang, s=S): g, (ox, oy), adv = glyph(ch, 'grandstander', s, ang); f = F('grandstander', s); asc = f.getmetrics()[0]; t = Image.new('L', (W, H)); t.paste(g, (int(x + ox), int(base - asc + oy))); let.paste(255, (0, 0), t); return x + adv
    L('W', 330, 720, 5, 790); L('l', 1760, 715, -5, 800); L('w', 170, 1350, 4, 800); L('r', 1410, 1345, -3, 800); L('l', 1755, 1345, 3, 800); L('d', 1945, 1350, -4, 800)
    w = wool(let, S); s1, s2, pl = A('o1'), A('o2'), A('planet'); put(art, s1, 1120, 535, 460, 4); put(art, s2, 1530, 545, 440, -5); put(art, pl, 1095, 1125, 610, 0)
    a = stack(w, art); base = backing(a, 26, INK, 26); shadow = backing(a, 40, '#2c2a4a', 46, 26, .30); return trim(stack(shadow, base, w, art))

# ---- 2. one long thread
def thread():
    W, H = 4700, 1300; f = F('borel', 760); im = Image.new('L', (W, H)); ImageDraw.Draw(im).text((250, 60), 'woolworld', font=f, fill=255); sk = skeletonize(np.array(im) > 127).astype(np.uint8); dt = cv2.distanceTransform((1 - sk), cv2.DIST_L2, 5); lab = cv2.dilate(sk, np.ones((3, 3), np.uint8)); r = 27.
    # direction of the strand at every pixel, from the nearest bit of skeleton
    dd, lb = cv2.distanceTransformWithLabels(1 - sk, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(sk); ang = np.zeros(lb.max() + 1, np.float32); px = np.zeros(lb.max() + 1, np.float32); P = np.c_[xs, ys].astype(np.float32); from_tree = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(P); nb = from_tree.query(P, k=26)[1]
    for i in range(len(P)): q = P[nb[i]] - P[nb[i]].mean(0); u, s, vt = np.linalg.svd(q, full_matrices=False); v = vt[0]; v = v if v[0] > 0 or (abs(v[0]) < 1e-3 and v[1] > 0) else -v; ang[lb[ys[i], xs[i]]] = math.atan2(v[1], v[0])
    an = ang[lb]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X = np.zeros(lb.max() + 1, np.float32); Y = X.copy(); X[lb[ys, xs]] = xs; Y[lb[ys, xs]] = ys; u = (xx - X[lb]) * -np.sin(an) + (yy - Y[lb]) * np.cos(an); s = X[lb] * np.cos(an) + Y[lb] * np.sin(an)
    ph = (s / 30. + u / r * .42); tw = np.abs((ph % 1) - .5) * 2; hh = np.sqrt(np.clip(1 - (dt / r) ** 2, 0, 1)) * r * (.80 + .20 * np.sqrt(1 - tw ** 2 * .96)); a = (dt < r * (.95 + .06 * (1 - tw))); l, _ = shade(hh, soft=2.2); t = .20 + .74 * (l * .5 + .5) ** 1.2 - .20 * np.clip((tw - .72) / .28, 0, 1); img = ramp(t, ('#8e3f3c', '#c95e4e', '#ee8f76', '#ffd2b8')); no = cv2.GaussianBlur(rs.randn(H, W).astype(np.float32), (0, 0), 1.2); img += (no / no.std() * 4)[..., None]; y = out(img, cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.2))
    c = Image.new('RGBA', (W, H)); put(c, A('sheep1'), 1700, 300, 320, 0); b = stack(y, c); return trim(stack(backing(b, 16, CREAM, 0), backing(b, 6, '#2c2a4a', 14, 9, .20), y, c))

# ---- 3. patchwork felt
def patch():
    W, H, S = 3900, 900, 560; cols = [CORAL, GOLD, '#8dbb5a', TEAL, '#e89aa6', CORAL, GOLD, '#8f86c9', '#8dbb5a']; c = Image.new('RGBA', (W, H)); x = 120
    for i, ch in enumerate('Woolworld'): g, (ox, oy), adv = glyph(ch, 'sniglet', 620, [-4, 3, -3, 4, -2, 4, -4, 2, -3][i]); f = F('sniglet', 620); p = felt(g, S, cols[i]); sh = backing(p, 7, INK, 12, 0, 1); t = Image.new('RGBA', (W, H)); y = int(690 - f.getmetrics()[0] + oy + [10, -14, 12, -6, 14, -12, 8, -10, 6][i]); t.alpha_composite(stack(sh, p), (int(x + ox), y)); c.alpha_composite(t); x += adv + 6
    return trim(stack(backing(c, 20, CREAM, 0), backing(c, 8, '#2c2a4a', 20, 12, .18), c))

# ---- 4. little planet badge
def badge():
    N = 2100; c = Image.new('RGBA', (N, N)); sky = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(sky); d.ellipse((250, 250, N - 250, N - 250), fill=INK); d.ellipse((280, 280, N - 280, N - 280), fill=CREAM); yy = np.linspace(0, 1, N)[:, None, None]; g = rgb('#5fb2dc') * (1 - yy) + rgb('#fbe3c2') * yy; g = np.broadcast_to(g, (N, N, 3)); m = Image.new('L', (N, N)); ImageDraw.Draw(m).ellipse((315, 315, N - 315, N - 315), fill=255); sky.paste(out(g, np.ones((N, N))), (0, 0), m); c.alpha_composite(sky)
    put(c, A('planet'), N / 2, 1090, 1120); put(c, A('mascot'), 0, 0, 10) if False else None
    rib = Image.new('L', (N, N)); 
    word = Image.new('L', (N, N)); f = F('grandstander', 366); tot = 1.06 * sum(f.getlength(ch) for ch in 'Woolworld'); R = 1700; cy = 1510 - R; x = -tot / 2
    for ch in 'Woolworld': adv = f.getlength(ch) * 1.06; a = (x + adv / 2) / R; g, (ox, oy), _ = glyph(ch, 'grandstander', 366, 0, .5); t = Image.new('L', (N, N)); px, py = N / 2 + math.sin(a) * R, cy + math.cos(a) * R; gx = g.rotate(math.degrees(a), Image.BICUBIC, expand=True); t.paste(gx, (int(px - gx.width / 2), int(py - gx.height / 2 + (0 if ch in 'wor' else -46) + 70))); word.paste(255, (0, 0), t); x += adv
    w = wool(word, 400); return trim(stack(c, backing(w, 30, INK, 16), w))

# ---- 5. plain mark for tiny sizes and one-colour use
def plain(col=INK, bg=None):
    f = F('cherry-bomb-one', 560); im = Image.new('RGBA', (3400, 800)); d = ImageDraw.Draw(im); x = 60; k = 0
    for ch in 'Woolworld':
        adv = f.getlength(ch)
        if ch == 'o' and k < 2: # two little sheep faces
            cx, cy, r = x + adv / 2, 470, 142; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col); 
            for i in range(9): a = math.pi * (1.02 + i / 8 * .96); q = 52; d.ellipse((cx + math.cos(a) * r * .86 - q, cy + math.sin(a) * r * .86 - q, cx + math.cos(a) * r * .86 + q, cy + math.sin(a) * r * .86 + q), fill=col)
            e = CREAM if col == INK else INK
            for s in (-1, 1): d.ellipse((cx + s * 98 - 34, cy + 4, cx + s * 98 + 34, cy + 42), fill=e)
            d.ellipse((cx - 84, cy - 48, cx + 84, cy + 112), fill=e)
            for s in (-1, 1): d.ellipse((cx + s * 44 - 15, cy + 8, cx + s * 44 + 15, cy + 46), fill=col); d.ellipse((cx + s * 44 - 9, cy + 13, cx + s * 44 + 1, cy + 24), fill=e)
            d.arc((cx - 20, cy + 46, cx, cy + 68), 0, 180, fill=col, width=6); d.arc((cx - 1, cy + 46, cx + 19, cy + 68), 0, 180, fill=col, width=6); k += 1
        else: d.text((x, 0), ch, font=f, fill=col)
        x += adv + 4
    return trim(im)

# ---- icon: the sheep whose fleece is the world
def icon():
    N = 1024; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N; g = ramp(yy * .9 + (xx - .5) ** 2 * .3, ('#4fa3dc', '#9fd6ea', '#fbe9c9')); im = out(g, np.ones((N, N))); d = Image.new('RGBA', (N, N)); q = ImageDraw.Draw(d)
    for x, y, r in [(150, 300, 70), (225, 280, 90), (310, 310, 62), (800, 200, 60), (870, 190, 78), (945, 215, 55)]: q.ellipse((x - r, y - r, x + r, y + r), fill=(255, 252, 244, 235))
    q.ellipse((-260, 800, N + 260, 1700), fill=(160, 200, 60, 255)); im.alpha_composite(d); m = Image.new('RGBA', (N, N)); put(m, A('mascot'), N / 2, 545, 860); im.alpha_composite(backing(m, 2, '#3a3a20', 26, 22, .30)); im.alpha_composite(m); return im
if __name__ == '__main__':
    os.makedirs(f'{B}/logo', exist_ok=True)
    for n, f in dict(flock=flock, thread=thread, patchwork=patch, planet=badge, plain=plain, icon=icon).items(): f().save(f'{B}/logo/{n}.png'); print(n)
    plain('#fff6e4').save(f'{B}/logo/plain-light.png')
