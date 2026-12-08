"""Runs hidpi.js in a release browser (see drive.py) at device pixel ratios 1 and 2, and reports,
for each family and canvas kind, the largest gap to the DOM, the sizes where it tops 0.05 px, and
how many of those sizes match the DOM drawn at the optical size for the size in device pixels.
Needs out/newsreader.ttf."""

import json
import os

from drive import launch

for scale in (1, 2):
    driver, base, browser = launch(scale)
    driver.get(f"{base}/blank.html")
    result = driver.execute_async_script(
        open("hidpi.js").read() + "\nwindow.hidpi().then(arguments[0])")
    print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
    driver.quit()

    os.makedirs("out", exist_ok=True)
    json.dump(result, open(f"out/hidpi-{browser}-{scale}.json", "w"), indent=1)
    print(f"devicePixelRatio {result['ratio']} (asked for {scale})")
    for family in dict.fromkeys(row["family"] for row in result["rows"]):
        rows = [row for row in result["rows"] if row["family"] == family]
        for kind in ("canvas", "offscreen"):
            worst = max(rows, key=lambda row: abs(row[kind] - row["dom"]))
            bad = [row for row in rows if abs(row[kind] - row["dom"]) > 0.05]
            device = sum(abs(row[kind] - row["device"]) < 0.05 for row in bad)
            sizes = ",".join(f"{row['px']}" for row in bad)
            print(f"  {family:20} {kind:9} max |diff| {abs(worst[kind] - worst['dom']):8.3f} px "
                  f"at {worst['px']:2}px, {len(bad):2} sizes over 0.05 px, "
                  f"{device:2} at device opsz  {sizes}")
