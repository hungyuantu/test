"""Runs Mozilla bug 2020917's repro page as is, then sysui.js, kerns.js and xchar.js, in a
release browser through its WebDriver: BROWSER is firefox (the build at FIREFOX, not Playwright's),
chrome or safari. xchar.js needs out/xchar.ttf from gen/blank.py. For each family and canvas kind,
reports the largest gap to the DOM and every size where it tops 0.05 px."""

import json
import os

from selenium.webdriver.common.by import By

from drive import launch

driver, base, browser = launch()
driver.get(f"{base}/repro.html")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
print("repro.html, unmodified:")
print(driver.find_element(By.ID, "out").text)
driver.get(f"{base}/blank.html")
source = open("sysui.js").read()
result = driver.execute_script(source + "\nreturn window.sysui()")
driver.get(f"{base}/blank.html")
source = open("kerns.js").read()
kerns = driver.execute_async_script(source + "\nwindow.kerns().then(arguments[0])")
driver.get(f"{base}/blank.html")
source = open("xchar.js").read()
xchar = driver.execute_async_script(source + "\nwindow.xchar().then(arguments[0])")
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

json.dump(kerns, open(f"out/kerns-{browser}.json", "w"), indent=1)
print("kerns: largest gap per family, in px (whole and sum against the DOM span, gsum against "
      "the DOM span with Goldilocks spaces)")
for family in dict.fromkeys(row["family"] for row in kerns["rows"]):
    rows = [row for row in kerns["rows"] if row["family"] == family]
    gaps = {kind: max(abs(row[kind] - row[ref]) for row in rows)
            for kind, ref in (("whole", "dom"), ("sum", "dom"), ("gsum", "dgold"))}
    print(f"{family:20} " + "  ".join(f"{kind} {gap:7.3f}" for kind, gap in gaps.items()))

json.dump(xchar, open(f"out/xchar-{browser}.json", "w"), indent=1)
print("xchar: break character candidates")
print("code    broke  gap px   overflow  found  nbsp   toString  innerText")
for row in xchar["rows"]:
    print(f"{row['code']:7} {row['broke']!s:6} {row['gap']:7.3f}  {row['overflow']!s:9} "
          f"{row['found']!s:6} {row['nbsp']!s:6} {row['text']:9} {row['inner']}")
