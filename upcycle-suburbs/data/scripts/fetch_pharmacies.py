"""Every pharmacy counter in the US, from the federal provider registry (NPPES), for density_pharmacies.py.

Jason (12-12), on why pharmacy counts may mislead: "a lot of poverty businesses and convenience stores have a pharmacy
arm - think Walmart/Walgreens and rite aid - which makes it difficult for independent pharmacies to survive. In
Barcelona there were boutique pharmacies every 300m or so on a 60sqm footprint".

County Business Patterns counts a pharmacy only when pharmacy is its main business (NAICS 446110): a counter inside a
Walmart or a supermarket is counted as the store. The registry gives every pharmacy that bills for prescriptions its
own number (NPI), wherever it sits, so it counts counters too. This keeps the organisations (Entity Type 2) with
Community/Retail Pharmacy (taxonomy 3336C0003X) among their codes and an active number (no deactivation, or reactivated
after it), with the practice location's ZIP, state, legal and other (doing-business-as) name, and the dates it was issued and
last updated. A closed pharmacy often keeps an active number, so density_pharmacies.py does not use this list to count:
it counts Medicare's network lists (below) and reads names from the registry mode.

Input: data/raw/density/nppes/NPPES_Data_Dissemination_<Month>_<Year>_V2.zip from
https://download.cms.gov/nppes/NPI_Files.html (about 1.1 GB; gitignored). The 11.8 GB table inside is read as a stream.

    python3 -I data/scripts/fetch_pharmacies.py data/raw/density/nppes/NPPES_Data_Dissemination_November_2026_V2.zip
      -> data/raw/density/nppes/pharmacies.csv

Which of those are open? A pharmacy has to be in Medicare drug plans' networks to fill most older people's
prescriptions, and CMS publishes every plan's network each month ("Monthly Prescription Drug Plan Formulary and
Pharmacy Network Information", data.cms.gov). The network mode reads one month's network files (2.6 GB in June 2022, 2.3 GB in
November 2026) straight from CMS with range requests, without saving them, and keeps each pharmacy number once with its ZIP
and how many plans list it:

    python3 -I data/scripts/fetch_pharmacies.py network <url of the month's zip> data/raw/density/nppes/network_2022-06.csv

and the registry's record (name, codes, status) for every number on the network lists, which density_pharmacies.py uses:

    python3 -I data/scripts/fetch_pharmacies.py registry data/raw/density/nppes/NPPES_Data_Dissemination_November_2026_V2.zip \
      data/raw/density/nppes/registry_network.csv data/raw/density/nppes/network_2022-06.csv data/raw/density/nppes/network_2026-11.csv
"""
import csv, io, os, sys, zipfile, zlib, struct, urllib.request

RETAIL = "3336C0003X"


def main(path):
    z = zipfile.ZipFile(path)
    name = next(n for n in z.namelist() if n.startswith("npidata_pfile") and not n.endswith("fileheader.csv"))
    out = os.path.join(os.path.dirname(path), "pharmacies.csv")
    n_seen = n_kept = n_deact = 0
    with z.open(name) as raw, open(out, "w", newline="") as fo:
        text = io.TextIOWrapper(raw, encoding="utf-8", errors="replace", newline="")
        head = next(csv.reader([text.readline()]))
        ix = {c: i for i, c in enumerate(head)}
        tax = [ix[f"Healthcare Provider Taxonomy Code_{k}"] for k in range(1, 16)]
        prim = [ix[f"Healthcare Provider Primary Taxonomy Switch_{k}"] for k in range(1, 16)]
        w = csv.writer(fo)
        w.writerow(["npi", "legal_name", "other_name", "city", "state", "zip5", "enumerated", "last_update", "retail_is_primary",
                    "subpart", "parent"])
        for line in text:
            if RETAIL not in line:                      # cheap filter before parsing
                continue
            n_seen += 1
            r = next(csv.reader([line]))
            if len(r) < len(head) or r[ix["Entity Type Code"]] != "2":
                continue
            codes = [r[i] for i in tax]
            if RETAIL not in codes:
                continue
            de, re_ = r[ix["NPI Deactivation Date"]], r[ix["NPI Reactivation Date"]]
            if de and not re_:
                n_deact += 1
                continue
            primary = any(r[t] == RETAIL and r[p] == "Y" for t, p in zip(tax, prim))
            w.writerow([r[ix["NPI"]], r[ix["Provider Organization Name (Legal Business Name)"]],
                        r[ix["Provider Other Organization Name"]],
                        r[ix["Provider Business Practice Location Address City Name"]],
                        r[ix["Provider Business Practice Location Address State Name"]],
                        r[ix["Provider Business Practice Location Address Postal Code"]][:5],
                        r[ix["Provider Enumeration Date"]], r[ix["Last Update Date"]], int(primary),
                        r[ix["Is Organization Subpart"]], r[ix["Parent Organization LBN"]]])
            n_kept += 1
    print(f"lines with the code {n_seen:,}; active retail pharmacy organisations kept {n_kept:,}; deactivated {n_deact:,} -> {out}")


