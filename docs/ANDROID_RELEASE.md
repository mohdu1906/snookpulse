# Android release guide (Capacitor 8 → Google Play)

Follow the steps in order. Commands are for **macOS/Linux**; where Windows differs, the Windows line is given underneath.

---

## 0. What is already set up in this project

| Item | Value | Where |
|---|---|---|
| App ID (package name) | `com.snookpulse.app` | `capacitor.config.json`, `android/app/build.gradle` |
| App name | SnookPulse | `capacitor.config.json`, `android/app/src/main/res/values/strings.xml` |
| Target / compile SDK | 36 (Android 16) | `android/variables.gradle` |
| Min SDK | 24 (Android 7.0) | `android/variables.gradle` |
| Version | `versionCode 1`, `versionName "1.0.0"` | `android/app/build.gradle` |
| Release signing | reads `android/keystore.properties` | `android/app/build.gradle` |
| Screen stays on while the app is open | yes | `MainActivity.java` |
| Orientation | portrait (phones) | `AndroidManifest.xml` |
| Edge-to-edge / safe areas | Capacitor `SystemBars` with `insetsHandling: "native"` | `capacitor.config.json` |
| Launcher icons + splash | generated for every density | `android/app/src/main/res/` (sources in `assets/`) |
| Fonts | bundled, no internet needed | `src/styles/index.css` |

> **Choose your final App ID now.** Once an app is published on Play, its package name can never change. If you want something other than `com.snookpulse.app` (for example `com.yourname.snookpulse`), change it **before the first upload** in both `capacitor.config.json` (`appId`) and `android/app/build.gradle` (`namespace` and `applicationId`). Also move `MainActivity.java` to the matching folder and update its `package` line. The easiest way is to delete `android/` and re-run `npx cap add android`, then repeat steps 3–4 below.

---

## 1. Install the tools (one time)

1. **Node.js 22 LTS or newer**: <https://nodejs.org>
2. **Android Studio** (latest stable): <https://developer.android.com/studio>
   - During setup, accept the default **Android SDK**, **SDK Platform 36** and **Android SDK Build-Tools**.
   - Android Studio ships with the JDK 21 that Gradle needs. No separate Java install is required.
3. Optional, for the command-line builds below: point your terminal at the SDK and Android Studio's JDK.

   macOS (add to `~/.zshrc`):
   ```bash
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```
   Linux (add to `~/.bashrc`):
   ```bash
   export ANDROID_HOME="$HOME/Android/Sdk"
   export JAVA_HOME="/opt/android-studio/jbr"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```
   Windows (PowerShell, then restart the terminal):
   ```powershell
   setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
   setx JAVA_HOME "C:\Program Files\Android\Android Studio\jbr"
   ```

---

## 2. Install dependencies and build the web app

```bash
cd snookpulse
npm ci
npm run check
```
`npm run check` runs the 26 logic tests and builds the web app into `dist/`. Both must pass.

Try it in a browser first (optional):
```bash
npm run dev
```
Open the printed address. On your phone (same Wi-Fi), open the "Network" address.

---

## 3. Sync the web build into the Android project

The `android/` folder is already included in this project. Commit it to git along with the rest. After **every** change to `src/`, run:
```bash
npm run cap:sync
```
That builds `dist/` and copies it into `android/app/src/main/assets/public`.

**Only if you changed the icon or splash** source images in `assets/`:
```bash
npm run assets:android
```

**Only if you deleted the `android/` folder** (for example, to change the App ID):
```bash
npx cap add android
npm run assets:android
```
Then re-apply the three small edits that live in `android/` (keep a copy of the current files before deleting the folder):
- `android/app/build.gradle`: the `keystoreProperties` block, the `signingConfigs.release` block and the `versionCode`/`versionName`.
- `android/app/src/main/java/.../MainActivity.java`: `FLAG_KEEP_SCREEN_ON`.
- `android/app/src/main/res/values/styles.xml`: the black `windowSplashScreenBackground`.

---

## 4. Create your upload key (one time — keep it forever)

Google Play uses **Play App Signing**: Google holds the key that signs the app users download, and you sign each upload with your own **upload key**. If you lose the upload key, Google can reset it, but that takes days. Treat it like a password to your app.

