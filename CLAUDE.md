# Great Dane Auto Care app

Mobile mechanic business app for Dane Cacace (Great Dane Auto Care, Brevard County, FL). See `dev/README.md` for layout, build and deploy.

## Rules
- This repo is public and served by GitHub Pages. Never commit secrets, tokens, `.clasprc.json`, customer data or the APP_KEY. Secrets live only in Apps Script Script Properties or GitHub Actions secrets, entered by Dane.
- After changing anything in `dev/src`, run `python3 dev/src/build.py && python3 dev/src/build_app.py` and commit the rebuilt `index.html` and `sw.js` too.
- `book.html` service values must match the Google Form options exactly (form edit ID 1ZByuhjppk3Ix0IwMTbdikMdxfELQ_pjG2ZHXZat9tWw). Add the Form option before shipping a new service.
- Customer-facing estimates and invoices must keep the Florida FDACS items (F.S. 559.905 / 559.911): odometer, work performed, itemized parts and labor, no-charge items, new/used parts statement, guarantee with time and mileage, registration number, shop supplies and tire/battery fee statements, the $150 notice in capitals at 12pt or larger.
- Customer copy: short, warm, no hype. No made-up prices in marketing copy.
- Payments go through Square only via the invoice page (`i.html` + `invPay` in Code.gs); the amount is always set server-side.
- Test changes before pushing (Playwright with a mocked API is the pattern used so far).
