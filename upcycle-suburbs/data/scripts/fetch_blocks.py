"""Census block outlines (2020 census, TIGERweb), Norfolk only. analyze_city.py draws each commercial node's ground
from the blocks that hold its shop jobs, so a mall's superblock counts whole rather than as a circle round its centre.

    python3 data/scripts/fetch_blocks.py      (writes data/raw/census_blocks_2020.geojson)
"""
import json
import os

from fetch_norfolk import RAW, TIGER, arcgis


def main():
    fc = arcgis(TIGER, "GEOID,AREALAND,AREAWATER", True, where="STATE='51' AND COUNTY='710'", page=500)
    with open(os.path.join(RAW, "census_blocks_2020.geojson"), "w") as f:
        json.dump(fc, f)
    print(f"census block outlines: {len(fc['features'])}")


if __name__ == "__main__":
    main()
