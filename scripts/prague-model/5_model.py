"""Step 5: what the atlas loads: public/model/ and lib/model/places.generated.ts."""

import gzip
import json
import math
import os
import re

import numpy as np
import pyarrow.parquet as pq
import shapely
from frame import KX, KY, LAT0, LON0, H, W, km
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = ROOT + "/public/model/"
os.makedirs(OUT, exist_ok=True)
GW, GH = 512, 374
D = np.load("dem.npz")
dem = D["h"]
n = 2 ** int(D["z"])
u = np.linspace(-W / 2, W / 2, GW)
v = np.linspace(-H / 2, H / 2, GH)
uu, vv = np.meshgrid(u, v)
lon = LON0 + uu / KX
lat = LAT0 - vv / KY
tx = ((lon + 180) / 360 * n - D["x0"]) * 256 - 0.5
ty = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - D["y0"]) * 256 - 0.5
sm = nd.gaussian_filter(dem, 1.1)
h = nd.map_coordinates(sm, [ty, tx], order=1)
M = np.load("masks.npz")
wt = M["water"]
MH, MW = wt.shape
gx = (uu / W + 0.5) * MW - 0.5
gy = (vv / H + 0.5) * MH - 0.5
sam = lambda a: nd.map_coordinates(a.astype(np.float32), [gy, gx], order=1, mode="nearest")
ws = (sam(wt) - 128) / 127 * 60  # metres into water
# water surface: low percentile near, smoothed only among water cells
w = ws > -25
low = nd.percentile_filter(h, 15, size=5)
num = nd.gaussian_filter(np.where(w, low, 0), 6)
den = nd.gaussian_filter(w.astype(float), 6)
lev = np.where(den > 1e-4, num / np.maximum(den, 1e-4), h)
k = np.clip((ws + 45) / 40, 0, 1)
h2 = h * (1 - k) + (lev - 1.0) * k
h2 = np.where(~w, np.maximum(h2, np.where((ws > -60), lev + 1, 0)), h2)
print("h", h2.min(), h2.max())
q = np.round(h2 * 20).astype(np.int32)  # 5 cm steps
dq = np.diff(q, axis=1, prepend=q[:, :1] * 0)
dq[1:, 0] = np.diff(q[:, 0])
zz = ((dq << 1) ^ (dq >> 31)).astype(np.uint16)
wood = sam(nd.gaussian_filter(M["wood"].astype(np.float32), 1))
wd = np.clip((wood - 96) / 8, 0, 15).astype(np.uint8)
gd = np.clip((sam(M["gard"].astype(np.float32)) - 96) / 8, 0, 15).astype(np.uint8)
veg = (wd | (gd << 4)).astype(np.uint8)
# single trees
T = pq.read_table("land.parquet", columns=["geometry", "class"])
g = T.filter(__import__("pyarrow").compute.equal(T["class"], "tree"))["geometry"]
c = shapely.get_coordinates(
    km(shapely.force_2d(shapely.from_wkb(g.to_numpy(zero_copy_only=False))))
)
G = pq.read_table("land.parquet", columns=["geometry", "class"])
G = G.filter(__import__("pyarrow").compute.equal(G["class"], "tree_row"))["geometry"]
rows = km(shapely.force_2d(shapely.from_wkb(G.to_numpy(zero_copy_only=False))))
rp = np.concatenate(
    [
        shapely.get_coordinates(shapely.line_interpolate_point(r, np.arange(0.01, r.length, 0.022)))
        for r in shapely.get_parts(rows)
        if r.geom_type == "LineString" and r.length > 0.02
    ]
)
print("trees", len(c), "row", len(rp))
c = np.r_[c, rp]
c = c[(abs(c[:, 0]) < W / 2) & (abs(c[:, 1]) < H / 2)]
# thin: one tree per 18 m cell
kk = np.unique(np.floor(c / 0.02).astype(int), axis=0, return_index=True)[1]
c = c[kk]
print("thinned", len(c))


def morton(x, z):
    a = np.clip(((x / W + 0.5) * 1023).astype(int), 0, 1023)
    b = np.clip(((z / H + 0.5) * 1023).astype(int), 0, 1023)
    m = np.zeros_like(a)
    for i in range(10):
        m |= ((a >> i) & 1) << (2 * i) | ((b >> i) & 1) << (2 * i + 1)
    return m


u16 = lambda a, L: np.clip(np.round((a / L + 0.5) * 65535), 0, 65535).astype(np.uint16)


def planes16(a):
    return (a & 255).astype(np.uint8).tobytes() + (a >> 8).astype(np.uint8).tobytes()


c = c[np.argsort(morton(c[:, 0], c[:, 1]))]
o = np.load("rects.npy")
area = o[:, 2] * o[:, 3] * 1e6
o = o[np.argsort(-area, kind="stable")]


def bl(r):
    r = r[np.argsort(morton(r[:, 0], r[:, 1]))]
    ang = np.round(r[:, 4] / math.pi * 128).astype(int) % 128
    return (
        planes16(u16(r[:, 0], W))
        + planes16(u16(r[:, 1], H))
        + np.clip(np.round(r[:, 2] * 1000 / 0.8), 3, 255).astype(np.uint8).tobytes()
        + np.clip(np.round(r[:, 3] * 1000 / 0.8), 3, 255).astype(np.uint8).tobytes()
        + (ang | (r[:, 6].astype(int) << 7)).astype(np.uint8).tobytes()
        + np.clip(np.round(r[:, 5] * 2), 1, 255).astype(np.uint8).tobytes()
    )


