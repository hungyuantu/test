"""Runs scale.js in release Firefox (see drive.py) at device pixel ratios 1, 2 and 3, and reports,
for each family, how far Canvas lands from the DOM at the CSS size, from the DOM with opsz set to
the size over the ratio, and from the DOM drawn whole at the size over the ratio and scaled back
up. Needs out/newsreader.ttf."""

import json
import os

from drive import launch

for ratio in (1, 2, 3):
    driver, base, browser = launch(ratio)
    driver.get(f"{base}/blank.html")
    result = driver.execute_async_script(
        open("scale.js").read() + "\nwindow.scale().then(arguments[0])")
    print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
    driver.quit()

    os.makedirs("out", exist_ok=True)
    json.dump(result, open(f"out/scale-{browser}-{ratio}.json", "w"), indent=1)
    print(f"devicePixelRatio {result['ratio']} (asked for {ratio})")
    for family in dict.fromkeys(row["family"] for row in result["rows"]):
        rows = [row for row in result["rows"] if row["family"] == family]
        gaps = []
        for kind in ("dom", "optic", "whole"):
            worst = max(abs(row["canvas"] - row[kind]) for row in rows)
            close = sum(abs(row["canvas"] - row[kind]) < 0.5 for row in rows)
            gaps.append(f"{kind} max {worst:7.3f} px, {close:2}/{len(rows)} within 0.5 px")
        print(f"  {family:16} " + " | ".join(gaps))
    for row in result["rows"]:
        if row["px"] in (16, 24, 38):
            print(f"    {row['family']:16} {row['px']:2}px canvas {row['canvas']:8.3f} "
                  f"dom {row['dom']:8.3f} optic {row['optic']:8.3f} whole {row['whole']:8.3f}")
