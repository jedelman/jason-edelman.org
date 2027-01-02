"""Where the trees are around the six neighborhoods, and how tall: the one-meter canopy height map by Meta and the World Resources Institute
(Tolan et al., Remote Sensing of Environment, 2024, https://doi.org/10.1016/j.rse.2023.113888; CC BY 4.0), made from overhead pictures taken mostly in 2018 to 2020.

    python3 scripts/places_canopy.py      # from data/, needs rasterio; half a minute; writes raw/places/canopy_PLACE.npz (meters of height, a row a meter, north at the top)
"""
import math, os, sys, time
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
sys.path.insert(0, "scripts")
from places import PLACES, K, KX, lonlat
R = 1300
ROOT = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/"


def quadkey(lat, lon, z=9):
    n = 2 ** z; x = int((lon + 180) / 360 * n); y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n); return "".join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(z - 1, -1, -1))


if __name__ == "__main__":
    t0 = time.time(); os.makedirs("raw/places", exist_ok=True); os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_USERAGENT="research-fetch/0.1")
    for s in PLACES:
        out = np.zeros((2 * R, 2 * R), np.uint8); w, n = lonlat(s, -R, R); e, so = lonlat(s, R, -R); tr = rasterio.Affine((e - w) / (2 * R), 0, w, 0, (so - n) / (2 * R), n)
        for q in {quadkey(a, b) for a in (n, so) for b in (w, e)}:
            with rasterio.open("/vsicurl/" + ROOT + q + ".tif") as r, WarpedVRT(r, crs="EPSG:4326", transform=tr, width=2 * R, height=2 * R, resampling=Resampling.nearest) as v: a = v.read(1).astype(float); a = np.where(np.isfinite(a) & (a > 0) & (a < 80), a, 0); out = np.maximum(out, a.astype(np.uint8))
        np.savez_compressed(f"raw/places/canopy_{s}.npz", h=out); print(s, f"{(out >= 3).mean() * 100:.0f}% of the square under trees 3 m or taller", round(time.time() - t0), "s", flush=True)
