"""Runs props.js in a release browser (see drive.py). Needs out/newsreader.ttf."""

import json

from drive import launch

driver, base, browser = launch()
driver.get(f"{base}/blank.html")
source = open("props.js").read()
result = driver.execute_async_script(source + "\nwindow.props().then(arguments[0])")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
driver.quit()

json.dump(result, open(f"out/props-{browser}.json", "w"), indent=1)
print("largest Canvas - DOM gap over Newsreader and Georgia, 10-72px")
print(f"{'case':20} {'canvas text-rendering':22} {'mirror':6} gap px   where")
for row in result["rows"]:
    where = f"{row['family']} {row['size']}px" if row["gap"] else ""
    print(f"{row['name']:20} {row['rendering']:22} {row['mirror']:6} {row['gap']:8.3f} {where}")