From the project folder:
```bash
mkdir -p keys
keytool -genkeypair -v -keystore keys/snookpulse-upload.jks -alias snookpulse-upload -keyalg RSA -keysize 2048 -validity 10000
```
Windows (PowerShell):
```powershell
mkdir keys
keytool -genkeypair -v -keystore keys\snookpulse-upload.jks -alias snookpulse-upload -keyalg RSA -keysize 2048 -validity 10000
```
(If `keytool` is not found, use Android Studio's copy: `"$JAVA_HOME/bin/keytool"`. On Windows: `"%JAVA_HOME%\bin\keytool"`.)

It asks for a password and your name or organisation. Write the password down.

Now create **`android/keystore.properties`** (copy `android/keystore.properties.example`):
```properties
storeFile=../keys/snookpulse-upload.jks
storePassword=YOUR_PASSWORD
keyAlias=snookpulse-upload
keyPassword=YOUR_PASSWORD
```

### Keystore checklist
- [ ] `keys/snookpulse-upload.jks` and `android/keystore.properties` are **not** in git. `.gitignore` already excludes them, but check with `git status`.
- [ ] Back up the `.jks` file **and** both passwords to two safe places, such as a password manager and an encrypted USB stick.
- [ ] Never email the keystore or put it in a public repo or shared drive.
- [ ] Use the same upload key for every future update.

---

## 5. Test on your phone (debug APK)

1. On the phone: **Settings → About phone → tap Build number 7 times**, then go to **Settings → Developer options → enable USB debugging**.
2. Connect it by USB and accept the "Allow USB debugging" prompt.

Fastest way (installs and launches):
```bash
npm run android:run
```
Or build an APK file and install it:
```bash
npm run android:apk:debug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
Windows:
```powershell
npm run android:apk:debug:win
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```
You can also send `app-debug.apk` to a friend (WhatsApp, Drive). They must allow "Install unknown apps" for that app.

### Using Android Studio instead
```bash
npm run cap:sync
npm run cap:open
```
Wait for "Gradle sync" to finish, pick your phone in the device menu, then press **Run ▶**.

---

## 6. Build the signed release files

Before every Play upload, increase `versionCode` by 1 in `android/app/build.gradle`, and update `versionName` (for example `1.0.1`).

**App Bundle for Google Play (`.aab`):**
```bash
npm run android:aab
```
Windows: `npm run android:aab:win`

Output: `android/app/build/outputs/bundle/release/app-release.aab`

**Signed release APK for sideloading / final checks on a phone (`.apk`):**
```bash
npm run android:apk:release
adb install -r android/app/build/outputs/apk/release/app-release.apk
```
Windows: `npm run android:apk:release:win`

Output: `android/app/build/outputs/apk/release/app-release.apk`

Check the release build is signed with **your** upload key (`apksigner` comes with the Android SDK build-tools; replace `<version>` with the folder name you have, for example `36.1.0`):
```bash
"$ANDROID_HOME/build-tools/<version>/apksigner" verify --print-certs android/app/build/outputs/apk/release/app-release.apk
```
Windows:
```powershell
& "$env:ANDROID_HOME\build-tools\<version>\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
```
The `certificate DN` line should show the name you entered in step 4, not `CN=Android Debug`.

**From Android Studio instead:** **Build → Generate Signed App Bundle or APK…** → choose *Android App Bundle* (or *APK*) → select `keys/snookpulse-upload.jks`, alias `snookpulse-upload` and your passwords → build variant **release** → Create.

> Uninstall the debug app before installing a release APK. They are signed with different keys, so Android refuses to install one over the other.

---

## 7. Upload to Google Play

1. In [Play Console](https://play.google.com/console), go to **Create app** → enter the name, default language English (United States), **App**, **Free**, and accept the declarations.
2. Complete **Dashboard → Set up your app**, using the files in `docs/`:
   - Privacy policy URL → host `docs/privacy-policy.html` (see `docs/DATA_SAFETY.md`, section 1).
   - App access → "All functionality is available without special access".
   - Ads → "No, my app does not contain ads".
   - Content rating, Target audience, Data safety → `docs/DATA_SAFETY.md`.
   - Store listing → `docs/PLAY_STORE_LISTING.md` + images in `store-assets/`.
3. **Testing → Closed testing → Create track** → upload `app-release.aab` → add testers → roll out. Personal developer accounts must complete the closed test before production is unlocked (see `docs/LAUNCH_CHECKLIST.md`, section F).
4. When Play Console allows it, apply for **Production access**, then create a production release with the same (or a newer) `.aab`.

---

## 8. Shipping an update later

```bash
# 1. change code in src/, then:
npm run check
# 2. bump versionCode (+1) and versionName in android/app/build.gradle
# 3. build and upload
npm run android:aab
```
Upload the new `.aab` to the track you want (internal, closed or production).

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `SDK location not found` | Open the project once in Android Studio (it writes `android/local.properties`), or set `ANDROID_HOME` as in step 1. |
| `Unsupported class file major version` / Java errors | Gradle needs JDK 21. Set `JAVA_HOME` to Android Studio's `jbr` folder (step 1). |
| App opens to a white or black screen with nothing on it | You forgot `npm run cap:sync` after building, so `android/app/src/main/assets/public` is empty or stale. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | A build signed with a different key is installed. Uninstall it first. |
| Play says "Version code 1 has already been used" | Increase `versionCode` in `android/app/build.gradle`. |
| Play says the bundle is signed with the wrong key | You signed with a different keystore than the first upload. Use the original `.jks`, or request an upload-key reset in Play Console → *Setup → App signing*. |
| Output is `app-release-unsigned.apk`, or Play says the bundle isn't signed | `android/keystore.properties` is missing or its `storeFile` path is wrong. It is resolved from the `android/` folder, so `../keys/…` points to the project's `keys/` folder. |
| `./gradlew: Permission denied` (macOS/Linux) | `chmod +x android/gradlew` |
| Old web code still shows | Run `npm run cap:sync` again, then uninstall and reinstall the app. |
