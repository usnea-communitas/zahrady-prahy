"""Step 2: heights from the public Terrain Tiles (EU-DEM, Copernicus, around Prague)."""

import io
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

Z = 12


def t(lon, lat):
    n = 2**Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


W, S, E, N = 14.25, 49.98, 14.65, 50.18
x0, y0 = t(W, N)
x1, y1 = t(E, S)
X0, Y0, X1, Y1 = int(x0), int(y0), int(x1), int(y1)


def g(a):
    x, y = a
    r = urllib.request.urlopen(
        f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
    )
    im = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB")).astype(float)
    return a, im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768


out = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), np.float32)
with ThreadPoolExecutor(8) as ex:
    for a, h in ex.map(g, [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]):
        out[
            (a[1] - Y0) * 256 : (a[1] - Y0 + 1) * 256, (a[0] - X0) * 256 : (a[0] - X0 + 1) * 256
        ] = h
print(out.shape, out.min(), out.max())
np.savez("dem.npz", h=out, x0=X0, y0=Y0, z=Z)
