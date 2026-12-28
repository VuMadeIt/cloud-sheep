# python3 tools/compose.py : logo over the staged scenes -> brand/thumbs, plus the files the game itself uses
import os; from PIL import Image, ImageFilter, ImageDraw
B = os.path.join(os.path.dirname(__file__), '..', 'brand'); P = os.path.join(os.path.dirname(__file__), '..', 'public'); os.makedirs(f'{B}/thumbs', exist_ok=True); O = lambda p: Image.open(f'{B}/{p}.png').convert('RGBA')
def lay(scene, logo, w, cx, cy, crop=None, size=None, glow=None):
    im = O(f'art/scene-{scene}'); im = im.crop(crop) if crop else im; im = im.resize(size, Image.LANCZOS) if size else im; l = O(f'logo/{logo}'); l = l.resize((w, int(l.height * w / l.width)), Image.LANCZOS); x, y = int(cx - w / 2), int(cy - l.height / 2)
    if glow: g = Image.new('RGBA', im.size, (0, 0, 0, 0)); a = Image.new('L', im.size); a.paste(l.split()[3], (x, y)); a = a.filter(ImageFilter.GaussianBlur(w * .035)).point(lambda v: int(v * glow[3])); g.paste(glow[:3], (0, 0), a); im.alpha_composite(g)
    im.alpha_composite(l, (x, y)) if x >= 0 and y >= 0 else None; return im.convert('RGB')
T = {'main-1920x1080': lay('morning', 'flock', 900, 500, 330, glow=(40, 80, 120, .35)), 'sunset-1920x1080': lay('golden', 'thread', 1080, 580, 160, glow=(90, 50, 90, .35)), 'night-1920x1080': lay('night', 'flock', 980, 960, 330, glow=(255, 220, 160, .30)), 'patchwork-1920x1080': lay('morning', 'patchwork', 1400, 960, 200, glow=(40, 80, 120, .30)),
     'square-1080': lay('night', 'flock', 860, 540, 330, (420, 0, 1500, 1080), None, (255, 220, 160, .30)), 'store-920x430': lay('morning', 'flock', 400, 230, 205, (0, 130, 1920, 1027), (920, 430), (40, 80, 120, .35))}
for n, im in T.items(): im.save(f'{B}/thumbs/{n}.jpg', quality=92)
os.makedirs(P, exist_ok=True); l = O('logo/flock'); l.thumbnail((1500, 1100), Image.LANCZOS); l.save(f'{P}/logo.webp', quality=88, method=6); i = O('logo/icon'); m = Image.new('L', i.size); ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 230, fill=255); i.putalpha(m); i.save(f'{B}/logo/icon-rounded.png'); i.resize((192, 192), Image.LANCZOS).save(f'{P}/icon.png'); O('logo/icon').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{B}/logo/icon-512.png')
