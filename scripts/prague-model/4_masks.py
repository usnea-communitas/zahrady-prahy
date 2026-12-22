"""Step 4: water, woods, parks, fields and roads as pictures, and the bridges over the river."""

import json

import numpy as np
import pyarrow.parquet as pq
import shapely
import shapely.ops
from frame import H, W, km
from PIL import Image, ImageDraw
from scipy import ndimage as nd

S = 2
MW, MH = 2048, int(round(2048 * H / W))
RW, RH = MW * S, MH * S
print(MW, MH)


def px(p):
    return [((x / W + 0.5) * RW, (z / H + 0.5) * RH) for x, z in p]


def polys(geoms, img, val=255):
    d = ImageDraw.Draw(img)
    for g in geoms:
        for p in shapely.get_parts(g):
            if p.geom_type != "Polygon":
                continue
            d.polygon(px(p.exterior.coords), fill=val)
            if p.interiors:
                for r in p.interiors:
                    d.polygon(px(r.coords), fill=0)


def lines(geoms, img, w, val=255):
    d = ImageDraw.Draw(img)
    for g in geoms:
        for p in shapely.get_parts(g):
            if p.geom_type == "LineString":
                d.line(px(p.coords), fill=val, width=w, joint="curve")


def new():
    return Image.new("L", (RW, RH), 0)


def load(t, cols=("subtype", "class", "names")):
    T = pq.read_table(t + ".parquet")
    g = km(shapely.force_2d(shapely.from_wkb(T["geometry"].to_numpy(zero_copy_only=False))))
    return g, [np.array(T[c].to_pylist(), object) for c in cols]


def multi(sel):  # draw polygons one by one so holes only cut their own polygon
    acc = np.zeros((RH, RW), bool)
    big = [
        g
        for g in sel
        if any(len(p.interiors) for p in shapely.get_parts(g) if p.geom_type == "Polygon")
    ]
    bs = set(id(g) for g in big)
    simple = [g for g in sel if id(g) not in bs]
    i = new()
    polys(simple, i)
    acc |= np.asarray(i) > 0
    for g in big:
        b = shapely.bounds(g)
        x0, y0 = max(0, int((b[0] / W + 0.5) * RW) - 1), max(0, int((b[1] / H + 0.5) * RH) - 1)
        x1, y1 = min(RW, int((b[2] / W + 0.5) * RW) + 2), min(RH, int((b[3] / H + 0.5) * RH) + 2)
        if x1 <= x0 or y1 <= y0:
            continue
        im = Image.new("L", (x1 - x0, y1 - y0), 0)
        d = ImageDraw.Draw(im)
        for p in shapely.get_parts(g):
            if p.geom_type != "Polygon":
                continue
            f = lambda c: [(a - x0, b_ - y0) for a, b_ in px(c)]
            d.polygon(f(p.exterior.coords), fill=255)
            for r in p.interiors:
                d.polygon(f(r.coords), fill=0)
        acc[y0:y1, x0:x1] |= np.asarray(im) > 0
    return acc


def sdf(m, r):  # metres r -> 0..255, 128 at the edge
    q = W * 1000 / RW
    d = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) * q
    d = d.reshape(MH, S, MW, S).mean((1, 3))
    return np.clip(128 + d / r * 127, 0, 255).astype(np.uint8)


