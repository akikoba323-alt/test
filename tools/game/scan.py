# Packs photographed CC0 materials (ambientCG) for the game: colour with its mean levelled, and
# normal.xy + roughness. usage: python3 -I scan.py ZIPDIR OUTDIR
import sys, io, zipfile, numpy as np
from PIL import Image
src, out = sys.argv[1:3]
for i, k in enumerate(['Rock023', 'Rock026', 'Rock027', 'Ground108', 'Wood062', 'Metal064', 'Fabric077', 'Ground103']):
    z = zipfile.ZipFile(f'{src}/{k}.zip'); names = set(z.namelist())
    def rd(n, mode):
        f = f'{k}_1K-JPG_{n}.jpg'
        return np.asarray(Image.open(io.BytesIO(z.read(f))).convert(mode).resize((1024, 1024), Image.LANCZOS), np.float32) / 255 if f in names else None
    c = rd('Color', 'RGB') ** 2.2; ao = rd('AmbientOcclusion', 'L')
    if ao is not None: c = c * (0.35 + 0.65 * ao[..., None])
    lum = (c * [0.2126, 0.7152, 0.0722]).sum(-1).mean(); c = np.clip(c * 0.20 / lum, 0, 1) ** (1 / 2.2)
    n = rd('NormalGL', 'RGB'); r = rd('Roughness', 'L'); nr = np.dstack([n[..., 0], n[..., 1], r if r is not None else np.full((1024, 1024), .8)])
    Image.fromarray((c * 255).astype('uint8')).save(f'{out}/scan{i}_c.bin', 'WEBP', quality=80, method=6)
    Image.fromarray((nr * 255).astype('uint8')).save(f'{out}/scan{i}_n.bin', 'JPEG', quality=72, subsampling=0, optimize=True)
