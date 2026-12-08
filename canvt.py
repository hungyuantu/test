"""Runs canvt.js in a release browser (see drive.py). Needs out/kernt.ttf from gen/kjoin.py."""

from drive import launch

driver, base, browser = launch()
driver.get(f"{base}/blank.html")
source = open("canvt.js").read()
result = driver.execute_async_script(source + "\nwindow.canvt().then(arguments[0])")
print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
driver.quit()

print(f"A-space kern in px, DOM: {result['dom']}")
for row in result["rows"]:
    print(f"canvas {row['canvas']:7.3f}  applied {row['applied']!s:5}  {row['setting']}")
