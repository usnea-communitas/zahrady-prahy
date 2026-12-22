"""The sky above the painting, for tall stages: design/painted-map/sky.webp.

The painting ends with a narrow band of cloud. This lays the same clouds in
larger and larger banks above it, with the grain of the paper on top.

    python3 scripts/painted-map/sky.py
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[2] / "design" / "painted-map"
WIDTH, HEIGHT = 3344, 1320
BAND = 56  # the rows of the painting with nothing but cloud

painting = np.asarray(Image.open(HERE / "prague.webp").convert("RGB"), np.float32)
band = painting[2 : 2 + BAND]
light = cv2.GaussianBlur(band, (0, 0), 40).mean((0, 1))
soft = cv2.GaussianBlur(band, (0, 0), sigmaX=60, sigmaY=14)
clouds = band - soft * 0.75 - light * 0.25

total = np.zeros((HEIGHT, WIDTH, 3), np.float32)
weight = np.zeros((HEIGHT, 1, 1), np.float32)
# how much larger, moved by, mirrored, top row, strength
for scale, shift, mirrored, top, strength in [
    (11.0, 700, True, -250, 1.3),
    (10.0, 100, False, 60, 1.3),
    (9.0, 1250, True, 330, 1.25),
    (7.5, 900, True, 620, 1.2),
    (5.5, 1200, False, 806, 1.15),
    (4.2, 500, True, 966, 1.1),
    (3.2, 100, False, 1081, 1.05),
    (2.4, 760, True, 1166, 1.0),
    (2.0, 0, False, 1208, 1.0),
]:
    bank = np.roll(clouds[:, ::-1] if mirrored else clouds, shift, 1)
    bank = np.concatenate([bank, bank], 1)[:, : int(WIDTH / scale) + 2]
    rows = int(BAND * scale)
    bank = cv2.resize(bank, (WIDTH, rows), interpolation=cv2.INTER_CUBIC)
    fade = np.sin(np.linspace(0, np.pi, rows)) ** 0.8
    for row in range(max(0, -top), min(rows, HEIGHT - top)):
        total[top + row] += bank[row] * fade[row] * strength
        weight[top + row] += fade[row]

down = np.linspace(0, 1, HEIGHT)[:, None, None]
sky = np.array([226, 203, 172.0]) * (1 - down) + light * down
sky = sky + total / np.maximum(weight, 0.35)
noise = np.random.default_rng(3)
fine = noise.normal(0, 1, (HEIGHT, WIDTH)).astype(np.float32)
coarse = noise.normal(0, 1, (HEIGHT // 2, WIDTH // 2)).astype(np.float32)
grain = cv2.GaussianBlur(fine, (0, 0), 1.1) * 3.2
grain += cv2.GaussianBlur(coarse, (0, 0), 2.2).repeat(2, 0).repeat(2, 1) * 7
sky = sky + grain[..., None] * np.array([1, 0.96, 0.88])
Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8)).save(
    HERE / "sky.webp", quality=90
)
