"""Runs Mozilla bug 2020917's repro page as is, then sysui.js, in the Firefox release at FIREFOX
(not Playwright's patched build). For each family and canvas kind, reports the largest gap to the
DOM and every size where the gap tops 0.05 px."""

import json
import os
import pathlib

from selenium import webdriver
from selenium.webdriver.common.by import By

options = webdriver.FirefoxOptions()
options.binary_location = os.environ["FIREFOX"]
options.add_argument("-headless")
driver = webdriver.Firefox(options=options)
driver.get(pathlib.Path("repro.html").resolve().as_uri())
print("repro.html, unmodified:")
print(driver.find_element(By.ID, "out").text)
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
    for kind in ("canvas", "offscreen"):
        worst = max(rows, key=lambda row: abs(row[kind] - row["dom"]))
        gap = abs(worst[kind] - worst["dom"])
        bad = sorted({row["px"] for row in rows if abs(row[kind] - row["dom"]) > 0.05})
        print(f"{family:20} {kind:9} max |diff| {gap:8.3f} px at {worst['px']}px, "
              f"{len(bad)} sizes over 0.05 px {bad if bad else ''}")