class Remote(io.RawIOBase):
    """A read-only, seekable view of bytes [base, base + size) of a URL, read in 64 MB ranges."""
    BLOCK = 64 << 20

    def __init__(self, url, base=0, size=None):
        self.url, self.base, self.pos, self.cache = url, base, 0, (None, b"")
        if size is None:
            r = urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers={"User-Agent": "research-fetch/0.1"}),
                                       timeout=120)
            size = int(r.headers["Content-Length"]) - base
        self.size = size

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos

    def _get(self, start, n):
        end = min(start + n, self.size) - 1
        for attempt in range(5):
            try:
                req = urllib.request.Request(self.url, headers={"User-Agent": "research-fetch/0.1",
                                                                "Range": f"bytes={self.base + start}-{self.base + end}"})
                return urllib.request.urlopen(req, timeout=600).read()
            except OSError:
                if attempt == 4:
                    raise

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        if n <= 0 or self.pos >= self.size:
            return b""
        start, data = self.cache
        if start is None or not (start <= self.pos and self.pos + min(n, self.size - self.pos) <= start + len(data)):
            if n >= self.BLOCK:
                b = self._get(self.pos, n); self.pos += len(b); return b
            self.cache = (self.pos, self._get(self.pos, self.BLOCK)); start, data = self.cache
        i = self.pos - start; b = data[i:i + n]; self.pos += len(b); return b

    def readinto(self, buf):
        d = self.read(len(buf)); buf[:len(d)] = d; return len(d)


class Inflate(io.RawIOBase):
    """Raw deflate data read from a stream, inflated on the fly (stops at the end of the deflate stream)."""
    def __init__(self, src):
        self.src, self.d, self.buf, self.at, self.done = src, zlib.decompressobj(-15), b"", 0, False

    def readable(self): return True

    def readinto(self, b):
        while self.at >= len(self.buf) and not self.done:
            chunk = self.src.read(1 << 20)
            self.buf, self.at = (self.d.decompress(chunk) if chunk else self.d.flush()), 0
            if not chunk or self.d.eof:
                self.done = True
        n = min(len(b), len(self.buf) - self.at)
        b[:n] = self.buf[self.at:self.at + n]; self.at += n
        return n


