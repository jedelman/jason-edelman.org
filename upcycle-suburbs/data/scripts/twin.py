"""Shared frames for the side-by-side map of Hampton Roads and Barcelona: the same size on the ground, in kilometres.

Jason (12-07): "It would be amazing to see a side by side dot map with people AND transit, with the ground color being
classed into industrial, retail/commercial, residential, and mixed. Car free means no household needing one."

Each frame is 44 km across and 36 km tall, centred so it holds the harbour and its cities: Hampton Roads from Newport
News and Hampton to Norfolk, Portsmouth and the Virginia Beach oceanfront; Barcelona from Castelldefels to Badalona and
inland to Sabadell and Terrassa. Positions are kilometres east and north of the frame's centre (a local equirectangular
projection; over 44 km its error is under 0.1%).
"""
import math

W_KM, H_KM, CELL_KM = 44.0, 36.0, 0.1          # frame and grid cell (100 m)
NX, NY = int(W_KM / CELL_KM), int(H_KM / CELL_KM)

FRAMES = {
    "hr": dict(name="Hampton Roads", lon0=-76.22, lat0=36.90),
    "bcn": dict(name="Barcelona", lon0=2.13, lat0=41.43),
}


def kx(f):
    return 111.32 * math.cos(math.radians(f["lat0"]))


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
