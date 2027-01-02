"""Put the GHSL rasters for both frames onto the shared 100 m grid (twin.py), and cache them.

People (GHS-POP, counts on a 3 arc-second grid, finer than 100 m) are summed into the grid cell their pixel's centre
falls in, so no one is lost or counted twice. Built surface, non-residential built surface and land (100 m Mollweide
grids, the same cell size as ours) are read at each grid cell's centre.

Writes data/raw/twin/grid_<frame>.npz (gitignored) with arrays NY x NX:
  pop     people in the cell, 2020
  built   built-up surface, m2 (of the cell's 10,000), 2020
  nres    non-residential built-up surface, m2, 2020
  land    land share of the cell, 0..1 (2018)

The windows read whole pixels since January 1, 2027. Before that, a window that began partway through a pixel put the whole frame
up to one pixel (90 to 100 m) off. The grids made on December 7 have that, and every study of the old frame was made with them.

    python3 data/scripts/twin_grid.py
"""
import glob
import os

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import from_bounds

import twin

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw/twin")
TILE = {"hr": "R5_C12", "bcn": "R5_C19"}


def tif(pattern):
    (p,) = glob.glob(os.path.join(RAW, "ghsl", "x", pattern, "*.tif"))
    return p


def centres(f):
    xs = -twin.W_KM / 2 + twin.CELL_KM * (np.arange(twin.NX) + 0.5)
    ys = twin.H_KM / 2 - twin.CELL_KM * (np.arange(twin.NY) + 0.5)
    X, Y = np.meshgrid(xs, ys)
    return twin.to_lonlat(f, X, Y)


def sample(path, lon, lat):
    """Nearest-pixel read of a Mollweide raster at lon/lat."""
    T = Transformer.from_crs("EPSG:4326", "ESRI:54009", always_xy=True)
    mx, my = T.transform(lon, lat)
    with rasterio.open(path) as r:
        win = from_bounds(mx.min() - 300, my.min() - 300, mx.max() + 300, my.max() + 300, r.transform).round_offsets().round_lengths()
        a = r.read(1, window=win).astype(float)
        tr = r.window_transform(win)
        nod = r.nodata
    col = ((mx - tr.c) / tr.a).astype(int)
    row = ((my - tr.f) / tr.e).astype(int)
    v = a[row, col]
    if nod is not None:
        v[v == nod] = 0
    return v


def people(path, f):
    s, w, n, e = twin.bbox(f, pad_km=0.2)
    with rasterio.open(path) as r:
        win = from_bounds(w, s, e, n, r.transform).round_offsets().round_lengths()
        a = r.read(1, window=win)
        tr = r.window_transform(win)
    rows, cols = np.nonzero(a > 0)
    lon = tr.c + (cols + 0.5) * tr.a
    lat = tr.f + (rows + 0.5) * tr.e
    x, y = twin.to_km(f, lon, lat)
    cx, cy = twin.cell_of(x, y)
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    out = np.zeros((twin.NY, twin.NX))
    np.add.at(out, (cy[ok], cx[ok]), a[rows[ok], cols[ok]])
    return out


def main():
    for key, f in twin.FRAMES.items():
        lon, lat = centres(f)
        t = TILE[key]
        g = dict(
            pop=people(tif(f"pop_{key}"), f),
            built=sample(tif(f"GHS_BUILT_S_E2020_*_{t}"), lon, lat),
            nres=sample(tif(f"GHS_BUILT_S_NRES_E2020_*_{t}"), lon, lat),
            land=sample(tif(f"land_{key}"), lon, lat),
        )
        lmax = g["land"].max()
        g["land"] = g["land"] / (10000 if lmax > 100 else 100 if lmax > 1 else 1)
        np.savez_compressed(os.path.join(RAW, f"grid_{key}{twin.TAG}.npz"), **g)
        print(f["name"], f"people {g['pop'].sum():,.0f}", f"built {g['built'].sum() / 1e6:.1f} km2",
              f"nres {g['nres'].sum() / 1e6:.1f} km2", f"land {g['land'].sum() / 100:.0f} km2 (raw max {lmax:.0f})")


if __name__ == "__main__":
    main()
