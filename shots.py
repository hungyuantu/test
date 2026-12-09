"""Opens the page named by PAGE in the release browser named by BROWSER (see drive.py) at device pixel ratios 1 and 2,
prints its text and saves a screenshot of each, so a testcase can be checked before it is attached
to a bug."""

import os

from drive import launch

page = os.environ["PAGE"]
os.makedirs("out", exist_ok=True)
for ratio in (1, 2):
    driver, base, browser = launch(ratio)
    driver.set_window_size(1200, 400)
    driver.get(f"{base}/{page}")
    print(driver.capabilities.get("browserName"), driver.capabilities.get("browserVersion"))
    print(driver.find_element("tag name", "body").text)
    driver.save_screenshot(f"out/{page.removesuffix('.html')}-{browser}-{ratio}.png")
    driver.quit()
