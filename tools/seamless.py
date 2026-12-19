# Make a texture tile seamlessly: blend the image with a copy rolled by half its size,
# weighting the original in the middle and the rolled copy (whose edges wrap) near the edges.
import sys, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W = a.shape[:2]
r = np.roll(a, (H // 2, W // 2), axis=(0, 1))
def ramp(n, band):
    d = np.minimum(np.arange(n), n - 1 - np.arange(n)).astype(np.float32)  # distance to edge
    t = np.clip(d / band, 0, 1)
    return t * t * (3 - 2 * t)
wx = ramp(W, W * 0.22)[None, :]; wy = ramp(H, H * 0.22)[:, None]
m = (wx * wy)[..., None]  # 1 in the middle, 0 at the edges
out = a * m + r * (1 - m)
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst, 'WEBP', quality=82, method=6)
