"""Runs blink.js in release Chrome (see drive.py) at device pixel ratio 2, once per measuring order
in a fresh browser, and reports for each family which sizes miss the DOM by more than 1%, and how many of
those match the DOM drawn with opsz at the size over the ratio. Needs out/newsreader.ttf."""

import json
import os

from drive import launch

ORDERS = (["offscreen", "dom"], ["dom", "offscreen"], ["canvas", "dom"], ["dom", "canvas"],
          ["dom", "canvas", "offscreen"])

for steps in ORDERS:
    driver, base, browser = launch(2)
    driver.get(f"{base}/blank.html")
    result = driver.execute_async_script(
        open("blink.js").read() + f"\nwindow.blink({json.dumps(steps)}).then(arguments[0])")
    print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
    driver.quit()

    os.makedirs("out", exist_ok=True)
    json.dump(result, open(f"out/blink-{'-'.join(steps)}.json", "w"), indent=1)
    print(f"order {' then '.join(steps)}, devicePixelRatio {result['ratio']}")
    for family in dict.fromkeys(row["family"] for row in result["rows"]):
        rows = [row for row in result["rows"] if row["family"] == family]
        for kind in ("offscreen", "canvas"):
            if kind not in rows[0]:
                continue
            bad = [row for row in rows if abs(row[kind] - row["dom"]) > row["dom"] / 100]
            optic = sum(abs(row[kind] - row["optic"]) < 0.5 for row in bad)
            sizes = ",".join(f"{row['px']}" for row in bad)
            print(f"  {family:11} {kind:9} {len(bad):2} off, {optic:2} at opsz/ratio  {sizes}")
