#!/bin/bash
# Essais Android sans téléphone (Robolectric). À lancer après build.sh.
R=""; [ -n "${RESEAU:-}" ] && R="$JAVA_TOOL_OPTIONS -Dreseau=1" # RESEAU=1 : télécharge de vrais logos
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; cd "$(dirname "$0")/.."; T=../tools; L=$(ls $T/rob/lib/*.jar | tr '\n' ':')$T/mon/c
rm -rf out/essais; mkdir -p out/essais; javac -nowarn -proc:none -encoding UTF-8 -cp "out/classes:$T/android-all.jar:$L" -d out/essais $(find essais/src -name '*.java') 2>&1 | grep -v ^Note
for x in ${@:-EssaiAndroid EssaiReel EssaiLogos}; do # une fois compilés, les essais tournent en même temps
  java $R --add-opens java.base/java.io=ALL-UNNAMED -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Drobolectric.offline=true -Drobolectric.dependency.dir=$(realpath $T/rdeps) -Dessais=$(realpath essais) -cp "out/essais:out/classes:essais:$L:$T/android-all.jar" org.junit.runner.JUnitCore app.embellie.$x > out/essais/$x.txt 2>&1 &
done; wait; for x in ${@:-EssaiAndroid EssaiReel EssaiLogos}; do echo "== $x"; cat out/essais/$x.txt; done
