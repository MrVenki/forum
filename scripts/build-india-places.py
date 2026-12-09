#!/usr/bin/env python3
"""
Builds src/lib/places/india-places.json: every Indian city, town and village with
500+ people, used by the searchable city picker on the "Start a discussion" form.

Source: GeoNames (https://www.geonames.org/, licence CC BY 4.0), as packaged in the
`geonamescache` Python package, file data/cities500.json (GeoNames snapshot of Feb 2020).
To rebuild:

    pip download geonamescache --no-deps -d /tmp/gnc && unzip -o /tmp/gnc/*.whl -d /tmp/gnc/x
    python3 -I scripts/build-india-places.py /tmp/gnc/x/geonamescache/data/cities500.json

Each output row is [geonameId, name, state, population, hubSlug]. hubSlug is set when the
place lies inside one of our main cities (a suburb such as Kukatpally in Hyderabad): posts
for it are filed under that city instead of getting a page of their own.
"""
import json
import math
import re
import sys
import unicodedata

# GeoNames first-level admin codes for India (admin1CodesASCII.txt, "IN.xx").
STATES = {
    '01': 'Andaman and Nicobar Islands', '02': 'Andhra Pradesh', '03': 'Assam', '05': 'Chandigarh',
    '07': 'Delhi', '09': 'Gujarat', '10': 'Haryana', '11': 'Himachal Pradesh', '12': 'Jammu and Kashmir',
    '13': 'Kerala', '14': 'Lakshadweep', '16': 'Maharashtra', '17': 'Manipur', '18': 'Meghalaya',
    '19': 'Karnataka', '20': 'Nagaland', '21': 'Odisha', '22': 'Puducherry', '23': 'Punjab',
    '24': 'Rajasthan', '25': 'Tamil Nadu', '26': 'Tripura', '28': 'West Bengal', '29': 'Sikkim',
    '30': 'Arunachal Pradesh', '31': 'Mizoram', '33': 'Goa', '34': 'Bihar', '35': 'Madhya Pradesh',
    '36': 'Uttar Pradesh', '37': 'Chhattisgarh', '38': 'Jharkhand', '39': 'Uttarakhand',
    '40': 'Telangana', '41': 'Ladakh', '52': 'Dadra and Nagar Haveli and Daman and Diu',
}

# Our main cities (src/lib/constants/cities.ts) with the GeoNames name they go by, and how far
# (km from the centre) a place still counts as part of that city. Places in another state are
# never folded in, so Noida and Gurugram stay separate from Delhi, and neither are cities of
# 5 lakh+ people (Thane, Navi Mumbai, Howrah), which buyers search for by their own name.
# Everything in the Delhi NCT is filed under Delhi.
HUBS = {
    'mumbai': ('Mumbai', 20), 'delhi': ('Delhi', 30), 'bengaluru': ('Bengaluru', 18),
    'hyderabad': ('Hyderabad', 18), 'chennai': ('Chennai', 16), 'kolkata': ('Kolkata', 14),
    'ahmedabad': ('Ahmedabad', 12), 'pune': ('Pune', 12), 'surat': ('Surat', 10),
    'jaipur': ('Jaipur', 10), 'lucknow': ('Lucknow', 10), 'kanpur': ('Kanpur', 8),
    'nagpur': ('Nagpur', 8), 'indore': ('Indore', 8), 'bhopal': ('Bhopal', 8),
    'visakhapatnam': ('Visakhapatnam', 10), 'patna': ('Patna', 8), 'vadodara': ('Vadodara', 8),
    'ghaziabad': ('Ghaziabad', 6), 'ludhiana': ('Ludhiana', 8), 'agra': ('Agra', 7),
    'nashik': ('Nashik', 7), 'vijayawada': ('Vijayawada', 7), 'nellore': ('Nellore', 5),
    'tirupati': ('Tirupati', 5), 'guntur': ('Guntur', 5), 'kakinada': ('Kakinada', 5),
    'rajahmundry': ('Rajamahendravaram', 5), 'warangal': ('Warangal', 6), 'karimnagar': ('Karimnagar', 5),
}


def plain(name: str) -> str:
    """'Karol Bāgh' -> 'Karol Bagh'."""
    return ''.join(ch for ch in unicodedata.normalize('NFKD', name) if not unicodedata.combining(ch)).strip()


def slug(text: str) -> str:
    return re.sub(r'[\s_-]+', '-', re.sub(r'[^\w\s-]', '', plain(text).lower())).strip('-')


def km(a, b) -> float:
    dy = (a['latitude'] - b['latitude']) * 111.2
    dx = (a['longitude'] - b['longitude']) * 111.2 * math.cos(math.radians(a['latitude']))
    return math.hypot(dx, dy)


def main(path: str) -> None:
    rows = [c for c in json.load(open(path, encoding='utf-8')).values() if c['countrycode'] == 'IN']
    unknown = {c['admin1code'] for c in rows} - set(STATES)
    if unknown:
        sys.exit(f'Unknown admin1 codes: {unknown}')

    hubs = {}
    for hub_slug, (gn_name, radius) in HUBS.items():
        found = sorted((c for c in rows if plain(c['name']) == gn_name), key=lambda c: -c['population'])
        if not found:
            sys.exit(f'Hub not found in GeoNames: {gn_name}')
        hubs[hub_slug] = (found[0], radius)

    hub_ids = {h['geonameid'] for h, _ in hubs.values()}
    best = {}
    for c in rows:
        if c['geonameid'] in hub_ids:
            continue  # the main cities themselves come from our database
        name = plain(c['name'])
        if name.endswith(' NMA'):
            continue  # GeoNames "notified municipal area" duplicates of a town
        state = STATES[c['admin1code']]
        hub = 'delhi' if state == 'Delhi' else None
        for hub_slug, (h, radius) in hubs.items():
            if hub or c['population'] >= 500000:
                break
            if h['admin1code'] == c['admin1code'] and km(h, c) <= radius:
                hub = hub_slug
                break
        # Same name in the same state (GeoNames sometimes lists a town and its municipality): keep the bigger one
        key = (slug(name), state)
        if key in best and best[key][3] >= c['population']:
            continue
        best[key] = [c['geonameid'], name, state, c['population'], hub]

    out = sorted(best.values(), key=lambda r: (-r[3], r[1]))
    dest = 'src/lib/places/india-places.json'
    with open(dest, 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in out) + '\n]\n')
    print(f'{len(out)} places written to {dest}; {sum(1 for r in out if r[4])} folded into a main city')


if __name__ == '__main__':
    main(sys.argv[1])
