"""The data of the picture map: where its river, woods, streets, houses and trees stand.

Reads what the 3D model already uses (public/model/, lib/model/places.generated.ts:
OpenStreetMap via Overture Maps, ODbL) and generalises it the way a picture map
does: the river a little wider, woods as whole shapes, one drawn house for a
cluster of real ones. Writes public/picture/ground.webp and town.zpm.

    python3 -m venv /tmp/v && /tmp/v/bin/pip install numpy pillow scipy
    /tmp/v/bin/python scripts/picture-map/build.py
"""

import gzip
import json
import math
import os
import re

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
W, H = 22.9, 16.7
LAT0, LON0 = 50.08, 14.445
KX, KY = math.cos(math.radians(LAT0)) * 111.320, 111.195
MW, MH = 2048, 1494  # working size, 11 m a pixel
TW, TH = 1024, 747  # tile size in the picture
PX = W / MW
rng = np.random.default_rng(13)


def picture(name):
    return np.asarray(Image.open(f"{ROOT}/public/model/{name}.webp").convert("L")).astype(np.float32)


def big(a):
    return np.asarray(Image.fromarray(a).resize((MW, MH), Image.BILINEAR))


land = picture("land")
third = land.shape[0] // 3
wood, park, farm = (big(land[i * third : (i + 1) * third]) for i in range(3))
water, roads = big(picture("water")), big(picture("roads"))


def whole(mask, spread_m, least_km2, holes_km2=0.0):
    """One smooth shape instead of many: blurred, cut again, small pieces left out."""
    m = nd.gaussian_filter(mask.astype(np.float32), spread_m / 1000 / PX) > 0.5
    for invert, least in ((False, least_km2), (True, holes_km2)):
        part, n = nd.label(~m if invert else m)
        size = nd.sum_labels(np.ones_like(part), part, np.arange(n + 1)) * PX * PX
        drop = size < least
        drop[0] = False
        m = np.where(drop[part], invert, m)
    return m.astype(bool)


def distance(mask):  # kilometres, positive inside
    return (nd.distance_transform_edt(mask) - nd.distance_transform_edt(~mask)) * PX


def tile(d, reach_m):  # 128 at the edge, `reach_m` to either end
    d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((TW, TH), Image.BOX))
    return np.clip(128 + d * 1000 / reach_m * 127, 0, 255).astype(np.uint8)


# the river: 55 m wider on either side, islands kept where they are large
near = distance(water > 128)
river = whole(near > -0.055, 45, 0.09, 0.03)
river_d = distance(river)
woods = whole((wood > 118) | (nd.gaussian_filter((wood > 128).astype(np.float32), 8) > 0.45), 70, 0.12, 0.06)
woods &= river_d < -0.03
woods_d = distance(woods)
fields = whole(farm > 128, 80, 0.2, 0.1) & (river_d < -0.03)
greens = whole(park > 128, 60, 0.06, 0.03) & (river_d < -0.03)
streets = whole(nd.maximum_filter(roads, 3) > 120, 22, 0.02)

# buildings of the model
raw = b"".join(gzip.decompress(open(f"{ROOT}/public/model/prague-{n}.zpm", "rb").read()) for n in ["base"])
version, gw, gh, nt, nb = np.frombuffer(raw[:20], np.uint32)
at = 20 + gw * gh * 3 + nt * 4


def houses(buf, n):
    p = 0

    def wide():
        nonlocal p
        v = buf[p : p + n].astype(np.uint16) | (buf[p + n : p + 2 * n].astype(np.uint16) << 8)
        p += 2 * n
        return v

    x, z = (wide() / 65535 - 0.5) * W, (wide() / 65535 - 0.5) * H
    c = [buf[p + i * n : p + (i + 1) * n].astype(np.float32) for i in range(4)]
    return np.c_[x, z, c[0] * 0.8, c[1] * 0.8, c[3] / 2]


