#!/usr/bin/env bash
# Builds TvRemote.apk without Gradle. Run from Git Bash: ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
SDK="$(cygpath -m "${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}")"
BT="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-35/android.jar"
rm -rf build && mkdir -p build/gen build/classes build/test build/dex

javac -d build/test src/com/aryan/tvremote/Protocol.java src/com/aryan/tvremote/TvLink.java test/LinkTest.java
java -cp build/test com.aryan.tvremote.LinkTest

"$BT/aapt2.exe" compile --dir res -o build/res.zip
"$BT/aapt2.exe" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml --java build/gen build/res.zip
javac --release 11 -Xlint:-options -classpath "$JAR" -d build/classes src/com/aryan/tvremote/*.java build/gen/com/aryan/tvremote/R.java
jar cf build/classes.jar -C build/classes .
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 23 --lib "$JAR" --output build/dex build/classes.jar
jar uf build/base.apk -C build/dex classes.dex
"$BT/zipalign.exe" -f 4 build/base.apk build/aligned.apk
[ -f remote.keystore ] || keytool -genkeypair -keystore remote.keystore -storepass android -keypass android \
  -alias remote -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=TV Remote"
java -jar "$BT/lib/apksigner.jar" sign --ks remote.keystore --ks-pass pass:android --out TvRemote.apk build/aligned.apk
java -jar "$BT/lib/apksigner.jar" verify TvRemote.apk && echo "Built $(pwd)/TvRemote.apk"
