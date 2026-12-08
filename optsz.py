"""Runs optsz.js in a release browser (see drive.py). Needs out/newsreader.ttf."""

import json

from fontTools.ttLib import TTFont

from drive import launch

axes = {axis.axisTag: axis.defaultValue for axis in TTFont("out/newsreader.ttf")["fvar"].axes}
driver, base, browser = launch()
driver.get(f"{base}/blank.html")
source = open("optsz.js").read()
result = driver.execute_async_script(
    source + f"\nwindow.optsz({axes['opsz']}).then(arguments[0])")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
driver.quit()

json.dump(result, open(f"out/optsz-{browser}.json", "w"), indent=1)
print(f"Newsreader, default opsz {axes['opsz']}: Canvas - DOM gap, and which opsz each side drew")
print("size  gap px    DOM opsz     Canvas opsz")
for row in result["rows"]:
    print(f"{row['size']:4}  {row['gap']:8.3f}  {row['dom']:12} {row['canvas']}")
