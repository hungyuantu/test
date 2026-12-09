"""Runs offsc.js in release Firefox (see drive.py) at device pixel ratios 1 and 2, and reports, for
each family, how far OffscreenCanvas lands from the DOM as is, with optical sizing off, with opsz
at twice the size, and laid out at the size over the ratio and scaled back up. Needs
out/newsreader.ttf."""

import json
import os

from drive import launch

KINDS = ("dom", "none", "twice", "scaled")

for ratio in (1, 2):
    driver, base, browser = launch(ratio)
    driver.get(f"{base}/blank.html")
    result = driver.execute_async_script(
        open("offsc.js").read() + "\nwindow.offsc().then(arguments[0])")
    print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
    driver.quit()

    os.makedirs("out", exist_ok=True)
    json.dump(result, open(f"out/offsc-{browser}-{ratio}.json", "w"), indent=1)
    print(f"devicePixelRatio {result['ratio']} (asked for {ratio})")
    for family in dict.fromkeys(row["family"] for row in result["rows"]):
        rows = [row for row in result["rows"] if row["family"] == family]
        gaps = []
        for kind in KINDS:
            worst = max(abs(row["offscreen"] - row[kind]) for row in rows)
            close = sum(abs(row["offscreen"] - row[kind]) < 0.001 for row in rows)
            gaps.append(f"{kind} max {worst:7.3f}, {close:2}/{len(rows)} exact")
        print(f"  {family:16} " + " | ".join(gaps))
