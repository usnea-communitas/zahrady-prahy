"""Prepares the painted map for the page, from the pictures in design/painted-map/:

  prague.webp         the painting, 1672 x 941, as it was before anything was done to it
  prague-sharp.webp   the same painting made twice as large
  sky.webp            the sky that goes on above it

It writes to public/picture/ the painting with its sky (two sizes, AVIF and WebP),
`guide.webp` (where there is water, where leaves, where a light shines at night),
`course.webp` (which way the river runs, the glow of the lights) and the boats, and
to public/gardens/ the small square pictures of the gardens.

  python3 -m venv /tmp/v && /tmp/v/bin/pip install numpy opencv-python-headless pillow
  /tmp/v/bin/python scripts/painted-map/prepare.py
"""

import json
import re
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[2]
ART = HERE / 'design/painted-map'
OUT = HERE / 'public/picture'
WIDTH, HEIGHT, SKY = 1672, 941, 595  # the plane of lib/picture/camera.ts


def read(name):
    return np.asarray(Image.open(ART / name).convert('RGB')).astype(np.float32)


def save(picture, name, **options):
    Image.fromarray(np.clip(picture, 0, 255).astype(np.uint8)).save(OUT / name, **options)


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


# --- the painting and its sky ---------------------------------------------
sharp = read('prague-sharp.webp')
sharp = cv2.resize(sharp, (WIDTH * 2, HEIGHT * 2), interpolation=cv2.INTER_AREA)
sky = read('sky.webp')
tall = SKY * 2 + 110  # the skies meet in the first pixels of the painting
sky = cv2.resize(sky, (WIDTH * 2, round(sky.shape[0] * WIDTH * 2 / sky.shape[1])))[-tall:]
# the same light where they meet, column by column, softly
seam = slice(tall - 110, tall - 20)
ours = cv2.GaussianBlur(sharp[:90].mean(0, keepdims=True), (0, 0), 160)
theirs = cv2.GaussianBlur(sky[seam].mean(0, keepdims=True), (0, 0), 160)
rows = np.linspace(0, 1, tall)[:, None, None]
sky = sky + (ours - theirs) * (0.35 + 0.65 * rows)
whole = np.zeros((SKY * 2 + HEIGHT * 2, WIDTH * 2, 3), np.float32)
whole[SKY * 2 :] = sharp
blend = smooth(0, 1, np.linspace(0, 1, 90))[:, None, None]
whole[: SKY * 2] = sky[: SKY * 2]
whole[SKY * 2 : SKY * 2 + 90] = sky[SKY * 2 : SKY * 2 + 90] * (1 - blend) + sharp[:90] * blend
small = cv2.resize(whole, (WIDTH, SKY + HEIGHT), interpolation=cv2.INTER_AREA)
for name, picture, avif, webp in (
    ('prague', small, 50, 74),
    ('prague-large', whole, 45, 66),
):
    save(picture, f'{name}.avif', quality=avif, speed=3)
    save(picture, f'{name}.webp', quality=webp, method=6)

# --- what is where in the painting ------------------------------------------
painting = read('prague.webp').astype(np.uint8)
hue, full, light = cv2.split(cv2.cvtColor(painting, cv2.COLOR_RGB2HSV))
course = np.array(
    [
        [float(x), float(y)]
        for x, y in re.findall(
            r'\{ x: ([\d.]+), y: ([\d.]+) \}',
            (HERE / 'lib/picture/places.ts').read_text().split('riverCourse')[1],
        )
    ]
)

corridor = np.zeros((HEIGHT, WIDTH), np.uint8)
cv2.polylines(corridor, [(course * 100).astype(np.int32)], False, 255, 190)
water = ((hue > 88) & (hue < 112) & (full > 95) & (light > 40)).astype(np.uint8) * 255
water &= corridor
disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, disc)


def without_specks(mask, least):
    count, parts, stats, _ = cv2.connectedComponentsWithStats(mask)
    keep = [i for i in range(1, count) if stats[i, 4] > least]
    return np.isin(parts, keep).astype(np.uint8) * 255


