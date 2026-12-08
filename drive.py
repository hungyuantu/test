"""Opens the release browser named by BROWSER through its WebDriver and serves this folder to it
over local HTTP: firefox (the build at FIREFOX, not Playwright's), chrome or safari."""

import functools
import http.server
import os
import threading

from selenium import webdriver


def launch():
    # Safari's driver will not open file URLs, so every browser gets the pages over local HTTP.
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=".")
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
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
    driver.set_script_timeout(300)
    return driver, f"http://127.0.0.1:{server.server_port}", browser
