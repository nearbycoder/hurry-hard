# Turns each black/white pair from sprites.mjs into one sheet with transparency.
import json
import numpy as np
from PIL import Image
RAW, OUT = '.work/sprites/', 'docs/media/site/'
for name, (n, w, h, span, what, cols, mid) in json.load(open(RAW + 'jobs.json')).items():
    rows = -(-n // cols); sheet = Image.new('RGBA', (cols * w, rows * h))
    for i in range(n):
        b, t = (np.asarray(Image.open(f'{RAW}{name}-{i}-{c}.png').convert('RGB'), float) / 255 for c in (0, 1))
        top = np.median((t - b).mean(2)[:6]); a = np.clip(1 - (t - b).mean(2) / top, 0, 1); a[a < .03] = 0
        rgb = np.clip(b / np.maximum(a, .02)[..., None], 0, 1)
        im = Image.fromarray((np.dstack([rgb, a]) * 255).astype('uint8')).resize((w, h), Image.LANCZOS)
        sheet.paste(im, (i % cols * w, i // cols * h))
    sheet.save(f'{OUT}{name}.webp', quality=86, method=6)
