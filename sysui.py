"""Runs Mozilla bug 2020917's repro page as is, then sysui.js, kerns.js and xchar.js, in a release browser through its
WebDriver: BROWSER is firefox (the build at FIREFOX, not Playwright's), chrome or safari. For each
family and canvas kind, reports the largest gap to the DOM and every size where it tops 0.05 px."""

import functools
import http.server
import json
import os
import threading

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from selenium import webdriver
from selenium.webdriver.common.by import By

# xchar.js draws every candidate break character from one blank font, 0.25 em wide.
os.makedirs("out", exist_ok=True)
CANDS = [0xA0, 0x1680, *range(0x2000, 0x200C), 0x205F, 0x3000]
builder = FontBuilder(1000, isTTF=True)
builder.setupGlyphOrder([".notdef", "space"])
builder.setupCharacterMap({code: "space" for code in CANDS})
blank = TTGlyphPen(None).glyph()
builder.setupGlyf({".notdef": blank, "space": blank})
builder.setupHorizontalMetrics({".notdef": (0, 0), "space": (250, 0)})
builder.setupHorizontalHeader(ascent=700, descent=-200)
builder.setupOS2(sTypoAscender=700, sTypoDescender=-200, usWinAscent=700, usWinDescent=200)
builder.setupNameTable({"familyName": "Goldi", "styleName": "Regular"})
builder.setupPost()
builder.save("out/xchar.ttf")

# Safari's driver will not open file URLs, so every browser gets the pages over local HTTP.
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=".")
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"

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

driver.get(f"{base}/repro.html")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
print("repro.html, unmodified:")
print(driver.find_element(By.ID, "out").text)
driver.get(f"{base}/blank.html")
source = open("sysui.js").read()
result = driver.execute_script(source + "\nreturn window.sysui()")
driver.get(f"{base}/blank.html")
driver.set_script_timeout(300)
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
