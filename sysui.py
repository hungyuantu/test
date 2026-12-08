"""Runs Mozilla bug 2020917's repro page as is, then sysui.js, in a release browser through its
WebDriver: BROWSER is firefox (the build at FIREFOX, not Playwright's), chrome or safari. For each
family and canvas kind, reports the largest gap to the DOM and every size where it tops 0.05 px."""

import json
import os
import pathlib

from selenium import webdriver
from selenium.webdriver.common.by import By

browser = os.environ.get("BROWSER", "firefox")
if browser == "firefox":
    options = webdriver.FirefoxOptions()
    options.binary_location = os.environ["FIREFOX"]
    options.add_argument("-headless")
    driver = webdriver.Firefox(options=options)
elif browser == "chrome":
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    driver = webdriver.Chrome(options=options)
else:
    driver = webdriver.Safari()

driver.get(pathlib.Path("repro.html").resolve().as_uri())
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
print("repro.html, unmodified:")
print(driver.find_element(By.ID, "out").text)
driver.get(pathlib.Path("blank.html").resolve().as_uri())
source = open("sysui.js").read()
result = driver.execute_script(source + "\nreturn window.sysui()")
driver.quit()

print(result["agent"])
os.makedirs("out", exist_ok=True)
json.dump(result, open(f"out/sysui-{browser}.json", "w"), indent=1)
families = dict.fromkeys(row["family"] for row in result["rows"])
for family in families:
    rows = [row for row in result["rows"] if row["family"] == family]
    for kind in ("canvas", "offscreen"):
        worst = max(rows, key=lambda row: abs(row[kind] - row["dom"]))
        gap = abs(worst[kind] - worst["dom"])
        bad = sorted({row["px"] for row in rows if abs(row[kind] - row["dom"]) > 0.05})
        print(f"{family:20} {kind:9} max |diff| {gap:8.3f} px at {worst['px']}px, "
              f"{len(bad)} sizes over 0.05 px {bad if bad else ''}")