det = gzip.decompress(open(f"{ROOT}/public/model/prague-detail.zpm", "rb").read())
nd_ = int(np.frombuffer(det[:8], np.uint32)[1])
b = np.r_[houses(np.frombuffer(raw[at:], np.uint8), int(nb)), houses(np.frombuffer(det[8:], np.uint8), nd_)]
ix = np.clip(((b[:, 0] / W + 0.5) * MW).astype(int), 0, MW - 1)
iz = np.clip(((b[:, 1] / H + 0.5) * MH).astype(int), 0, MH - 1)
ground = b[:, 2] * b[:, 3]


def field(v, sigma_m):
    a = np.zeros((MH, MW), np.float32)
    np.add.at(a, (iz, ix), v)
    return nd.gaussian_filter(a, sigma_m / 1000 / PX) / (PX * 1000) ** 2


cover = field(ground, 90)  # share of the ground under roofs
tall = field(ground * b[:, 4], 90) / np.maximum(cover, 1e-4)
large = field(ground * ground, 90) / np.maximum(cover, 1e-4)
town = whole(cover > 0.07, 90, 0.12, 0.1) & (river_d < 0)

tiles = [
    tile(river_d, 220),
    tile(woods_d, 220),
    tile(distance(fields), 220),
    tile(distance(town), 220),
    tile(distance(streets), 90),
]
out = f"{ROOT}/public/picture"
os.makedirs(out, exist_ok=True)
Image.fromarray(np.vstack(tiles)).save(f"{out}/ground.webp", quality=62, method=6)

# what must stay clear: gardens and landmarks stand there, drawn large
src = open(f"{ROOT}/lib/gardens.ts").read()
clear = [
    ((float(lo) - LON0) * KX, -(float(la) - LAT0) * KY, 0.62, 0.5)
    for la, lo in re.findall(r"lat: ([\d.]+),\s*lon: ([\d.]+)", src)
]
art = json.load(open(f"{ROOT}/scripts/picture-map/landmarks.json"))
clear += [((m["lon"] - LON0) * KX, -(m["lat"] - LAT0) * KY, m["clear"], m["clear"] * 0.7) for m in art]


def is_clear(x, z):
    return any(((x - cx) / rx) ** 2 + ((z - cz + 0.12) / rz) ** 2 < 1 for cx, cz, rx, rz in clear)


def look(a, x, z):
    return a[min(MH - 1, max(0, int((z / H + 0.5) * MH))), min(MW - 1, max(0, int((x / W + 0.5) * MW)))]


streets_d = distance(streets)
# kinds of sprite, in the order of the sheet (components/picture/sprites.ts)
OLD, TENEMENT, VILLA, PANEL, TOWER, HALL = [0, 1, 2, 3], [1, 2, 3], [4, 5, 5], [6], [7], [8]
LEAF, POPLAR, SPRUCE, FRUIT, GROVE, SPRUCES = 9, 10, 11, 12, 13, 14
items = []
STEP_X, STEP_Z = 0.235, 0.2
for row in range(int(H / STEP_Z)):
    for col in range(int(W / STEP_X)):
        x = -W / 2 + (col + 0.5 + (row % 2) * 0.5) * STEP_X + rng.uniform(-0.05, 0.05)
        z = -H / 2 + (row + 0.5) * STEP_Z + rng.uniform(-0.03, 0.03)
        if look(river_d, x, z) > -0.07 or look(streets_d, x, z) > -0.045 or is_clear(x, z):
            continue
        c, t, s = look(cover, x, z), look(tall, x, z), look(large, x, z)
        middle = math.hypot(x + 1.2, z + 0.7)
        if c < 0.085 or look(woods_d, x, z) > 0 or rng.random() > 0.35 + c * 3.2:
            continue
        if s > 3200 and t < 16 and middle > 3:
            kind = rng.choice(HALL)
        elif t > 30 and middle > 3.4:
            kind = rng.choice(TOWER + PANEL)
        elif t > 17 and middle > 3.6:
            kind = rng.choice(PANEL)
        elif middle < 1.9:
            kind = rng.choice(OLD)
        elif c > 0.24 and middle < 5.5:
            kind = rng.choice(TENEMENT)
        else:
            kind = rng.choice(VILLA)
        items.append((x, z, kind, rng.uniform(0.86, 1.14)))
