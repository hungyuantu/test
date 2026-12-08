"""Runs sysui.js in the Firefox release at FIREFOX (not Playwright's patched build) and reports,
per family, the largest Canvas-vs-DOM gap and every size where the gap tops 0.05 px."""

import json
import os
import sys

from selenium import webdriver

options = webdriver.FirefoxOptions()
options.binary_location = os.environ["FIREFOX"]
options.add_argument("-headless")
driver = webdriver.Firefox(options=options)
driver.get("about:blank")
source = open("sysui.js").read()
result = driver.execute_script(source + "\nreturn window.sysui()")
driver.quit()

print(result["agent"])
os.makedirs("out", exist_ok=True)
json.dump(result, open("out/sysui-release.json", "w"), indent=1)
families = dict.fromkeys(row["family"] for row in result["rows"])
for family in families:
    rows = [row for row in result["rows"] if row["family"] == family]
    worst = max(rows, key=lambda row: abs(row["diff"]))
    bad = sorted({row["px"] for row in rows if abs(row["diff"]) > 0.05})
    print(f"{family:20} max |diff| {abs(worst['diff']):8.3f} px at {worst['px']}px, "
          f"{len(bad)} sizes over 0.05 px {bad if bad else ''}")
sys.stdout.flush()
