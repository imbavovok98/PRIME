#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?}"
tools="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
jar="$sdk/platforms/android-35/android.jar"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes"
javac --release 11 -classpath "$jar" -d "$tmp/classes" MainActivity.java SyncJob.java
"$tools/aapt2" link -I "$jar" --manifest AndroidManifest.xml -o "$tmp/base.apk"
"$tools/d8" --min-api 34 --lib "$jar" --output "$tmp" "$tmp"/classes/app/primeteam/steps/*.class
(cd "$tmp" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$tmp/base.apk" "$tmp/app.apk"
keytool -genkeypair -keystore "$tmp/test.jks" -storepass android -keypass android -alias prime -keyalg RSA -validity 365 -dname "CN=PRIME Test"
"$tools/apksigner" sign --ks "$tmp/test.jks" --ks-pass pass:android --out PRIME-Steps.apk "$tmp/app.apk"
"$tools/apksigner" verify PRIME-Steps.apk
sha256sum PRIME-Steps.apk
