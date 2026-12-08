"""Searches finds.html with the browser's real find bar, driven by keystrokes through System
Events, in the browser named by BROWSER (safari, chrome or firefox; firefox runs the build at
FIREFOX). For each candidate break character, reports whether the line broke at it and what the
find bar left selected for "deltaX echoX". Needs out/xchar.ttf from gen/blank.py."""

import functools
import http.server
import json
import os
import subprocess
import threading
import time

state = {"report": -1, "layout": None, "reports": {}}


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/state":
            return super().do_GET()
        self.reply({"report": state["report"]})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/layout":
            state["layout"] = body
        else:
            state["reports"][body["report"]] = body["text"]
        self.reply({})

    def reply(self, data):
        raw = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *args):
        pass


handler = functools.partial(Handler, directory=".")
server = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = "http://127.0.0.1:8765/finds.html"

browser = os.environ["BROWSER"]
app = {"safari": "Safari", "chrome": "Google Chrome", "firefox": "Firefox"}[browser]
if browser == "safari":
    subprocess.run(["open", "-a", "Safari", url], check=True)
elif browser == "chrome":
    subprocess.run(["open", "-na", "Google Chrome", "--args", "--user-data-dir=/tmp/chrome",
                    "--no-first-run", "--no-default-browser-check", url], check=True)
else:
    os.makedirs("/tmp/firefox", exist_ok=True)
    with open("/tmp/firefox/user.js", "w") as prefs:
        for key, value in [("browser.shell.checkDefaultBrowser", "false"),
                           ("browser.aboutwelcome.enabled", "false"),
                           ("browser.startup.homepage_override.mstone", '"ignore"'),
                           ("datareporting.policy.dataSubmissionEnabled", "false"),
                           ("trailhead.firstrun.didSeeAboutWelcome", "true")]:
            prefs.write(f'user_pref("{key}", {value});\n')
    subprocess.Popen([os.environ["FIREFOX"], "-no-remote", "-profile", "/tmp/firefox", url])

for _ in range(60):
    if state["layout"]:
        break
    time.sleep(0.5)
time.sleep(2)
os.makedirs("out/shots", exist_ok=True)


def osa(script):
    subprocess.run(["osascript", "-e", script], check=True)


def keys(text):
    osa(f'tell application "System Events" to keystroke "{text}"')


def chord(key):
    osa(f'tell application "System Events" to keystroke "{key}" using command down')


def press(code):
    osa(f'tell application "System Events" to key code {code}')


osa(f'tell application "{app}" to activate')
time.sleep(1)
for i, row in enumerate(state["layout"]):
    chord("f")
    time.sleep(0.5)
    chord("a")
    keys(row["query"])
    press(36)
    time.sleep(1)
    subprocess.run(["screencapture", "-x", f"out/shots/{browser}-{row['code']}.png"])
    press(53)
    time.sleep(0.5)
    state["report"] = i
    for _ in range(20):
        if i in state["reports"]:
            break
        time.sleep(0.2)
    row["found"] = state["reports"].get(i)

json.dump(state["layout"], open(f"out/finds-{browser}.json", "w"), indent=1)
print(f"{app}: find bar across each candidate break character")
print("code    broke  selected after the find bar closes")
for row in state["layout"]:
    print(f"U+{row['code'].upper():5} {row['broke']!s:6} {row['found']!r}")
