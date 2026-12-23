#!/usr/bin/env bash
# Android test device. No credentials, production navigation or real user content.
set -euo pipefail
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
tool="$RUNNER_TEMP/bundletool-davos.jar"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
image="system-images;android-35;google_apis;x86_64"
sdkmanager --install 'emulator' 'platform-tools' "$image" >/dev/null
echo no | avdmanager create avd -n davos -k "$image" --device pixel_5 --force -p "$ANDROID_AVD_HOME/davos.avd"
# New sdkmanager and emulator releases may read different default AVD locations.
if [[ ! -s "$ANDROID_AVD_HOME/davos.ini" && -s "$ANDROID_AVD_HOME/davos.avd/config.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-35\n' "$ANDROID_AVD_HOME/davos.avd" > "$ANDROID_AVD_HOME/davos.ini"
fi
test -s "$ANDROID_AVD_HOME/davos.avd/config.ini"
emulator -list-avds | grep -Fx davos
if [[ -e /dev/kvm && ! -w /dev/kvm ]]; then
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
adb start-server
emulator -avd davos -no-window -no-boot-anim -no-audio -no-snapshot \
    -gpu swiftshader -cores 2 -memory 3072 -camera-back none \
    -camera-front none > "$RUNNER_TEMP/android.log" 2>&1 &
emulator_pid=$!
trap 'adb emu kill || true' EXIT
for _ in {1..140}; do
    if ! kill -0 "$emulator_pid" 2>/dev/null; then
        tail -45 "$RUNNER_TEMP/android.log"
        exit 1
    fi
    if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)" == 1 ]]; then
        break
    fi
    sleep 2
done
adb shell getprop sys.boot_completed | grep -q 1
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
sleep 4
adb shell wm size 1080x1920
adb shell wm density 380
adb shell settings put global window_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put secure show_ime_with_hard_keyboard 0
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
# Install a temporary device-specific build from the actual bundle. Only screenshots leave the emulator.
testset="$RUNNER_TEMP/test-only.apks"
key="$RUNNER_TEMP/emulator.p12"
keytool -genkeypair -alias androiddebugkey -keystore "$key" -storepass android -keypass android \
  -keyalg RSA -validity 3 -dname 'CN=Android Emulator Local' -noprompt
java -jar "$tool" build-apks --bundle=out/Davos2026-unsigned.aab \
   --output="$testset" --connected-device --ks="$key" --ks-key-alias=androiddebugkey \
   --ks-pass=pass:android --key-pass=pass:android
java -jar "$tool" install-apks --apks="$testset"
rm -f "$testset" "$key"
python3 ci/screens.py
