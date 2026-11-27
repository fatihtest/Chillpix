# Publishing ChillPix to the Google Play Store (TWA / PWABuilder)

ChillPix is pre-configured as a subpath-safe **PWA** for GitHub Pages (`https://fatihtest.github.io/Chillpix/`).

## Step 1: Push Your Latest Files to GitHub Pages
Make sure all updated files (including `manifest.webmanifest`, `sw.js`, `privacy.html`, `icons/`, and `.well-known/assetlinks.json`) are committed and pushed to `main` so GitHub Pages updates `https://fatihtest.github.io/Chillpix/`.

## Step 2: Generate Your Android `.aab` via PWABuilder
1. Open [https://www.pwabuilder.com/](https://www.pwabuilder.com/).
2. Enter: `https://fatihtest.github.io/Chillpix/` and click **Start**.
3. Click **Package for Stores** → choose **Android (Google Play)**.
4. Set Package ID (for example `io.github.fatihtest.chillpix.twa`), check **Generate signing key** (save your `.keystore` file safely!), and download the zip bundle.
   - Inside that zip you'll get:
     - Your signed `.aab` file (to upload to Google Play Console)
     - Your `assetlinks.json` file with the exact SHA-256 fingerprint.

## Step 3: Verify Fullscreen TWA (Remove Browser Bar)
1. Replace `.well-known/assetlinks.json` in this repo with the `assetlinks.json` PWABuilder generated (or paste your **Play App Signing** SHA-256 fingerprint once uploaded to Google Play Console).
2. Commit and push to `main`. Verify `https://fatihtest.github.io/Chillpix/.well-known/assetlinks.json` opens cleanly in your browser.

## Step 4: Upload to Google Play Console
1. Sign up / log in at [https://play.google.com/console](https://play.google.com/console).
2. Create a new app → upload your `.aab` in **Testing → Closed Testing** (required for new personal developer accounts).
3. Use `https://fatihtest.github.io/Chillpix/privacy.html` as your **Privacy Policy URL**.
4. Use `icons/icon-512.png` for the Play Store app icon and `icons/screen-narrow.png` / `icons/screen-wide.png` (or real phone screenshots) in Store Listing.