NB, ND = 50000, 46000
head = np.array([1, GW, GH, len(c), NB], np.uint32).tobytes()
base = (
    head
    + planes16(zz.ravel())
    + veg.tobytes()
    + planes16(u16(c[:, 0], W))
    + planes16(u16(c[:, 1], H))
    + bl(o[:NB])
)
det = np.array([1, ND], np.uint32).tobytes() + bl(o[NB : NB + ND])
for nme, d in (("prague-base", base), ("prague-detail", det)):
    z = gzip.compress(d, 9, mtime=0)
    open(OUT + nme + ".zpm", "wb").write(z)
    print(nme, len(d), len(z))
print("min area", area[np.argsort(-area)][[NB, NB + ND]])


def sv(n, a, q):
    Image.fromarray(a).save(OUT + n + ".webp", quality=q, method=6)
    print(n, os.path.getsize(OUT + n + ".webp"))


half = lambda a: np.asarray(Image.fromarray(a).resize((1024, MH // 2), Image.BOX))
sv("water", M["water"], 70)
sv("built", np.asarray(Image.fromarray(M["built"]).resize((512, 374), Image.BOX)), 70)
# bridges
B = json.load(open("bridges.json"))
wide = {
    "motorway": 26,
    "trunk": 24,
    "primary": 22,
    "secondary": 20,
    "tertiary": 17,
    "residential": 16,
    "pedestrian": 10,
    "standard_gauge": 11,
    "tram": 17,
}
res = []
for cl, nm, pts, L in B:
    if cl not in wide or (nm and ("tunel" in nm or "Rokytky" in nm)):
        continue
    p = np.array(pts)
    if (abs(p[:, 0]) > 11.3).any() or (abs(p[:, 1]) > 8.2).any():
        continue  # off the slab
    mid = shapely.LineString(p).interpolate(0.5, normalized=True)
    res.append((L, wide[cl], nm, p, (mid.x, mid.y)))
res.sort(key=lambda r: -(r[0] + r[1] / 100))
keep = []
for r in res:
    hit = [k_ for k_ in keep if math.hypot(r[4][0] - k_[4][0], r[4][1] - k_[4][1]) < 0.06]
    if not hit:
        keep.append(r)
print([(k_[2], round(k_[0], 2), [round(q, 2) for q in k_[4]]) for k_ in keep])
json.dump(
    [
        {
            "name": k_[2] or "",
            "width": k_[1],
            "points": [[round(float(a), 3), round(float(b), 3)] for a, b in k_[3]],
        }
        for k_ in keep
    ],
    open("bridges_keep.json", "w"),
    ensure_ascii=False,
)
# major roads and railways only, half size
r = np.clip(M["roads"].astype(int) + M["rail"] * 0.45, 0, 255).astype(np.uint8)
sv("roads", half(r), 52)
sv("land", np.vstack([half(M["wood"]), half(M["park"]), half(M["farm"])]), 45)
hh = lambda x, z: float(
    nd.map_coordinates(h2, [[(z / H + 0.5) * (GH - 1)], [(x / W + 0.5) * (GW - 1)]], order=1)[0]
)
src = open(ROOT + "/lib/gardens.ts").read()
gs = re.findall(r"id: '([a-z-]+)',[\s\S]*?lat: ([\d.]+),\s*lon: ([\d.]+)", src)
print(len(gs))


def top(x, z, r=0.2):
    return max(
        hh(x + r * math.cos(a) * q, z + r * math.sin(a) * q)
        for q in (0, 0.5, 1)
        for a in np.arange(0, 6.3, 0.5)
    )


G_ = {
    i: [
        round((float(lo) - LON0) * KX, 3),
        round(top((float(lo) - LON0) * KX, -(float(la) - LAT0) * KY), 1),
        round(-(float(la) - LAT0) * KY, 3),
    ]
    for i, la, lo in gs
}
# the river's course for the boats
wt_ = pq.read_table("water.parquet")
nm = wt_["names"].to_pylist()
ws_ = [
    k
    for k, (c_, n_) in enumerate(zip(wt_["class"].to_pylist(), nm))
    if c_ == "river" and n_ and n_.get("primary") == "Vltava"
]
rl = [
    g
    for g in km(
        shapely.force_2d(shapely.from_wkb(wt_["geometry"].to_numpy(zero_copy_only=False)[ws_]))
    )
    if g.geom_type == "LineString"
]
m = shapely.line_merge(shapely.union_all(rl))
ps = sorted(shapely.get_parts(m), key=lambda q: -q.length)
print([round(q.length, 2) for q in ps])
L = ps[0]
cc = shapely.get_coordinates(L.simplify(0.02))
cc = cc[(abs(cc[:, 0]) < W / 2) & (abs(cc[:, 1]) < H / 2)]
br = json.load(open("bridges_keep.json"))
ts = "// Generated by scripts/prague-model/ from OpenStreetMap (© OpenStreetMap contributors,\n// ODbL, via Overture Maps) and EU-DEM (Copernicus). Kilometres east and south of MODEL_ORIGIN;\n// heights in metres above sea level.\n"
ts += (
    "export const gardenGround: Record<string, readonly [number, number, number]> = "
    + json.dumps(G_)
    + ";\n"
)
ts += (
    "export const riverCourse: ReadonlyArray<readonly [number, number]> = "
    + json.dumps([[round(float(a), 3), round(float(b), 3)] for a, b in cc])
    + ";\n"
)
ts += (
    "export const bridges: ReadonlyArray<{name:string;width:number;points:ReadonlyArray<readonly [number,number]>}> = "
    + json.dumps(br, ensure_ascii=False)
    + ";\n"
)
open(ROOT + "/lib/model/places.generated.ts", "w").write(ts)
