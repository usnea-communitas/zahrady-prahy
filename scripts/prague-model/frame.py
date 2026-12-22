"""The frame of the model, shared by every step: kilometres east and south of a point near Žižkov."""

import math

import numpy as np
import shapely

LAT0, LON0 = 50.08, 14.445
KX = math.cos(math.radians(LAT0)) * 111.320
KY = 111.195
W, H = 22.9, 16.7


def km(g):
    return shapely.transform(g, lambda c: np.c_[(c[:, 0] - LON0) * KX, -(c[:, 1] - LAT0) * KY])
