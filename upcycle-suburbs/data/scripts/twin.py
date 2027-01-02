"""Shared frames for the side-by-side map of Hampton Roads and Barcelona: the same size on the ground, in kilometres.

Jason (12-07): "It would be amazing to see a side by side dot map with people AND transit, with the ground color being
classed into industrial, retail/commercial, residential, and mixed. Car free means no household needing one."

Each frame is 44 km across and 36 km tall, centred so it holds the harbour and its cities: Hampton Roads from Newport
News and Hampton to Norfolk, Portsmouth and the Virginia Beach oceanfront; Barcelona from Castelldefels to Badalona and
inland to Sabadell and Terrassa. Positions are kilometres east and north of the frame's centre (a local equirectangular
projection; over 44 km its error is under 0.1%).

GROUND=whole in the environment swaps the Hampton Roads frame for the whole region: the seven cities, Poquoson, York County,
James City County and Williamsburg, 89.6 by 99.2 km, from the North Carolina line to Croaker and from Holland to Sandbridge
(the same projection, now off by 0.6% at the far edges). Its squares are the old frame's squares with more around them, so what was
measured on the old ground can be measured again on the new one. Files made for it carry TAG in their names.
"""
import math
import os

WHOLE = os.environ.get("GROUND") == "whole"
TAG = "_whole" if WHOLE else ""
W_KM, H_KM, CELL_KM = (89.6, 99.2, 0.1) if WHOLE else (44.0, 36.0, 0.1)          # frame and grid cell (100 m)
NX, NY = round(W_KM / CELL_KM), round(H_KM / CELL_KM)

FRAMES = {
    "hr": dict(name="Hampton Roads", lon0=-76.22, lat0=36.90),
    "bcn": dict(name="Barcelona", lon0=2.13, lat0=41.43),
}
if WHOLE:                                       # 19.2 km west and 10.8 km north of the old center, whole squares both ways
    FRAMES = {"hr": dict(name="Hampton Roads", klat=36.90, lon0=-76.22 - 19.2 / (111.32 * math.cos(math.radians(36.90))), lat0=36.90 + 10.8 / 110.57)}


def kx(f):
    return 111.32 * math.cos(math.radians(f.get("klat", f["lat0"])))


KY = 110.57


def to_km(f, lon, lat):
    """lon/lat (scalars or numpy arrays) to km east and north of the frame's centre."""
    return (lon - f["lon0"]) * kx(f), (lat - f["lat0"]) * KY


def to_lonlat(f, x, y):
    return f["lon0"] + x / kx(f), f["lat0"] + y / KY


def bbox(f, pad_km=0.0):
    """(south, west, north, east) in degrees."""
    w, s = to_lonlat(f, -W_KM / 2 - pad_km, -H_KM / 2 - pad_km)
    e, n = to_lonlat(f, W_KM / 2 + pad_km, H_KM / 2 + pad_km)
    return s, w, n, e


def cell_of(x, y):
    """km to grid column and row (row 0 at the top)."""
    return ((x + W_KM / 2) / CELL_KM).astype(int), ((H_KM / 2 - y) / CELL_KM).astype(int)
