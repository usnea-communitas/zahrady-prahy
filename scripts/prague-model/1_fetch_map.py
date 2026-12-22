"""Step 1: water, woods, roads and buildings of Prague from Overture Maps (OpenStreetMap, ODbL)."""

import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

R = "2026-12-16.0"
B = (14.27, 49.99, 14.62, 50.17)
base = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"


def ls(p):
    out = []
    tok = ""
    while 1:
        u = (
            base
            + "?list-type=2&prefix="
            + urllib.parse.quote(p)
            + (("&continuation-token=" + urllib.parse.quote(tok, safe="")) if tok else "")
        )
        t = urllib.request.urlopen(u).read().decode()
        out += re.findall(r"<Key>([^<]+\.parquet)</Key>", t)
        m = re.search("<NextContinuationToken>([^<]+)", t)
        if not m:
            return out
        tok = m[1]


import fsspec

H = fsspec.filesystem("https", client_kwargs={"trust_env": True}, block_size=2**20)


def want(k):
    for a in range(4):
        try:
            f = H.open(base + urllib.parse.quote(k, safe="/="), cache_type="readahead")
            pf = pq.ParquetFile(f)
            md = pf.metadata
            cols = {md.schema.column(i).path: i for i in range(md.num_columns)}
            gs = []
            for g in range(md.num_row_groups):
                rg = md.row_group(g)
                s = lambda n: rg.column(cols["bbox." + n]).statistics
                if (
                    s("xmin").min < B[2]
                    and s("xmax").max > B[0]
                    and s("ymin").min < B[3]
                    and s("ymax").max > B[1]
                ):
                    gs.append(g)
            return k, gs
        except Exception as e:
            err = e
            time.sleep(1)
    raise RuntimeError(f"could not read {k}") from err


def get(theme, typ, cols):
    ks = ls(f"release/{R}/theme={theme}/type={typ}/")
    t = time.time()
    with ThreadPoolExecutor(24) as ex:
        hits = [x for x in ex.map(want, ks) if x[1]]

    def rd(a):
        k, gs = a
        pf = pq.ParquetFile(H.open(base + urllib.parse.quote(k, safe="/="), block_size=8 * 2**20))
        have = set(pf.schema_arrow.names)
        tb = pf.read_row_groups(gs, columns=[c for c in cols if c in have])
        b = tb["bbox"].combine_chunks()
        m = pc.and_(
            pc.and_(pc.less(b.field("xmin"), B[2]), pc.greater(b.field("xmax"), B[0])),
            pc.and_(pc.less(b.field("ymin"), B[3]), pc.greater(b.field("ymax"), B[1])),
        )
        return tb.filter(m)

    tb = pa.concat_tables([rd(h) for h in hits], promote_options="default")
    pq.write_table(tb, f"{typ}.parquet")
    print(typ, len(ks), len(hits), tb.num_rows, round(time.time() - t), flush=True)


for a in [
    (
        "base",
        "water",
        ["bbox", "geometry", "subtype", "class", "names", "level", "is_intermittent"],
    ),
    ("base", "land_use", ["bbox", "geometry", "subtype", "class", "names"]),
    ("base", "land", ["bbox", "geometry", "subtype", "class", "names", "elevation"]),
    (
        "transportation",
        "segment",
        ["bbox", "geometry", "subtype", "class", "names", "road_flags", "rail_flags"],
    ),
    (
        "buildings",
        "building",
        [
            "bbox",
            "geometry",
            "height",
            "num_floors",
            "class",
            "names",
            "subtype",
            "roof_shape",
            "sources",
        ],
    ),
]:
    get(*a)
