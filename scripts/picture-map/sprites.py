"""Packs the drawings of the picture map into two sheets for the graphics card.

Reads the originals in design/picture-map/ (see its README for how they were
made), cuts the grids apart, trims every drawing and writes

    public/picture/town.webp      houses, trees, landmarks, boats, trams, birds
    public/picture/town-lit.webp  the windows that light up at night
    public/picture/gardens.webp   the thirteen gardens
    lib/picture/sprites.generated.ts  where each drawing lies on its sheet

    /tmp/v/bin/python scripts/picture-map/sprites.py
"""

import os

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ART = f"{ROOT}/design/picture-map"
OUT = f"{ROOT}/public/picture"
SHEET = 2048
PAD = 6

GRIDS = {
    "town": (4, 208, """old-white old-yellow old-pink old-row villa house panel tower
        leaf poplar spruce linden fruit willow grove spruces"""),
    "marks": (3, 330, """castle tyn petrin zizkov-tower vysehrad national-theatre
        bridge-tower national-museum dancing-house"""),
    "movers": (4, 176, """steamer rowing-boat pedal-boat swan tram balloon bird-up bird-down
        hall hvezda troja-chateau - butterfly bee station flag"""),
}
LARGE = {"hvezda", "troja-chateau", "station", "balloon"}
GARDENS = """metrofarm prales kotlaska troja mecislavka vidimova prokopka velky-haj
    liboza prazelenina na-plani zizkovska-zahradka na-polske""".split()


def trim(image):
    alpha = np.asarray(image)[:, :, 3] > 40
    part, n = nd.label(nd.binary_dilation(alpha, iterations=3))
    if n > 1:  # specks beside the drawing
        size = nd.sum_labels(alpha, part, np.arange(1, n + 1))
        alpha &= np.isin(part, np.flatnonzero(size > size.max() * 0.02) + 1)
    ys, xs = np.where(alpha)
    return image.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def fit(image, size):
    k = size / max(image.size)
    box = (max(1, round(image.width * k)), max(1, round(image.height * k)))
    return image.convert("RGBa").resize(box, Image.LANCZOS).convert("RGBA")


def windows(image):
    """Small dark blue panes: they get light at night. Large ones are walls in the shade."""
    a = np.asarray(image).astype(int)
    r, g, b, alpha = (a[:, :, i] for i in range(4))
    dark = (r < 75) & (g < 80) & (b > 70) & (b < 160) & (alpha > 200)
    part, n = nd.label(dark)
    size = nd.sum_labels(dark, part, np.arange(n + 1))
    unit = image.width * image.height
    good = (size > unit * 0.00035) & (size < unit * 0.0095)
    good[0] = False
    return Image.fromarray((good[part] * 255).astype(np.uint8))


def pack(drawings, quality, name, lit=False):
    """Rows of similar height, one under another."""
    places, x, y, row = {}, PAD, PAD, 0
    for key, image in sorted(drawings.items(), key=lambda d: -d[1].height):
        if x + image.width + PAD > SHEET:
            x, y, row = PAD, y + row + PAD * 2, 0
        places[key] = (x, y, image.width, image.height)
        x += image.width + PAD * 2
        row = max(row, image.height)
    height = (y + row + PAD + 63) // 64 * 64
    sheet = Image.new("RGBA", (SHEET, height))
    light = Image.new("L", (SHEET, height))
    for key, (left, top, _, _) in places.items():
        sheet.paste(drawings[key], (left, top))
        if lit and key in LIT:
            light.paste(windows(drawings[key]), (left, top))
    sheet.save(f"{OUT}/{name}.webp", quality=quality, method=6, alpha_quality=90)
    if lit:
        light.resize((SHEET // 2, height // 2), Image.BOX).save(
            f"{OUT}/{name}-lit.webp", quality=60, method=6
        )
    return places, height


things, LIT = {}, set()
for sheet, (n, size, names) in GRIDS.items():
    if not os.path.exists(f"{ART}/{sheet}.webp"):
        print("missing", sheet)
        continue
    picture = Image.open(f"{ART}/{sheet}.webp").convert("RGBA")
    if sheet == "movers":  # this sheet came with a soft halo around everything
        solid = np.clip((np.asarray(picture)[:, :, 3].astype(int) - 190) * 255 // 55, 0, 255)
        picture.putalpha(Image.fromarray(solid.astype(np.uint8)))
    # the grid is not exact: a drawing belongs to the cell that holds its middle
    alpha = np.asarray(picture)[:, :, 3] > 60
    part, count = nd.label(nd.binary_dilation(alpha, iterations=5))
    middle = nd.center_of_mass(alpha, part, np.arange(1, count + 1))
    cell = picture.width / n
    owner = np.zeros(count + 1, int) - 1
    for i, (cy, cx) in enumerate(middle, 1):
        owner[i] = int(cy // cell) * n + int(cx // cell)
    whose = owner[part]
    for i, name in enumerate(names.split()):
        if name == "-":  # not used
            continue
        a = np.asarray(picture).copy()
        a[whose != i] = 0
        things[name] = fit(trim(Image.fromarray(a)), 260 if name in LARGE else size)
        if sheet == "marks" or (sheet == "town" and i < 8) or name in ("hall", "station", "troja-chateau", "tram", "steamer", "hvezda"):
            LIT.add(name)

gardens = {}
os.makedirs(f"{ROOT}/public/gardens", exist_ok=True)
for name in GARDENS:
    if not os.path.exists(f"{ART}/{name}.webp"):
        print("missing", name)
        continue
    image = trim(Image.open(f"{ART}/{name}.webp").convert("RGBA"))
    gardens[name] = fit(image, 398)
    fit(image, 960).save(f"{ROOT}/public/gardens/{name}.webp", quality=80, method=6, alpha_quality=85)
    fit(image, 440).save(f"{ROOT}/public/gardens/{name}-medium.webp", quality=78, method=6, alpha_quality=85)
    fit(image, 200).save(f"{ROOT}/public/gardens/{name}-small.webp", quality=80, method=6, alpha_quality=85)

town, town_height = pack(things, 84, "town", lit=True)
yard, yard_height = pack(gardens, 82, "gardens")


def table(name, places):
    rows = "\n".join(
        f"  {key if key.isidentifier() else repr(key)}: [{', '.join(map(str, box))}]," for key, box in places.items()
    )
    return f"export const {name} = {{\n{rows}\n}} as const satisfies Record<string, Box>;\n"


with open(f"{ROOT}/lib/picture/sprites.generated.ts", "w") as f:
    f.write(
        "// Generated by scripts/picture-map/sprites.py: where each drawing lies on its\n"
        "// sheet in public/picture/ (left, top, width and height in pixels).\n"
        "type Box = readonly [number, number, number, number];\n"
        f"export const TOWN_SHEET = {{ width: {SHEET}, height: {town_height} }} as const;\n"
        f"export const GARDEN_SHEET = {{ width: {SHEET}, height: {yard_height} }} as const;\n"
        + table("townSprites", town)
        + table("gardenSprites", yard)
    )
for n in ("town", "town-lit", "gardens"):
    print(n, os.path.getsize(f"{OUT}/{n}.webp"))
