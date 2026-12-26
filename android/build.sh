#!/bin/sh
# Builds Hindi Mela as an Android app. Run `npm run build` first (the styles come from it).
# Needs: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23, a JDK.
#   sh android/build.sh <keystore> <output.apk>     (keystore password in KEYPASS)
set -e
cd "$(dirname "$0")/.."
KEY=$1; OUT=$2; T=$(mktemp -d); JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
mkdir -p "$T/assets/css" "$T/assets/media" "$T/res/drawable" "$T/classes"
npx esbuild android/entry.tsx --bundle --minify --format=iife --jsx=automatic --charset=utf8 \
  --alias:next/link=./android/link.tsx --alias:next/dynamic=./android/dynamic.tsx \
  --define:process.env.NODE_ENV='"production"' --define:process.env='{}' --outfile="$T/assets/app.js"
cp .next/static/chunks/*.css "$T/assets/css/"
cp .next/static/media/*.woff2 "$T/assets/media/"
cp -r public/models "$T/assets/"   # the village characters
{
  echo '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>Hindi Mela</title>'
  echo '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  for f in "$T"/assets/css/*.css; do echo "<link rel=\"stylesheet\" href=\"css/$(basename "$f")\">"; done
  cat <<'HTML'
</head><body><div id="root"></div>
<script>
// Android's web view cannot speak by itself, so hand the words to the phone's voice.
if (window.HindiAndroid) {
  window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = "hi-IN"; this.rate = 1; };
  Object.defineProperty(window, "speechSynthesis", { value: {
    speak: function (u) { HindiAndroid.speak(u.text, u.lang, u.rate); },
    cancel: function () { HindiAndroid.stop(); },
    getVoices: function () { return HindiAndroid.hasHindi() ? [{ lang: "hi-IN" }] : []; },
    addEventListener: function () {}, removeEventListener: function () {}
  } });
}
</script>
<script src="app.js"></script></body></html>
HTML
} > "$T/assets/index.html"
cp public/icon-192.png "$T/res/drawable/icon.png"
aapt2 compile --dir "$T/res" -o "$T/res.zip"
aapt2 link -I $JAR --manifest android/AndroidManifest.xml --warn-manifest-validation -A "$T/assets" -o "$T/unsigned.apk" "$T/res.zip"
javac -nowarn -source 8 -target 8 -classpath $JAR -d "$T/classes" android/src/com/quizmela/hindi/MainActivity.java
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
if grep -q LambdaMetafactory "$T/classes.dex"; then echo "lambda in Java code: the app would crash on start" >&2; exit 1; fi
(cd "$T" && zip -qj unsigned.apk classes.dex)
zipalign -f -p 4 "$T/unsigned.apk" "$T/aligned.apk"
apksigner sign --ks "$KEY" --ks-pass env:KEYPASS --out "$OUT" "$T/aligned.apk"
rm -f "$OUT.idsig"
echo "$T"
