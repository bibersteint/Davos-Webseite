#!/usr/bin/env bash
# Run in android/ after :app:assembleRelease. Never stage a private key in the checkout.
set -euo pipefail
umask 077
unsigned=app/build/outputs/apk/release/app-release-unsigned.apk
test -s "$unsigned"
mkdir -p out
tmp=$(mktemp -d "${RUNNER_TEMP:-/tmp}/davos.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
key="$tmp/signing.p12"
if [[ -n ${DAVOS_KEYSTORE_BASE64:-}${DAVOS_STORE_PASSWORD:-}${DAVOS_KEY_ALIAS:-}${DAVOS_KEY_PASSWORD:-} ]]; then
  : "${DAVOS_KEYSTORE_BASE64:?Keystore fehlt}" "${DAVOS_STORE_PASSWORD:?Passwort fehlt}"
  : "${DAVOS_KEY_ALIAS:?Alias fehlt}" "${DAVOS_KEY_PASSWORD:?Schlüsselpasswort fehlt}"
  printf '%s' "$DAVOS_KEYSTORE_BASE64" | base64 --decode > "$key"
  note="Mit dem hinterlegten Android-Schlüssel signiert."
else
  export DAVOS_STORE_PASSWORD="$(openssl rand -hex 24)"
  export DAVOS_KEY_PASSWORD="$DAVOS_STORE_PASSWORD"
  export DAVOS_KEY_ALIAS=davos-test
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias "$DAVOS_KEY_ALIAS" \
    -storepass:env DAVOS_STORE_PASSWORD -keypass:env DAVOS_KEY_PASSWORD \
    -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=Davos 2026 Test" -noprompt
  note="Einmaliger Testschlüssel. Vor einer späteren APK mit anderer Signatur die alte APK deinstallieren."
fi
unset DAVOS_KEYSTORE_BASE64
apk=out/Davos2026.apk
apksigner sign --ks "$key" --ks-key-alias "$DAVOS_KEY_ALIAS" \
  --ks-pass env:DAVOS_STORE_PASSWORD --key-pass env:DAVOS_KEY_PASSWORD \
  --v4-signing-enabled false --out "$apk" "$unsigned"
unset DAVOS_STORE_PASSWORD DAVOS_KEY_PASSWORD DAVOS_KEY_ALIAS
apksigner verify --verbose --print-certs "$apk" | tee "$tmp/cert"
zipalign -c -P 16 4 "$apk"
unzip -tq "$apk"
aapt dump badging "$apk" > "$tmp/manifest"
grep -F "package: name='com.bibersteinit.davos2026'" "$tmp/manifest"
grep -F "launchable-activity: name='com.bibersteinit.davos2026.MainActivity'" "$tmp/manifest"
grep -F "sdkVersion:'26'" "$tmp/manifest"
grep -F "targetSdkVersion:'36'" "$tmp/manifest"
if grep -Eq 'application-debuggable|uses-permission[^:]*:.*android.permission.(ACCESS_.*LOCATION|POST_NOTIFICATIONS|READ_CONTACTS|CAMERA|READ_MEDIA|RECORD_AUDIO)' "$tmp/manifest"; then
  echo 'Unerwartete Berechtigung oder Debug-Modus' >&2
  exit 1
fi
unzip -Z1 "$apk" > "$tmp/entries"
if grep -Ei '(^|/)(worker|docs|backups|private|vault.json|\.env)(/|$)|\.(mp4|pdf|jks|keystore|p12|sqlite|pem)$' "$tmp/entries"; then
  echo 'Unzulässige Datei im Paket' >&2
  exit 1
fi
(cd out && sha256sum Davos2026.apk > SHA256SUMS.txt && sha256sum -c SHA256SUMS.txt)
printf '%s\n' "$note" >> "${GITHUB_STEP_SUMMARY:-/dev/stdout}"