def network(url, out):
    outer = zipfile.ZipFile(Remote(url))
    parts = [i for i in outer.infolist() if i.filename.startswith("pharmacy networks file")]
    seen = {}
    def tally(raw, label):
        text = io.TextIOWrapper(raw, encoding="latin-1", newline="")
        cols = text.readline().rstrip("\r\n").split("|")
        ix = {c.strip().upper(): i for i, c in enumerate(cols)}
        ni, zi = ix["PHARMACY_NUMBER"], ix["PHARMACY_ZIPCODE"]
        rows = 0
        for line in text:
            v = line.rstrip("\r\n").split("|")
            if len(v) <= max(ni, zi):
                continue
            k = (v[ni].strip(), v[zi].strip()[:5])
            seen[k] = seen.get(k, 0) + 1
            rows += 1
        print(f"{label}: {rows:,} rows; {len(seen):,} pharmacy-ZIP pairs so far", flush=True)

    for info in parts:
        if info.compress_type == zipfile.ZIP_STORED:      # 2022: each part is a zip stored as is, so read its directory
            head = Remote(url, info.header_offset, 30)._get(0, 30)
            n_name, n_extra = struct.unpack("<HH", head[26:30])
            inner = zipfile.ZipFile(Remote(url, info.header_offset + 30 + n_name + n_extra, info.compress_size))
            for m in inner.infolist():
                with inner.open(m) as raw:
                    tally(raw, f"{info.filename} / {m.filename}")
        else:                                            # 2026: each part is compressed again, so read it as a stream
            with outer.open(info) as z:
                head = z.read(30)
                if head[:4] != b"PK\x03\x04":
                    raise SystemExit(f"{info.filename}: not a zip inside")
                method, = struct.unpack("<H", head[8:10]); n_name, n_extra = struct.unpack("<HH", head[26:30])
                z.read(n_name + n_extra)
                if method != 8:
                    raise SystemExit(f"{info.filename}: inner method {method}")
                tally(io.BufferedReader(Inflate(z), 1 << 20), info.filename)
    with open(out, "w", newline="") as fo:
        w = csv.writer(fo); w.writerow(["npi", "zip5", "plans"])
        for (npi, z), c in sorted(seen.items()):
            w.writerow([npi, z, c])
    print(f"{len(seen):,} pharmacy-ZIP pairs, {len({k[0] for k in seen}):,} pharmacy numbers -> {out}")


def registry(path, out, nets):
    """The registry's record for every pharmacy number in the network lists, whatever its codes or status: name, place,
    every taxonomy code with the primary one first, and the deactivation date (a deactivated number keeps no name)."""
    want = set()
    for n in nets:
        with open(n) as f:
            for r in csv.DictReader(f):
                want.add(r["npi"][-10:])
    z = zipfile.ZipFile(path)
    name = next(n for n in z.namelist() if n.startswith("npidata_pfile") and not n.endswith("fileheader.csv"))
    found = 0
    with z.open(name) as raw, open(out, "w", newline="") as fo:
        text = io.TextIOWrapper(raw, encoding="utf-8", errors="replace", newline="")
        head = next(csv.reader([text.readline()]))
        ix = {c: i for i, c in enumerate(head)}
        tax = [ix[f"Healthcare Provider Taxonomy Code_{k}"] for k in range(1, 16)]
        prim = [ix[f"Healthcare Provider Primary Taxonomy Switch_{k}"] for k in range(1, 16)]
        w = csv.writer(fo)
        w.writerow(["npi", "entity", "legal_name", "other_name", "state", "zip5", "primary_taxonomy", "taxonomies",
                    "enumerated", "last_update", "deactivated", "reactivated"])
        for line in text:
            if line[1:11] not in want:
                continue
            r = next(csv.reader([line]))
            if len(r) < len(head):
                continue
            codes = [r[i] for i in tax if r[i]]
            pt = next((r[t] for t, p_ in zip(tax, prim) if r[p_] == "Y"), codes[0] if codes else "")
            w.writerow([r[ix["NPI"]], r[ix["Entity Type Code"]], r[ix["Provider Organization Name (Legal Business Name)"]],
                        r[ix["Provider Other Organization Name"]],
                        r[ix["Provider Business Practice Location Address State Name"]],
                        r[ix["Provider Business Practice Location Address Postal Code"]][:5], pt, ";".join(codes),
                        r[ix["Provider Enumeration Date"]], r[ix["Last Update Date"]], r[ix["NPI Deactivation Date"]],
                        r[ix["NPI Reactivation Date"]]])
            found += 1
    print(f"{len(want):,} pharmacy numbers in the network lists; {found:,} found in the registry -> {out}")


if __name__ == "__main__":
    if sys.argv[1] == "network":
        network(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "registry":
        registry(sys.argv[2], sys.argv[3], sys.argv[4:])
    else:
        main(sys.argv[1])
