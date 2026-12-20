#!/usr/bin/env python3
"""One-off: publish this folder's 5 slides as an Instagram carousel.
Reads INSTAGRAM_ACCESS_TOKEN / INSTAGRAM_USER_ID from ~/shared/.env.production.local; never prints the token."""
import json, os, sys, time, urllib.parse, urllib.request

BASE = "https://raw.githubusercontent.com/MrVenki/forum/claude/project-thread-ew2xqe/instagram-samples/2026-12-20-hyderabad-hmda/"
API = "https://graph.facebook.com/v25.0/"

env = {}
with open(os.path.expanduser("~/shared/.env.production.local")) as f:
    for line in f:
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.rstrip("\n").split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
TOKEN, IG = env.get("INSTAGRAM_ACCESS_TOKEN"), env.get("INSTAGRAM_USER_ID")
if not TOKEN or not IG:
    sys.exit("INSTAGRAM_ACCESS_TOKEN / INSTAGRAM_USER_ID missing")

def call(method, path, **params):
    params["access_token"] = TOKEN
    data = urllib.parse.urlencode(params).encode()
    url = API + path
    req = urllib.request.Request(url, data=data if method == "POST" else None, method=method)
    if method == "GET":
        req = urllib.request.Request(url + "?" + data.decode())
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Meta error on {path}: {e.read().decode()}")

caption = urllib.request.urlopen(BASE + "caption.txt", timeout=30).read().decode()
children = []
for i in range(1, 6):
    r = call("POST", f"{IG}/media", image_url=f"{BASE}slide-{i}.jpg", is_carousel_item="true")
    children.append(r["id"]); print(f"slide {i} uploaded")
car = call("POST", f"{IG}/media", media_type="CAROUSEL", children=",".join(children), caption=caption)["id"]
for _ in range(30):
    st = call("GET", car, fields="status_code").get("status_code")
    print("carousel status:", st)
    if st == "FINISHED": break
    if st in ("ERROR", "EXPIRED"): sys.exit("carousel failed: " + st)
    time.sleep(5)
media = call("POST", f"{IG}/media_publish", creation_id=car)["id"]
link = call("GET", media, fields="permalink").get("permalink")
print("PUBLISHED:", link)
