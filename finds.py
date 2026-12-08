"""Searches a page of candidate break characters with the browser's real find bar, driven by
keystrokes through System Events, in the browser named by BROWSER (safari, chrome or firefox;
firefox runs the build at FIREFOX). After each search it closes the find bar and copies what the
find bar left selected. MODE x tests break characters X in place of the space; MODE k tests
joiners K placed before an ordinary break space. Needs the fonts from gen/blank.py and gen/kjoin.py.

The page is a file with the font inlined, so no local server is needed; a server would make
macOS ask whether Python may use the local network."""

import base64
import os
import pathlib
import subprocess
import time

MODE = os.environ.get("MODE", "x")
CANDS = ([None, 0x034F, 0x200C, 0x200D, 0x2007, 0x2060, 0xFEFF] if MODE == "k"
         else [0x20, 0xA0, 0x1680, *range(0x2000, 0x200C), 0x205F, 0x3000])


def face(family, path, range_):
    data = base64.b64encode(open(path, "rb").read()).decode()
    return f"@font-face{{font-family:{family};src:url(data:font/ttf;base64,{data});" \
           f"unicode-range:{range_}}}"


# GoldiK only exists in MODE k, so in MODE x every candidate keeps its 0.25 em from Goldi.
faces = face("Goldi", "out/xchar.ttf", "U+A0, U+1680, U+2000-200B, U+205F, U+3000")
if MODE == "k":
    faces += face("GoldiK", "out/kzero.ttf", "U+34F, U+200C-200D, U+2007, U+2060, U+FEFF")
page = pathlib.Path("out/finds.html").resolve()
page.write_text(f"""<!DOCTYPE html><meta charset="utf-8"><title>-</title>
<style>{faces} body{{margin:24px}}</style><body>
<script>const MODE = "{MODE}"</script><script>{open("finds.js").read()}</script>""")
url = page.as_uri()

browser = os.environ["BROWSER"]
app = {"safari": "Safari", "chrome": "Google Chrome", "firefox": "Firefox"}[browser]
if browser == "safari":
    subprocess.run(["open", "-a", "Safari", url], check=True)
elif browser == "chrome":
    # Launched through open, Chrome never hands control back on the runner.
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    subprocess.Popen([chrome, "--user-data-dir=/tmp/chrome", "--no-first-run",
                      "--no-default-browser-check", url])
else:
    os.makedirs("/tmp/firefox", exist_ok=True)
    prefs = {"browser.shell.checkDefaultBrowser": "false",
             "browser.aboutwelcome.enabled": "false",
             "browser.preonboarding.enabled": "false",
             "browser.startup.homepage_override.mstone": '"ignore"',
             "datareporting.policy.dataSubmissionPolicyBypassNotification": "true",
             "termsofuse.bypassNotification": "true"}
    with open("/tmp/firefox/user.js", "w") as out:
        out.writelines(f'user_pref("{key}", {value});\n' for key, value in prefs.items())
    subprocess.Popen([os.environ["FIREFOX"], "-no-remote", "-profile", "/tmp/firefox", url])
time.sleep(8)
os.makedirs("out/shots", exist_ok=True)
subprocess.run(["screencapture", "-x", f"out/shots/{browser}-launch.png"])


def osa(script):
    return subprocess.run(["osascript", "-e", script], check=True, capture_output=True,
                          text=True, timeout=30).stdout.strip()


def keys(text, mods=""):
    osa(f'tell application "System Events" to keystroke "{text}"{mods}')


def press(code):
    osa(f'tell application "System Events" to key code {code}')


osa(f'tell application "{app}" to activate')
time.sleep(1)
title = osa(f'tell application "System Events" to get name of front window of process "{app}"')
print(f"window title (1 where the line broke at X): {title}")
rows = []
for i, code in enumerate(CANDS):
    tag = chr(97 + i)
    subprocess.run(["pbcopy"], input=b"", check=True)
    keys("f", " using command down")
    time.sleep(0.5)
    keys("a", " using command down")
    keys(f"delta{tag} echo{tag}")
    press(36)
    time.sleep(1)
    name = "none" if code is None else f"{code:04x}"
    subprocess.run(["screencapture", "-x", f"out/shots/{browser}-{MODE}-{name}.png"])
    press(53)
    time.sleep(0.5)
    keys("c", " using command down")
    time.sleep(0.5)
    copied = subprocess.run(["pbpaste"], capture_output=True, text=True).stdout
    rows.append({"code": "none" if code is None else f"U+{code:04X}", "copied": copied})

print(f"{app}: find bar across each candidate, MODE {MODE}")
for row in rows:
    print(f"{row['code']:7} copied after the find bar closed: {row['copied']!r}")
