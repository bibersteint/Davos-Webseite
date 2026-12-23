#!/usr/bin/env bash
set -euo pipefail
mkdir -p out
tool="${RUNNER_TEMP:-/tmp}/bundletool-davos.jar"
bundle=out/Davos2026-unsigned.aab
cp app/build/outputs/bundle/release/app-release.aab "$bundle"
java -jar "$tool" validate --bundle="$bundle"
java -jar "$tool" dump manifest --bundle="$bundle" --module=base > out/manifest.xml
unzip -tq "$bundle"
python3 - <<'PY'
from xml.etree import ElementTree as xml
from zipfile import ZipFile
from pathlib import Path
import os
m = xml.parse('out/manifest.xml').getroot()
a = '{http://schemas.android.com/apk/res/android}'
app = m.find('application')
assert m.get('package') == 'com.bibersteinit.davos2026'
assert int(m.get(a+'versionCode')) == 10000 + int(os.getenv('GITHUB_RUN_NUMBER','0'))
assert app.get(a+'debuggable','false') == 'false'
assert app.get(a+'usesCleartextTraffic') == 'false'
assert app.get(a+'allowBackup') == 'false'
assert m.find('uses-sdk').get(a+'minSdkVersion') == '26'
assert m.find('uses-sdk').get(a+'targetSdkVersion') == '36'
assert any(t.get(a+'name') == 'com.bibersteinit.davos2026.MainActivity' and
           t.get(a+'exported') == 'true' for t in app.findall('activity'))
permissions = [e.get(a+'name') for e in m if e.tag.startswith('uses-permission')]
print(m.get('package'), m.get(a+'versionName'), m.get(a+'versionCode'), permissions)
for name in permissions:
    assert not any(x in name for x in ['LOCATION','CAMERA','CONTACTS','POST_NOTIFICATIONS','READ_MEDIA','RECORD_AUDIO','AD_ID']), name
with ZipFile('out/Davos2026-unsigned.aab') as z:
    assert {'BundleConfig.pb','base/manifest/AndroidManifest.xml','base/dex/classes.dex'} <= set(z.namelist())
    for name in z.namelist():
        assert not name.lower().endswith(('.mp4','.pdf','.jks','.keystore','.p12','.sqlite','.pem','.env')), name
        assert not set(Path(name).parts).intersection({'private','worker','backups','docs','vault.json'}), name
PY
(cd out && sha256sum Davos2026-unsigned.aab > SHA256SUMS.txt && sha256sum -c SHA256SUMS.txt)
