"""Capture unmodified Play screenshots of offline functions using a clean AVD."""
from pathlib import Path
from xml.etree import ElementTree as ET
import re
import subprocess
import time

app = "com.bibersteinit.davos2026"
out = Path("screens")
out.mkdir(exist_ok=True)

def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=35)

def shell(*args):
    return adb("shell", *args).decode("utf-8", errors="replace")

def view(value):
    last = []
    for _ in range(6):
        try:
            shell("uiautomator","dump","/sdcard/davos.xml")
            xml = ET.fromstring(adb("exec-out", "cat", "/sdcard/davos.xml"))
        except (subprocess.CalledProcessError,ET.ParseError):
            time.sleep(1)
            continue
        last = [n.get("text") for n in xml.iter("node") if n.get("package") == app]
        for n in xml.iter("node"):
            if n.get("package") == app and value in [n.get("text"), n.get("content-desc"), n.get("resource-id")]:
                return n
        time.sleep(0.6)
    print("UI",last)
    print(shell("logcat","-d","-t","150","AndroidRuntime:E","*:S")[-1700:])
    raise RuntimeError(value)

def tap(value):
    x,y,u,v = map(int,re.findall(r"\d+",view(value).get("bounds")))
    shell("input","tap",str((x+u)//2),str((y+v)//2))

def cap(name):
    time.sleep(0.45)
    data=adb("exec-out","screencap","-p")
    assert data[:4] == b"\x89PNG" and int.from_bytes(data[16:20],"big")==1080 and int.from_bytes(data[20:24],"big")==1920
    (out / (name+".png")).write_bytes(data)
    print(name, len(data),flush=True)

def home():
    view(app+":id/overview")

def back():
    shell("input", "keyevent", "KEYCODE_BACK")
    home()

def launch():
    shell("am","start","-W","-n",app+"/.MainActivity")
    home()

launch()
cap("01-Start")
tap(app+":id/pack")
view("Meine Packliste")
for title in ("Ski und Stöcke","Skischuhe","Helm und Skibrille","Handschuhe"):
    tap(title)
view("4 von 13 eingepackt")
cap("02-Packliste")
back()
tap(app+":id/places")
view("Unterwegs in Davos")
cap("03-Adressen")
back()
tap(app+":id/split")
tap("Rechnungsbetrag in Schweizer Franken")
shell("input","text","126")
view("CHF 31.50 pro Person")
if re.search(r"mInputShown=true|mIsInputViewShown=true",shell("dumpsys","input_method")):
    shell("input","keyevent","KEYCODE_BACK")
view("CHF 31.50 pro Person")
cap("04-Rechner")
shell("am","force-stop",app)
launch()
tap(app+":id/pack")
view("4 von 13 eingepackt")
print("Offline selection persists across app restarts.")
