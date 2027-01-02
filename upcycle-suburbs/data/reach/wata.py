"""Williamsburg Area Transit Authority's timetable, on the same three days as Hampton Roads Transit's, so the two can be timed together.

Its public feed (the state's GTFS clearinghouse lists it) only holds the current month. This takes the weekday, Saturday and Sunday that run while William & Mary is in
session, January 27, 30 and 31, 2027, and files them under the study's dates, December 9, 12 and 13, 2026, when class was in session too. Nothing else is changed.

Suffolk's own city buses need nothing like this: the city's feed already covers December. Unzip it as it is into raw/gtfs/suffolk/
(https://www.suffolkva.us/DocumentCenter/View/5568/Suffolk-Transit-GTFS, listed by the state's GTFS clearinghouse; downloaded January 1, 2027).

    python3 reach/wata.py GTFS_WATA.zip      # from data/; writes raw/gtfs/wata/    (https://gtfs.wata.cadavl.com/WATA/GTFS/GTFS_WATA.zip)
"""
import csv, io, os, sys, zipfile
DAYS = {"20270127": "20261209", "20270130": "20261212", "20270131": "20261213"}

if __name__ == "__main__":
    z = zipfile.ZipFile(sys.argv[1]); d = "raw/gtfs/wata"; os.makedirs(d, exist_ok=True)
    for n in ("agency.txt", "stops.txt", "routes.txt", "trips.txt", "stop_times.txt", "calendar.txt"): open(f"{d}/{n}", "w").write(z.read(n).decode("utf-8-sig"))
    rows = [r for r in csv.DictReader(io.StringIO(z.read("calendar_dates.txt").decode("utf-8-sig"))) if r["date"] in DAYS]; w = csv.DictWriter(open(f"{d}/calendar_dates.txt", "w", newline=""), ["service_id", "date", "exception_type"]); w.writeheader(); w.writerows({**r, "date": DAYS[r["date"]]} for r in rows); print(rows)