homes = len(items)
grove = nd.gaussian_filter(rng.random((MH, MW)).astype(np.float32), 42)
grove = grove > np.median(grove)
STEP_X, STEP_Z = 0.2, 0.15
built = np.zeros((MH, MW), bool)
for x, z, _, _ in items:
    built[int((z / H + 0.5) * MH), int((x / W + 0.5) * MW)] = True
free = distance(~built)
for row in range(int(H / STEP_Z)):
    for col in range(int(W / STEP_X)):
        x = -W / 2 + (col + 0.5 + (row % 2) * 0.5) * STEP_X + rng.uniform(-0.06, 0.06)
        z = -H / 2 + (row + 0.5) * STEP_Z + rng.uniform(-0.04, 0.04)
        if look(river_d, x, z) > -0.05 or look(streets_d, x, z) > -0.04 or is_clear(x, z):
            continue
        size = rng.uniform(0.8, 1.2)
        if look(woods_d, x, z) > 0.02:
            pine = look(grove, x, z)
            deep = look(woods_d, x, z) > 0.14
            kind = (SPRUCES if deep else SPRUCE) if pine else (GROVE if deep else LEAF)
            if deep and rng.random() < 0.35:
                continue
        elif look(free, x, z) < 0.12:
            continue
        elif look(greens, x, z) and rng.random() < 0.42:
            kind = rng.choice([LEAF, LEAF, FRUIT, POPLAR])
        elif look(cover, x, z) > 0.05 and rng.random() < 0.4:
            kind = rng.choice([LEAF, FRUIT, LEAF])
            size *= 0.8
        elif not look(fields, x, z) and rng.random() < 0.12:
            kind = rng.choice([LEAF, POPLAR, FRUIT])
        elif look(fields, x, z) and rng.random() < 0.018:
            kind = LEAF
        else:
            continue
        items.append((x, z, kind, size))


def room(points):
    """How much room each thing has when the map is seen from afar: the spacing
    (km) at which it is still kept. Seen from far off only a few well spread
    houses and trees are drawn, larger; the others grow in between on the way in."""
    p = np.array([[x, z * 1.25] for x, z, _, _ in points])
    order = rng.permutation(len(p))
    spacing = np.zeros(len(p))
    kept = np.empty((0, 2))
    for r in np.geomspace(0.9, 0.14, 26):
        for i in order:
            if spacing[i] or (len(kept) and np.min(np.sum((kept - p[i]) ** 2, 1)) < r * r):
                continue
            spacing[i] = r
            kept = np.vstack([kept, p[i]])
    spacing[spacing == 0] = 0.14
    return spacing


gaps = np.r_[room(items[:homes]), room(items[homes:])]
order = np.argsort([i[1] for i in items])
a = np.array(items)[order]
gaps = gaps[order]
print("houses", homes, "trees", len(a) - homes)


def planes16(v, size):
    q = np.clip(np.round((v / size + 0.5) * 65535), 0, 65535).astype(np.uint16)
    return (q & 255).astype(np.uint8).tobytes() + (q >> 8).astype(np.uint8).tobytes()


data = (
    np.array([2, len(a)], np.uint32).tobytes()
    + planes16(a[:, 0], W)
    + planes16(a[:, 1], H)
    + a[:, 2].astype(np.uint8).tobytes()
    + np.round(a[:, 3] * 100).astype(np.uint8).tobytes()
    + np.clip(np.round(gaps * 250), 0, 255).astype(np.uint8).tobytes()
)
open(f"{out}/town.zpm", "wb").write(gzip.compress(data, 9, mtime=0))
for n in ("ground.webp", "town.zpm"):
    print(n, os.path.getsize(f"{out}/{n}"))
