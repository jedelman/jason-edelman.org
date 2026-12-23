"""Where the inputs are. Everything these scripts make goes in the folder they're run from."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))                              # this repo
GHENT = os.path.join(SITE, "ghent-streets", "explorer", "data", "ghent.json")            # the parcel explorer's district
SURVEY = os.path.join(os.environ.get("STREET_SMARTS", os.path.join(SITE, "..", "street-smarts")), "data", "ghent", "survey.json")
READINGS = os.environ.get("GHENT_READINGS", "readings")                                  # the photo readings, not in this repo (see README.md)
NAIP = os.path.join(SITE, "upcycle-suburbs", "data", "scripts")                          # fetch_naip.py
