# Great Dane Auto Care app: how it's built

Everything here is the source for two things:

| What | Where it lives | How it updates |
|---|---|---|
| Customer pages and the phone app (`book.html`, `estimate.html`, `i.html`, `index.html`, `sw.js`) | Repo root, served by GitHub Pages | Commit to `main`; Pages publishes in about a minute |
| Job Board backend and the Google version of the Job Board | Google Apps Script project | The **Build and deploy** workflow pushes `dev/apps-script/Code.gs` and the built `Index.html` with clasp |

## Layout

- `dev/apps-script/Code.gs` - the Apps Script backend (API, invoices, estimates, payments).
- `dev/src/app.js`, `shell_css.txt`, `inspection.html` - the Job Board app source.
- `dev/src/build.py` builds `dev/apps-script/Index.html` (Google version).
- `dev/src/build_app.py` builds the phone app into the repo root: `index.html`, `sw.js`, `manifest.webmanifest`.

## Making a change

```
python3 dev/src/build.py && python3 dev/src/build_app.py
git add -A && git commit -m "..." && git push
```

Commit the rebuilt `index.html` and `sw.js` with any change to `dev/src`. The workflow fails if `index.html` is out of date.

Edit the Apps Script code here, not in the Apps Script editor: each deploy replaces the project's code with what's in this repo.

## Turning on automatic deploys (one time)

1. Turn on the Apps Script API: https://script.google.com/home/usersettings
2. On your computer (needs Node.js), run `npx @google/clasp@2.4.2 login` and sign in with the Google account that owns the Job Board.
3. Open the file it created, `.clasprc.json` in your home folder, and copy everything in it.
4. In GitHub: this repo > Settings > Secrets and variables > Actions > New repository secret. Name it `CLASPRC_JSON` and paste.

That file is a sign-in for your Google account. Keep it only in that GitHub secret; don't commit it or paste it anywhere else.

## Things that must stay in sync

- Service choices in `book.html` (`SVC`) must match the options on the Google Form exactly, or bookings with that choice fail silently.
- Secrets (APP_KEY, Square token and location, Twilio) live in Apps Script > Project Settings > Script Properties, never in code. This repo is public.