g, (st, cl, nm) = load("water")
area = shapely.area(g) * 1e6
wsel = (
    np.isin(st, ["river", "lake", "reservoir", "water", "canal", "pond"])
    & ~np.isin(cl, ["wastewater", "basin"])
    & (area > 2500)
)
water = multi(g[wsel])
i = new()
lines(g[(cl == "river") & (area == 0)], i, 2)
streams = np.asarray(i) > 0
print("water", water.mean(), {str(n and n.get("primary")) for n in nm[wsel & (area > 50000)]})
lg, (ls, lc, _) = load("land")
lu, (us, uc, _) = load("land_use")
isl = lg[np.isin(lc, ["islet", "island"])]
print("islands", len(isl))
forest = multi(lg[np.isin(ls, ["forest"])])
scrub = multi(lg[(ls == "shrub") & (shapely.area(lg) > 0)])
park = multi(
    np.r_[
        lu[
            np.isin(us, ["park", "golf", "cemetery", "horticulture", "managed"])
            | np.isin(
                uc, ["meadow", "recreation_ground", "cemetery", "grave_yard", "pitch", "dog_park"]
            )
        ],
        lg[np.isin(ls, ["grass", "wetland"])],
    ]
)
farm = multi(lu[np.isin(uc, ["farmland", "vineyard", "orchard"])])
gard = multi(lu[np.isin(uc, ["allotments", "orchard", "vineyard"])])
T = pq.read_table("segment.parquet")
sg = km(shapely.force_2d(shapely.from_wkb(T["geometry"].to_numpy(zero_copy_only=False))))
sc = np.array(T["class"].to_pylist(), object)
flags = T["road_flags"].to_pylist()
rfl = T["rail_flags"].to_pylist() if "rail_flags" in T.column_names else [None] * len(sg)


def fl(f, w):
    return [x["between"] for x in (f or []) if w in (x["values"] or [])]


tun = np.array(
    [
        any(b is None for b in fl(f, "is_tunnel")) or any(b is None for b in fl(r, "is_tunnel"))
        for f, r in zip(flags, rfl)
    ]
)
i = new()
for cs, w in ((["motorway", "trunk"], 6), (["primary"], 5), (["secondary"], 4), (["tertiary"], 3)):
    lines(sg[np.isin(sc, cs) & ~tun], i, w)
roads = np.asarray(i).reshape(MH, S, MW, S).mean((1, 3))
i = new()
lines(sg[(sc == "standard_gauge") & ~tun], i, 2)
rail = np.asarray(i).reshape(MH, S, MW, S).mean((1, 3))
i = new()
lines(sg[np.isin(sc, ["residential", "living_street", "unclassified", "pedestrian"]) & ~tun], i, 2)
minor = np.asarray(i).reshape(MH, S, MW, S).mean((1, 3))
o = np.load("rects.npy")
b = np.zeros((MH, MW))
np.add.at(
    b,
    (
        np.clip(((o[:, 1] / H + 0.5) * MH).astype(int), 0, MH - 1),
        np.clip(((o[:, 0] / W + 0.5) * MW).astype(int), 0, MW - 1),
    ),
    o[:, 2] * o[:, 3] * 1e6 / (W * 1000 / MW) ** 2,
)
built = np.clip(nd.gaussian_filter(b, 5) * 255 * 1.6, 0, 255).astype(np.uint8)
np.savez_compressed(
    "masks.npz",
    water=sdf(water, 60),
    wood=sdf(forest, 60),
    park=sdf(park & ~forest, 60),
    farm=sdf(farm & ~forest, 60),
    roads=roads,
    rail=rail,
    minor=minor,
    built=built,
    scrub=sdf(scrub, 60),
    gard=sdf(gard, 60),
)
# bridges over the river
bl = []
river = shapely.union_all(shapely.make_valid(g[wsel & (area > 50000)]))
rcl = np.isin(
    sc,
    [
        "motorway",
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "residential",
        "pedestrian",
        "standard_gauge",
        "tram",
        "living_street",
        "footway",
        "cycleway",
        "unclassified",
    ],
)
names = T["names"].to_pylist()
for k in np.where(rcl)[0]:
    L = sg[k].length
    for f in fl(flags[k], "is_bridge") + fl(rfl[k], "is_bridge"):
        a, b_ = (0, 1) if f is None else f
        s = shapely.ops.substring(sg[k], a * L, b_ * L)
        if s is None or s.geom_type != "LineString" or s.length < 0.06:
            continue
        if s.intersection(river).length > 0.05:
            bl.append(
                (
                    sc[k],
                    (names[k] or {}).get("primary"),
                    [(round(x, 4), round(z, 4)) for x, z in s.simplify(0.004).coords],
                    round(s.length, 3),
                )
            )
json.dump(bl, open("bridges.json", "w"), ensure_ascii=False)
print(len(bl))
[print(q[0], q[1], q[3], len(q[2])) for q in bl]
