"""Makes every logo and app-icon file from logo_new.jpeg. Run from the repo root: python docs/brand/make_logo_assets.py"""
import shutil
import numpy as np
from PIL import Image, ImageDraw

src = Image.open('logo_new.jpeg').convert('RGB')
sym = src.crop((340, 20, 1015, 780))  # the bag + cursor, without the name

# White background -> transparent (every logo colour has almost no blue, so min(r,g,b) is the amount of white).
a = np.asarray(sym).astype(float)
alpha = np.clip((245 - a.min(axis=2)) / 205, 0, 1)
safe = np.maximum(alpha, 1e-3)[..., None]
rgb = np.clip((a - 255 * (1 - alpha[..., None])) / safe, 0, 255)
mark = Image.fromarray(np.dstack([rgb, alpha * 255]).round().astype('uint8'), 'RGBA')
mark = mark.crop(mark.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())


def place(size, scale, bg=(0, 0, 0, 0)):
    """The mark centred on a size x size square, its longer side = scale * size."""
    k = size * scale / max(mark.size)
    m = mark.resize((round(mark.width * k), round(mark.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), bg)
    out.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return out


WHITE = (255, 255, 255, 255)
tile = place(512, 0.80, WHITE).convert('RGB')
for p in ['frontend/public/logo-mark.png', 'customer_app/assets/logo-mark.png', 'vendor_app/assets/logo-mark.png']:
    tile.save(p, optimize=True)
shutil.copyfile('logo_new.jpeg', 'frontend/public/logo.jpeg')

place(512, 0.72, WHITE).convert('RGB').save('docs/brand/icon-512.png', optimize=True)  # Play Store icon

for app in ['customer_app', 'vendor_app']:
    for dpi, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        d = f'{app}/android/app/src/main/res/mipmap-{dpi}/'
        n = round(108 * k)
        place(n, 0.52).save(d + 'ic_launcher_foreground.png')  # inside the 66/108 safe circle
        Image.new('RGB', (n, n), 'white').save(d + 'ic_launcher_background.png')
        s = round(48 * k)
        big = Image.new('L', (s * 4, s * 4), 0)
        ImageDraw.Draw(big).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius=s * 4 * 0.22, fill=255)
        icon = place(s, 0.74, WHITE)
        icon.putalpha(big.resize((s, s), Image.LANCZOS))
        icon.save(d + 'ic_launcher.png')

# Play Store feature graphic: full logo on white, thin brand stripe.
fg = Image.new('RGB', (1024, 500), 'white')
logo = src.crop((15, 20, 1395, 1040))
logo.thumbnail((900, 420), Image.LANCZOS)
fg.paste(logo, ((1024 - logo.width) // 2, 30))
ImageDraw.Draw(fg).rectangle((0, 484, 1024, 500), fill='#ff8a00')
fg.save('docs/brand/feature-graphic.png', optimize=True)