water = without_specks(water, 900)
water = 255 - without_specks(255 - water, 160)
water = cv2.morphologyEx(water, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

leaf = (hue >= 24) & (hue <= 80) & (full > 60) & (light < 150) & (light > 18) & (water == 0)
leaf[:78] = False
leaf = np.clip((cv2.GaussianBlur(leaf.astype(np.float32), (0, 0), 2.2) - 0.35) * 2.2, 0, 1)

# windows and lit streets: small dark spots on pale walls
wall = ((light > 135) & (full < 115) & ((hue < 28) | (hue > 170))).astype(np.float32)
walls = cv2.GaussianBlur(wall, (0, 0), 4)
spots = cv2.morphologyEx(light, cv2.MORPH_BLACKHAT, np.ones((7, 7), np.uint8)).astype(np.float32)
roof = (full > 125) & ((hue < 16) | (hue > 172))
lamp = np.clip((spots - 34) / 45, 0, 1) * np.clip((walls - 0.34) * 4, 0, 1)
lamp[roof | (water > 0) | (leaf > 0.5)] = 0
lamp[:95] = 0


def plane(layer):
    return np.vstack([np.zeros((SKY, WIDTH), np.float32), layer.astype(np.float32)])


soft = cv2.GaussianBlur(water.astype(np.float32) / 255, (0, 0), 1.6)
guide = np.dstack([plane(soft), plane(leaf), plane(lamp)]) * 255
save(guide, 'guide.webp', quality=70, method=6)

# which way the water runs: the Vltava flows north, up the painting
size = (WIDTH // 8, (SKY + HEIGHT) // 8)
ys, xs = np.mgrid[0 : size[1], 0 : size[0]]
at = np.dstack([(xs + 0.5) * 8 / 100, (ys + 0.5) * 8 / 100 - SKY / 100])
steps = course[:-1] - course[1:]
steps /= np.linalg.norm(steps, axis=1, keepdims=True)
middles = (course[1:] + course[:-1]) / 2
near = np.exp(-(((at[:, :, None] - middles) ** 2).sum(-1)) / 0.18) + 1e-12
way = (near[..., None] * steps).sum(2) / near.sum(2)[..., None]
glow = cv2.resize(plane(cv2.GaussianBlur(lamp, (0, 0), 7)), size, interpolation=cv2.INTER_AREA)
save(
    np.dstack([way[..., 0] * 127 + 128, way[..., 1] * 127 + 128, np.clip(glow * 2.6, 0, 1) * 255]),
    'course.webp',
    lossless=True,
)

# --- the two boats side by side, bow up, without the pale edge ----------------
sheet = Image.new('RGBA', (256, 240))
for i, name in enumerate(('boat-ochre', 'boat-brick')):
    boat = np.asarray(Image.open(ART / f'{name}.webp').convert('RGBA')).copy()
    solid = cv2.erode((boat[..., 3] > 200).astype(np.uint8), disc)
    solid = cv2.dilate(without_specks(solid, 400), np.ones((5, 5), np.uint8))
    boat[..., 3] = (cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1)).astype(np.uint8)
    boat = Image.fromarray(boat).crop(Image.fromarray(solid).getbbox())
    boat.thumbnail((118, 232), Image.LANCZOS)
    sheet.paste(boat, (128 * i + (128 - boat.width) // 2, (240 - boat.height) // 2))
sheet.save(OUT / 'boats.webp', quality=86, method=6)

# --- the gardens in a round frame: a square cut around what each is known for ---
cuts = json.loads((HERE / 'scripts/painted-map/cuts.json').read_text())
for garden, (left, top, side) in cuts.items():
    picture = Image.open(HERE / f'public/gardens/{garden}-painting.webp').convert('RGB')
    picture = picture.crop((left, top, left + side, top + side))
    picture.resize((240, 240), Image.LANCZOS).save(
        HERE / f'public/gardens/{garden}-round.webp', quality=78, method=6
    )

for file in sorted(OUT.iterdir()):
    print(f'{file.name}: {file.stat().st_size:,} bytes')
