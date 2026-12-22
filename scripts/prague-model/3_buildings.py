"""Step 3: every building of 75 m² and more as oriented boxes, with a height."""

import math
import time

import numpy as np
import pyarrow.parquet as pq
import shapely
from frame import H, W, km
from scipy.spatial import cKDTree

t = time.time()
b = pq.read_table(
    "building.parquet",
    columns=["geometry", "height", "num_floors", "class", "roof_shape", "subtype"],
)
g = km(shapely.from_wkb(b["geometry"].to_numpy(zero_copy_only=False)))
g = shapely.force_2d(g)
c = shapely.centroid(g)
x, y = shapely.get_x(c), shapely.get_y(c)
a = shapely.area(g) * 1e6
cl = np.array(b["class"].to_pylist(), object)
fl = np.array([np.nan if v is None else v for v in b["num_floors"].to_pylist()], float)
ht = np.array([np.nan if v is None else v for v in b["height"].to_pylist()], float)
rs = np.array(b["roof_shape"].to_pylist(), object)
ok = (
    (abs(x) < W / 2 - 0.03)
    & (abs(y) < H / 2 - 0.03)
    & (a > 75)
    & ~np.isin(
        cl,
        [
            "garage",
            "garages",
            "shed",
            "roof",
            "service",
            "carport",
            "hut",
            "greenhouse",
            "cabin",
            "bridge_structure",
        ],
    )
)
print(
    "kept", ok.sum(), "of", len(a), [(q, int((a[ok] > q).sum())) for q in (100, 150, 200, 300, 500)]
)
g, x, y, a, cl, fl, ht, rs = [v[ok] for v in (g, x, y, a, cl, fl, ht, rs)]
h = np.where(np.isnan(ht), fl * 3.1 + 2, ht)
known = ~np.isnan(h)
big = a > 1500
for m in (big, ~big):
    tr = cKDTree(np.c_[x, y][known & m])
    d, i = tr.query(np.c_[x, y][~known & m], k=5)
    med = np.median(h[known & m][i], 1)
    med = np.where(
        np.isin(cl[~known & m], ["industrial", "warehouse", "retail", "commercial", "hangar"]),
        np.minimum(med, 11),
        med,
    )
    med = np.where(a[~known & m] < 130, np.minimum(med, 8.5), med)
    h[~known & m] = med
h = np.clip(h, 4, 110)
# split into oriented rectangles that fill their share of the footprint
out = []


def rect(p):
    r = shapely.minimum_rotated_rectangle(p)
    q = shapely.get_coordinates(r)
    if len(q) < 5:
        return None
    e1 = q[1] - q[0]
    e2 = q[2] - q[1]
    l1, l2 = np.hypot(*e1), np.hypot(*e2)
    if l1 < l2:
        e1, e2, l1, l2 = e2, e1, l2, l1
    return q[:4].mean(0), l1, l2, math.atan2(e1[1], e1[0]), e1 / max(l1, 1e-9)


def split(p, depth, hh, flat):
    if p.is_empty or p.area * 1e6 < 30:
        return
    if p.geom_type != "Polygon":
        for q in getattr(p, "geoms", []):
            split(q, depth, hh, flat)
        return
    r = rect(p)
    if r is None:
        return
    cc, l, w, an, u = r
    fill = p.area / (l * w)
    if depth < 5 and ((fill < 0.72 and p.area * 1e6 > 140) or l > 0.15):
        v = np.array([-u[1], u[0]])
        B = 2 * l
        L = shapely.Polygon([cc + v * B, cc - v * B, cc - v * B + u * B, cc + v * B + u * B])
        k = shapely.intersection(p, L)
        split(k, depth + 1, hh, flat)
        split(shapely.difference(p, L), depth + 1, hh, flat)
        return
    s = math.sqrt(min(1, fill / 0.93))  # keep the built area honest
    out.append((cc[0], cc[1], l * s, w * s, an % math.pi, hh, flat))


for i in range(len(g)):
    flat = (rs[i] == "flat") or (
        rs[i] is None
        and (
            h[i] > 24
            or a[i] > 900
            and h[i] < 14
            or cl[i] in ("industrial", "warehouse", "retail", "apartments")
            and h[i] > 14
        )
    )
    split(shapely.make_valid(g[i]), 0, h[i], bool(flat))
o = np.array(out)
print(
    "rects",
    len(o),
    "flat",
    o[:, 6].mean(),
    "t",
    time.time() - t,
    [(q, int((o[:, 2] * o[:, 3] * 1e6 > q).sum())) for q in (100, 150, 200, 300, 500)],
)
np.save("rects.npy", o)
