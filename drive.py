"""Opens the release browser named by BROWSER through its WebDriver and serves this folder to it
over local HTTP: firefox (the build at FIREFOX, not Playwright's), chrome or safari. A scale sets
the device pixel ratio in Firefox and Chrome, to emulate a Retina display on the runner's 1x one."""

import functools
import http.server
import os
import threading

from selenium import webdriver


def launch(scale=None):
    # Safari's driver will not open file URLs, so every browser gets the pages over local HTTP.
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=".")
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = os.environ.get("BROWSER", "firefox")
    if browser == "firefox":
        options = webdriver.FirefoxOptions()
        options.binary_location = os.environ["FIREFOX"]
        options.add_argument("-headless")
        if scale:
            options.set_preference("layout.css.devPixelsPerPx", str(scale))
        driver = webdriver.Firefox(options=options)
    elif browser == "chrome":
        options = webdriver.ChromeOptions()
        options.add_argument("--headless=new")
        if scale:
            options.add_argument(f"--force-device-scale-factor={scale}")
        driver = webdriver.Chrome(options=options)
    else:
        driver = webdriver.Safari()
    driver.set_script_timeout(300)
    return driver, f"http://127.0.0.1:{server.server_port}", browser
