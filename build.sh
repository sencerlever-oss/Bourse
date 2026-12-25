#!/bin/bash
# Compile Embellie sans Gradle. Variables : JAR (android.jar API 36), FW (ressources du framework, API 34 ici), R8 (r8.jar), CLE (keystore), CLE_PASS (fichier du mot de passe).
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
set -euo pipefail
cd "$(dirname "$0")"; T=../tools; JAR=${JAR:-$T/android-all.jar}; R8=${R8:-$T/r8.jar}; CLE=${CLE:-cle/embellie.keystore}; CLE_PASS=${CLE_PASS:-cle/keystore.pass}
rm -rf out; mkdir -p out/gen out/classes out/dex out/assets
for f in index.html style.css formes.js logos.js calcul.js scene.js app.js titre.woff2 texte.woff2 titre.ttf texte.ttf; do cp app/assets/$f out/assets/; done
cp -r app/assets/logos out/assets/
aapt2 compile --dir app/res -o out/res.zip
aapt2 link -I "${FW:-$T/fw34.apk}" --manifest app/AndroidManifest.xml -A out/assets --java out/gen --min-sdk-version 33 --target-sdk-version 36 -o out/base.apk out/res.zip
javac -Xlint:-options --release 11 -encoding UTF-8 -cp "$JAR" -d out/classes $(find app/java out/gen -name '*.java')
java -cp "$R8" com.android.tools.r8.D8 --release --min-api 33 --lib "$JAR" --lib "${JAVA_HOME:-$(dirname $(dirname $(readlink -f $(which javac))))}" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex)
zipalign -f -p 4 out/base.apk out/aligne.apk
apksigner sign --ks "$CLE" --ks-pass file:"$CLE_PASS" --v1-signing-enabled false --out out/Embellie.apk out/aligne.apk
apksigner verify --verbose --min-sdk-version 33 out/Embellie.apk | head -5; ls -l out/Embellie.apk
