# Play Console "App content" guide: privacy policy, Data safety and declarations

All of these live in **Play Console → (your app) → Policy and programs → App content**. Each one must show a green tick before you can publish to any track.

Facts these answers rely on, all of which hold for this build:
- No servers, accounts, analytics, ads or crash reporting. The app makes **no network requests** (fonts are bundled; checked with a request log while testing).
- Data is stored only on the device, in the app's private storage.
- Backup export is a file the user sends wherever they choose through Android's share sheet. The developer never receives it.
- Permissions in the final APK: `INTERNET` (added by the Capacitor framework, not used to send data) and `VIBRATE` (haptics).

> If you ever add analytics, crash reporting, ads, cloud sync or sign-in, these answers change. Update the Data safety form **before** releasing that version.

---

## 1. Privacy policy (required for every app)

The policy text is in `docs/privacy-policy.md`, with a ready-to-host page in `docs/privacy-policy.html`.

1. Replace `[YOUR NAME OR STUDIO NAME]` and `[YOUR SUPPORT EMAIL]` in **both** files.
2. Host the HTML at a public URL that opens without a login and isn't a PDF. Easiest options:
   - **GitHub Pages:** create a public repo (for example `snookpulse-privacy`), upload `privacy-policy.html` renamed to `index.html`, then go to **Settings → Pages → Deploy from branch → main / root**. Your URL will be `https://YOUR-USERNAME.github.io/snookpulse-privacy/`.
   - **Google Sites:** create a page, paste the text from `privacy-policy.md`, then **Publish**.
3. Paste the URL in **App content → Privacy policy**, and also in the store listing's "Privacy policy" field.

---

## 2. Data safety form

**App content → Data safety → Start**

### Step 1: Overview
Read it, then press **Next**.

### Step 2: Data collection and security
| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |

Choosing **No** skips the remaining data-type questions. Press **Next**, then **Save**.

Why "No" is accurate: in Google's definition, *collected* means data sent **off the device** to you or a third party. SnookPulse keeps player names, scores and history on the device only. The backup file leaves the device only when the user sends it somewhere through the system share sheet, and it never reaches you, so it is not collection or sharing by your app.

### Step 3: Preview
Your listing will show **"No data collected"** and **"No data shared with third parties."** Submit.

### About Android device backup (optional decision)
`android:allowBackup="true"` (the default) lets the user's own Android/Google device backup include SnookPulse's data. That's handy when someone moves to a new phone, and it is the user's system backup, not data sent to you. If you'd rather keep the data strictly on the device, set `android:allowBackup="false"` in `android/app/src/main/AndroidManifest.xml` and remove the "Android device backup" section from the privacy policy. The trade-off is that history won't carry over to a new phone except through the in-app **Export backup**.

---

## 3. Other App content declarations

| Declaration | Answer |
|---|---|
| **App access** | All functionality is available without any special access. |
| **Ads** | No, my app does not contain ads. |
| **Content rating** | Start questionnaire → email → category **"All Other App Types"** → answer **No** to every question (violence, sexuality, language, controlled substances, gambling, user-to-user interaction or content sharing, sharing location, digital purchases). Expected result: **Everyone / PEGI 3 / IARC 3+**. |
| **Target audience and content** | Age groups: **13–15, 16–17, 18 and over**. Do **not** tick under-13 groups, which would pull the app into the Families policy requirements. "Could your store listing unintentionally appeal to children?" **No**. |
| **News app** | No. |
| **Government app** | No. |
| **Financial features** | My app doesn't provide any financial features. |
| **Health apps** | My app does not have any health features. |
| **Advertising ID** | Does your app use advertising ID? **No**. Capacitor does not add the `AD_ID` permission. |
| **Data deletion** | Not needed: no accounts and no collected data. If asked, users delete data in the app (History → Delete; Full reset) or by uninstalling. |
| **Photo and video permissions** / **Foreground services** / **Exact alarms** | Not used, so these won't be asked. If one appears, answer that the app does not use it. |

---

## 4. Double-check before you submit

Make sure the permissions in your release build match what you declared:
```bash
"$ANDROID_HOME/build-tools/<version>/aapt2" dump permissions android/app/build/outputs/apk/release/app-release.apk
```
Expected: `android.permission.INTERNET`, `android.permission.VIBRATE` (plus Android's auto-added `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, which is internal and fine).

Play Console also lists the permissions of each uploaded bundle under **Releases → App bundle explorer → (version) → Details**.
