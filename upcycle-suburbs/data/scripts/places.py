"""Six neighborhoods, one method: where each one is, and the frame its map is drawn in.

Jason, 2027-01-01: "Could we build for Charlestowne, Hodges Manor, East Beach, Downtown NFK, and Smithfield? Those could be case study options for the reader to
choose - identical methodology, different results." And the next morning: "And one more: https://street-smarts.jason-edelman.org/ghent/ let's bring in Ghent."

A place here is everyone who lives within a fifteen-minute walk of its middle: the circle the rest of the study uses, 928 meters (1.34 m/s, and 30% for going around
corners). The middle is OpenStreetMap's own point for the neighborhood or town. Downtown Norfolk has no such point, so it's the light rail stop at MacArthur Square;
Ghent's is the middle of the Ghent Neighborhood League's ground. None of them is a legal boundary, and the lines people would draw themselves are different.
"""
import math

PLACES = {
    "charlestowne": (36.7811111, -76.1841667), "hodges-manor": (36.817893, -76.3823026), "east-beach": (36.9275966, -76.18538),
    "ghent": (36.86225, -76.29848), "downtown": (36.847214, -76.290218), "smithfield": (36.9823313, -76.6310242),
}
COUNTY = {"charlestowne": "51810", "hodges-manor": "51740", "east-beach": "51710", "ghent": "51710", "downtown": "51710", "smithfield": "51093"}
K, KX = 111195.0, 111195.0 * math.cos(math.radians(36.85))              # meters a degree north and east
WALK_M = 928.0                                                          # fifteen minutes on foot
BOX_M = 3200.0                                                          # how far around each middle the streets are followed


def local(slug, lon, lat):
    """Longitude and latitude to meters east and north of a place's middle."""
    la0, lo0 = PLACES[slug]; return (lon - lo0) * KX, (lat - la0) * K


def lonlat(slug, x, y):
    la0, lo0 = PLACES[slug]; return lo0 + x / KX, la0 + y / K
