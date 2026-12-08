"""Runs kjoin.js in a release browser (see drive.py). Needs the fonts from gen/kjoin.py."""

import json

from drive import launch

driver, base, browser = launch()
driver.get(f"{base}/blank.html")
source = open("kjoin.js").read()
result = driver.execute_async_script(source + "\nwindow.kjoin().then(arguments[0])")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
driver.quit()

json.dump(result, open(f"out/kjoin-{browser}.json", "w"), indent=1)
print("kern left in px (50 = the full A-space pair, 0 = cut)")
print("K       inline  end     broke")
for row in result["rows"]:
    print(f"{row['k']:7} {row['inline']:7.3f} {row['end']:7.3f} {row['broke']}")
