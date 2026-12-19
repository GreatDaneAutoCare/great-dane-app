// Great Dane Auto Care - Job Board (Google Apps Script web app, bound to the Job Tracker sheet)
var SHEET_ID = '182zZDu1GoVxmydjNSCyepRVP2dFyafCyIT7IfahL8yc';
var FOLDER_ID = '1HoFgbwGE72J7bpo2vjmRiUCXigO3Hm-7'; // "Great Dane Auto Care - Inspection Reports" in Drive
var SQUARE_LINK = '';  // paste your Square payment link here, between the quotes
var TAX_RATE = 7;  // sales tax %: Florida 6% + Brevard County 1% (voters extended Brevard's 1% through Dec 31, 2036)
var CAL_SYNC = true;  // put each appointment on your Google Calendar (true / false)
var BOOK_LINK = 'https://greatdaneautocare.github.io/great-dane-app/book.html';  // your booking page (used in reminder and check-in texts)
var REVIEW_LINK = 'https://g.page/r/CUjOTGPrQJV-EBM/review';  // paste your Google review link here, between the quotes
var SQUARE_APP_ID = 'sq0idp-nLA-zZFRONoEx-NBAsV1NA';  // Square Application ID (starts with sq0idp-; sandbox ones start with sandbox-sq0idb-). Turns on card payments right on the invoice page.
var DEPOSIT_OVER = 200;  // when the parts on an estimate cost more than this, the customer pays a parts deposit right after approving (0 = never)
var TIP_CHOICES = [10, 15, 20];  // tip buttons on the invoice page, in percent ([] = no tip buttons)
var FDACS_REG = '';  // your FDACS motor vehicle repair registration number (like MV12345), shown on invoices
var GUARANTEE = '3 months or 2,500 miles, whichever comes first, labor only';  // printed on estimates and invoices
var NO_GUARANTEE = 'None. The customer supplied the parts for this job, so there is no guarantee on the parts or on the labor to install them';  // jobs with customer-supplied parts
var LABOR_RATE = 120;  // your labor rate per hour; services with labor hours are priced hours x rate + parts cost
var TAX_ON_BILL = true;  // true = sales tax (TAX_RATE) shows as its own line under the prices; false = prices include sales tax
var SHOP = { name: 'Great Dane Auto Care', legal: '', addr: '1660 Mason Terrace, Melbourne, FL 32935', phone: '321-408-0532', email: 'cacacedane@gmail.com' };  // legal: optional name line under the shop name; Florida requires the shop's name, address and phone
var EST_PAGE = 'https://greatdaneautocare.github.io/great-dane-app/estimate.html';
var LINK_BASE = 'https://greatdaneautocare.github.io/great-dane-app/';  // short links in texts: LINK_BASE + 'e?code' (estimates) and 'r?code' (reports, invoices). With your own short domain later, change only this line.
var BOOKING_EMAIL = true;  // email you when someone books through the form (true / false)
var TEXT_EMAIL = true;  // email you when a customer texts your Twilio number (true / false)

function doGet(e) {
  // The app's API deployment is open to "Anyone" so the app can reach it; only you may see the Job Board page.
  var me = Session.getEffectiveUser().getEmail(), who = Session.getActiveUser().getEmail();
  if (!who || who !== me) return ContentService.createTextOutput('Great Dane Auto Care');
  var job = String((e && e.parameter && e.parameter.job) || '').replace(/\D/g, '');
  var t = HtmlService.createTemplateFromFile('Index');
  var cfg = getConfig(); cfg.job = job;  // same settings the phone app gets
  t.cfg = JSON.stringify(cfg).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('Great Dane Auto Care')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function jobsSheet_() { return ss_().getSheetByName('Jobs'); }
// Last row with a form timestamp. Empty checkbox rows below the jobs make getLastRow() about 1,000.
function lastJobRow_(sh) {
  var n = sh.getLastRow(); if (n < 2) return 1;
  var a = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = a.length - 1; i >= 0; i--) if (a[i][0] !== '' && a[i][0] != null) return i + 2;
  return 1;
}
function fmt_(d, tz) {
  return d instanceof Date ? Utilities.formatDate(d, tz, 'M/d/yyyy H:mm:ss') : String(d == null ? '' : d);
}

// Columns are found by header name, so adding a form question never breaks anything.
var H = {ts:'Timestamp',svc:'SERVICE MENU',name:'Your First and Last Name',phone:'Phone number',loc:'Where should we meet you?',
  vin:'VIN',year:'Year',make:'Make',model:'Model',when:'What day and time work best?',notes:'Anything else we should know?',
  status:'Status',quote:'Quote ($)',texted:'Texted \u2713',paid:'Amount Paid ($)',parts:'Parts Cost ($)',jnotes:'Notes',
  done:'Done \u2713',override:'Quote Override ($)',msg:'Text message',insp:'Inspection status',report:'Inspection link',jobNo:'Job #'};

// Form questions get reworded, so a few columns accept other names, and only the timestamp and name are required to list jobs.
var H_ALT = { notes: ['Any other concerns we should know?', 'Anything else we should know?'] };
var H_REQ = { ts: 1, name: 1 };
function cols_(sh) {
  var hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); }), c = {};
  Object.keys(H).forEach(function (k) {
    var i = -1;
    [H[k]].concat(H_ALT[k] || []).some(function (n) { i = hdr.indexOf(n); return i >= 0; });
    if (i < 0 && k === 'notes') hdr.some(function (h, j) { if (/concern|anything else/i.test(h)) { i = j; return true; } return false; });
    if (i < 0 && H_REQ[k]) throw new Error('Missing column in Jobs tab: ' + H[k]);
    c[k] = i + 1;  // 0 when the column is missing
  });
  c.own = hdr.indexOf('Do you have your own parts?') + 1; // optional column (0 if absent)
  c.there = 0; hdr.some(function (h, j) { if (/be there|be home/i.test(h)) { c.there = j + 1; return true; } return false; }); // optional: will they be there?
  c.ok = 0; hdr.some(function (h, j) { if (/consent/i.test(h)) { c.ok = j + 1; return true; } return false; }); // OK to text them
  return c;
}
function col_(c, k) {  // a column the app writes to or needs for this action
  if (!c[k]) throw new Error('Missing column in Jobs tab: ' + H[k] + '. Put that header back in row 1.');
  return c[k];
}

function getJobs() {
  var sh = jobsSheet_(), n = lastJobRow_(sh);
  if (n < 2) return [];
  var c = cols_(sh), tz = ss_().getSpreadsheetTimeZone();
  var v = sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
  var g = function (r, k) { return r[c[k] - 1]; }, out = [];
  v.forEach(function (r, i) {
    if (!g(r, 'name')) return;
    out.push({
      row: i + 2, ts: fmt_(g(r, 'ts'), tz), svc: String(g(r, 'svc') || ''), name: String(g(r, 'name')), phone: fmtPh_(g(r, 'phone')),
      loc: String(g(r, 'loc') || ''), vin: String(g(r, 'vin') || ''), year: String(g(r, 'year') || ''), make: String(g(r, 'make') || ''),
      model: String(g(r, 'model') || ''), when: fmt_(g(r, 'when'), tz), notes: String(g(r, 'notes') || ''), status: String(g(r, 'status') || ''),
      quote: g(r, 'quote'), texted: g(r, 'texted') === true, paid: g(r, 'paid'), parts: g(r, 'parts'), jnotes: String(g(r, 'jnotes') || ''),
      done: g(r, 'done') === true, override: g(r, 'override'), msg: String(g(r, 'msg') || ''), insp: String(g(r, 'insp') || ''),
      report: String(g(r, 'report') || ''), jobNo: String(g(r, 'jobNo') || ''),
      own: c.own ? String(r[c.own - 1] || '') : '', there: c.there ? String(r[c.there - 1] || '') : '', ok: c.ok ? String(r[c.ok - 1] || '') : ''
    });
  });
  var ap = apptMap_(), em = estMap_(), im = invMap_();
  try { addrFill_(out); } catch (e) { /* address lookup is a convenience; never block the job list */ }
  try { vehFill_(sh, c, out); } catch (e) { /* VIN lookup is a convenience too */ }
  var lm = null;
  try { lm = linkMap_(); } catch (e) { /* short links are a convenience */ }
  out.forEach(function (j) { var a = ap[j.ts]; if (a) { j.appt = a.start; j.dur = a.dur; } if (em[j.ts]) j.est = em[j.ts]; if (em[j.ts + '|rec']) j.rest = em[j.ts + '|rec']; if (im[j.ts]) j.inv = im[j.ts];
    if (lm) { if (j.report) j.report = shortUrl_(j.report, lm); if (j.inv && j.inv.url) j.inv.url = shortUrl_(j.inv.url, lm); } });
  return out.reverse();
}

function guard_(sh, row, ts) {
  var cur = fmt_(sh.getRange(row, 1).getValue(), ss_().getSpreadsheetTimeZone());
  if (cur !== ts) throw new Error('The sheet changed. Reload the page.');
}

function num_(x) { return x === '' || x == null ? '' : Number(x); }

function saveJob(row, ts, f) {
  var sh = jobsSheet_(), c = cols_(sh);
  guard_(sh, row, ts);
  if ('override' in f) sh.getRange(row, col_(c, 'override')).setValue(num_(f.override));
  if ('texted' in f) sh.getRange(row, col_(c, 'texted')).setValue(!!f.texted);
  if ('done' in f) sh.getRange(row, col_(c, 'done')).setValue(!!f.done);
  if ('paid' in f) sh.getRange(row, col_(c, 'paid')).setValue(num_(f.paid));
  if ('parts' in f) sh.getRange(row, col_(c, 'parts')).setValue(num_(f.parts));
  if ('jnotes' in f) sh.getRange(row, col_(c, 'jnotes')).setValue(String(f.jnotes || ''));
  if (f.cust) custSave_(sh, c, row, f.cust);
  SpreadsheetApp.flush();
  return getJobs().filter(function (j) { return j.row === row; })[0];
}


// One hidden sheet per kind of saved data (inspection, quote, parts, messages), one row per job keyed by the form timestamp.
function blobSheet_(name, label) {
  var s = ss_().getSheetByName(name);
  if (!s) {
    s = ss_().insertSheet(name);
    s.getRange('A:A').setNumberFormat('@');
    s.appendRow(['Form timestamp', 'Updated', label + ' data']);
    s.hideSheet();
  }
  return s;
}
function blobGet_(s, ts) { var r = findIns_(s, ts); return r ? String(s.getRange(r, 3).getValue()) : null; }
function blobPut_(s, ts, json, r) {
  r = r || findIns_(s, ts) || Math.max(s.getLastRow(), 1) + 1;
  s.getRange(r, 1).setNumberFormat('@').setValue(String(ts));
  s.getRange(r, 2, 1, 2).setValues([[new Date(), json]]);
  return true;
}
// ---------- full addresses: what the customer typed, looked up once with Google Maps and cached ----------
// Hidden sheet "Addresses": typed text (key) | updated | full address | status (ok = sure, check = best guess, none = not found)
function addrSheet_() {
  var s = ss_().getSheetByName('Addresses');
  if (!s) { s = ss_().insertSheet('Addresses'); s.getRange('A:A').setNumberFormat('@'); s.appendRow(['Customer typed', 'Updated', 'Full address', 'Status']); s.hideSheet(); }
  return s;
}
function addrKey_(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function addrMap_(s) {
  s = s || addrSheet_(); var n = s.getLastRow(), m = {};
  if (n > 1) s.getRange(2, 1, n - 1, 4).getValues().forEach(function (r, i) { m[addrKey_(r[0])] = { full: String(r[2] || ''), st: String(r[3] || ''), row: i + 2 }; });
  return m;
}
// Brevard County bias; only Florida results with a street or a place count.
function geocode_(typed) {
  var q = String(typed || '').trim();
  if (!/\b(fl|florida)\b/i.test(q) && !/\b3\d{4}\b/.test(q)) q += ', Brevard County, FL';
  var r = Maps.newGeocoder().setRegion('us').setBounds(27.82, -80.99, 28.79, -80.45).geocode(q);
  if (!r || r.status !== 'OK' || !r.results || !r.results.length) return { full: '', st: 'none' };
  var x = r.results[0], has = function (t) { return x.types.indexOf(t) >= 0; };
  var fl = x.address_components.some(function (c) { return c.short_name === 'FL' && c.types.indexOf('administrative_area_level_1') >= 0; });
  var exact = has('street_address') || has('premise') || has('subpremise') || has('establishment') || has('point_of_interest');
  if (!fl || !(exact || has('route') || has('intersection'))) return { full: '', st: 'none' };
  return { full: String(x.formatted_address).replace(/, USA$/, ''), st: exact && !x.partial_match ? 'ok' : 'check' };
}
function addrFill_(jobs) {
  var s = addrSheet_(), m = addrMap_(s), left = 6;
  jobs.forEach(function (j) {
    var k = addrKey_(j.loc); if (!k) return;
    if (!m[k] && left > 0) {
      left--;
      var g; try { g = geocode_(j.loc); } catch (e) { left = 0; return; }
      s.appendRow([String(j.loc).trim(), new Date(), g.full, g.st]); m[k] = g;
    }
    var a = m[k]; if (!a || !a.full) return;
    if (a.st === 'ok') { if (addrKey_(a.full) !== k) { j.locIn = j.loc; j.loc = a.full; } }
    else if (a.st === 'check') j.locGuess = a.full;
  });
}
// The booking form asks only for the VIN; fill Year / Make / Model on the job row from it (a few per call).
function vehFill_(sh, c, jobs) {
  if (!c.year || !c.make || !c.model) return;
  var left = 4, tc = function (s) { s = String(s || ''); return /^[A-Z0-9 -]+$/.test(s) && s.length > 3 ? s.toLowerCase().replace(/\b[a-z]/g, function (x) { return x.toUpperCase(); }) : s; };
  jobs.forEach(function (j) {
    if (left <= 0 || (j.year && j.make && j.model)) return;
    // No VIN yet: the booking page sends "2019 Honda Civic (no VIN yet)" in the VIN box instead.
    var ym = String(j.vin || '').trim().match(/^((?:19|20)\d\d)\s+(\S+)\s+(.+?)\s*(?:\(no VIN yet\))?$/i);
    if (ym && String(j.vin).replace(/[^A-Za-z0-9]/g, '').length !== 17) {
      j.year = j.year || ym[1]; j.make = j.make || ym[2]; j.model = j.model || ym[3];
      sh.getRange(j.row, c.year).setValue(j.year); sh.getRange(j.row, c.make).setValue(j.make); sh.getRange(j.row, c.model).setValue(j.model);
      return;
    }
    var v = String(j.vin || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length !== 17) return;
    left--;
    var d; try { d = decodeVin(v); } catch (e) { left = 0; return; }
    if (!d.year && !d.make) return;
    j.year = j.year || d.year; j.make = j.make || tc(d.make); j.model = j.model || d.model;
    sh.getRange(j.row, c.year).setValue(j.year); sh.getRange(j.row, c.make).setValue(j.make); sh.getRange(j.row, c.model).setValue(j.model);
  });
}
// Full address for a typed one, if it has been confirmed; otherwise what they typed.
function addrOf_(typed) { try { var a = addrMap_()[addrKey_(typed)]; return a && a.st === 'ok' && a.full ? a.full : String(typed || ''); } catch (e) { return String(typed || ''); } }
// Dane taps "Use this address" on a best guess, or corrects one by hand.
function saveAddr(typed, full) {
  var k = addrKey_(typed); if (!k) throw new Error('No address on this job.');
  full = String(full || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  var s = addrSheet_(), a = addrMap_(s)[k], r = a ? a.row : Math.max(s.getLastRow(), 1) + 1;
  s.getRange(r, 1).setNumberFormat('@').setValue(String(typed).trim());
  s.getRange(r, 2, 1, 3).setValues([[new Date(), full, full ? 'ok' : 'none']]);
  return { loc: full || String(typed), locIn: full && addrKey_(full) !== k ? String(typed) : '' };
}
function insSheet_() { return blobSheet_('Inspections', 'Inspection'); }
function quoteSheet_() { return blobSheet_('Quotes', 'Quote'); }
function partsSheet_() { return blobSheet_('Parts', 'Parts'); }
function msgSheet_() { return blobSheet_('Messages', 'Messages'); }

function findIns_(s, ts) {
  var n = s.getLastRow();
  if (n < 2) return 0;
  var k = s.getRange(2, 1, n - 1, 1).getValues(), tz = '';
  for (var i = 0; i < k.length; i++) {
    var v = k[i][0];
    if (v instanceof Date) { tz = tz || ss_().getSpreadsheetTimeZone(); v = fmt_(v, tz); }  // a key Sheets turned into a date
    if (String(v) === String(ts)) return i + 2;
  }
  return 0;
}

function getInspection(ts) { return blobGet_(insSheet_(), ts); }

function saveInspection(ts, json) { return blobPut_(insSheet_(), ts, json); }

function savePhoto(b64, name) {
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', name);
  return DriveApp.getFolderById(FOLDER_ID).createFile(blob).getId();
}

function getPhoto(id) {
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes());
}

function uploadReport(row, ts, b64, name, summary) {
  var sh = jobsSheet_();
  guard_(sh, row, ts);
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', name);
  var file = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = file.getUrl();
  var c = cols_(sh);
  sh.getRange(row, col_(c, 'insp')).setValue(summary);
  sh.getRange(row, col_(c, 'report')).setValue(url);
  try { return shortUrl_(url); } catch (e) { return url; }
}


// ---------- Price list and quotes ----------
var PRICE_SEED = [
  ['Oil change, conventional (includes disposal)', 60, 'Service'],
  ['Oil change, synthetic', 100, 'Service'],
  ['Tire rotation', 30, 'Service'],
  ['Battery replacement', 190, 'Service'],
  ['Brake pads and rotors (per axle)', 365, 'Service'],
  ['Parts', '', 'Parts'],
  ['Labor (per hour)', '', 'Labor']
];

function priceSheet_() {
  var s = ss_().getSheetByName('Price List');
  if (!s) {
    s = ss_().insertSheet('Price List');
    s.appendRow(['Service', 'Price', 'Type']);
    s.getRange(2, 1, PRICE_SEED.length, 3).setValues(PRICE_SEED);
    s.setFrozenRows(1);
    s.getRange('A1:C1').setFontWeight('bold');
    s.setColumnWidth(1, 320);
  }
  return s;
}

function getPriceList() {
  var s = priceSheet_(), n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, 5).getValues()
    .filter(function (r) { return String(r[0]).trim() !== ''; })
    .map(function (r) { return { n: String(r[0]).trim(), p: r[1] === '' ? '' : Number(r[1]), t: String(r[2] || 'Service'), h: Number(r[3]) > 0 ? Number(r[3]) : '', i: String(r[4] || '').trim() }; });
}

function savePriceList(items) {
  var s = priceSheet_(), n = s.getLastRow();
  if (String(s.getRange(1, 4).getValue()) !== 'Labor hrs') s.getRange(1, 4).setValue('Labor hrs');
  if (String(s.getRange(1, 5).getValue()) !== 'Includes') s.getRange(1, 5).setValue('Includes').setFontWeight('bold');
  if (n > 1) s.getRange(2, 1, n - 1, 5).clearContent();
  var rows = (items || []).filter(function (x) { return String(x.n || '').trim() !== ''; })
    .map(function (x) { var h = Number(x.h) > 0 ? Number(x.h) : ''; return [String(x.n).trim(), h || x.p === '' || x.p == null ? '' : Number(x.p), String(x.t || 'Service'), h, String(x.i || '').slice(0, 1000)]; });
  if (rows.length) s.getRange(2, 1, rows.length, 5).setValues(rows);
  return getPriceList();
}


function getQuote(ts) { return blobGet_(quoteSheet_(), ts); }

function saveQuote(row, ts, json) {
  var sh = jobsSheet_(), c = cols_(sh);
  guard_(sh, row, ts);
  var q = JSON.parse(json), total = 0, oa = null;
  if ((q.lines || []).some(function (l) { return l.opt; })) oa = optApproved_(ts) || [];
  (q.lines || []).forEach(function (l) { if (l.opt && oa.indexOf(cleanLine_(l.n)) < 0) return; total += (Number(l.p) || 0) * (Number(l.q) || 1); });
  blobPut_(quoteSheet_(), ts, json);
  sh.getRange(row, col_(c, 'override')).setValue(total);
  SpreadsheetApp.flush();
  return getJobs().filter(function (j) { return j.row === row; })[0];
}


function getParts(ts) { return blobGet_(partsSheet_(), ts); }

function saveParts(ts, json) { return blobPut_(partsSheet_(), ts, json); }

// Free U.S. government VIN decoder (NHTSA vPIC). No key needed.
function decodeVin(vin) {
  vin = String(vin || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (vin.length !== 17) throw new Error('This job has no valid 17-character VIN.');
  var res = UrlFetchApp.fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/' + vin + '?format=json', { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('The VIN lookup site did not answer. Try again in a minute.');
  var r = (JSON.parse(res.getContentText()).Results || [])[0] || {};
  var t = function (k) { return String(r[k] || '').trim(); };
  return {
    vin: vin, year: t('ModelYear'), make: t('Make'), model: t('Model'), trim: t('Trim'), series: t('Series'),
    engineModel: t('EngineModel'), disp: t('DisplacementL'), cyl: t('EngineCylinders'), turbo: t('Turbo'), fuel: t('FuelTypePrimary'),
    hp: t('EngineHP'), drive: t('DriveType'), trans: t('TransmissionStyle'), body: t('BodyClass'), err: t('ErrorText')
  };
}


// ---------- ARI Labor Guides (labor-guides.com) ----------
// Labor time for one job on this vehicle. Needs LABOR_GUIDES_KEY in Script Properties (made in the ARI Labor app, API dashboard).
// Each lookup uses ARI Labor credits; answers are kept for 6 hours so the same lookup is not paid twice.
var LG_API = 'https://us-central1-labor-guides.cloudfunctions.net/publicApi/v1';
function lgKey_() { return String(PropertiesService.getScriptProperties().getProperty('LABOR_GUIDES_KEY') || '').trim(); }
function lgReady_() { return !!lgKey_(); }
function lgCategory_(job) {
  var t = String(job).toLowerCase(), m = [[/brake|rotor|caliper/, 'Brakes'], [/timing|water pump|valve cover|spark|coil|gasket|seal|engine|plenum|throttle|belt|pulley|tensioner/, 'Engine'],
    [/radiator|thermostat|coolant|hose/, 'Cooling System'], [/strut|shock|coilover|sway|control arm|ball joint|bushing/, 'Suspension'], [/tie rod|steering|rack/, 'Steering'],
    [/bearing|hub|axle|cv|differential|transfer/, 'Drivetrain'], [/starter|alternator|battery|bulb|light|electrical|sensor/, 'Electrical'],
    [/transmission|clutch/, 'Transmission'], [/oil|filter|wiper|rotation|fluid|flush|tune/, 'Maintenance'], [/a\/c|ac |compressor|condenser|heater/, 'Heating and A/C']];
  for (var i = 0; i < m.length; i++) if (m[i][0].test(t)) return m[i][1];
  return 'General Repair';
}
function lgVehicle_(row) {
  var sh = jobsSheet_(), c = cols_(sh), v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0], g = function (k) { return c[k] ? String(v[c[k] - 1] || '').trim() : ''; };
  var out = { vehicleYear: Number(g('year')) || 0, vehicleMake: g('make'), vehicleModel: g('model'), vehicleType: 'Car' }, d = null, vin = g('vin').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (vin.length === 17) {
    var cache = CacheService.getScriptCache(), hit = cache.get('vin_' + vin);
    try { d = hit ? JSON.parse(hit) : decodeVin(vin); if (!hit) cache.put('vin_' + vin, JSON.stringify(d), 21600); } catch (e) { d = null; }
  }
  if (d) {
    if (!out.vehicleYear) out.vehicleYear = Number(d.year) || 0; if (!out.vehicleMake) out.vehicleMake = d.make; if (!out.vehicleModel) out.vehicleModel = d.model;
    var eng = [d.disp ? Number(d.disp).toFixed(1) + 'L' : '', d.cyl ? (Number(d.cyl) > 4 ? 'V' : 'I') + d.cyl : '', /yes/i.test(d.turbo) ? 'Turbo' : ''].filter(String).join(' ');
    if (eng) out.vehicleEngine = eng; if (d.trim) out.vehicleTrim = d.trim; if (d.drive) out.vehicleDrivetrain = d.drive; if (d.trans) out.vehicleTransmission = d.trans; if (d.body) out.vehicleBodyStyle = d.body;
    var b = String(d.body || '').toLowerCase();
    out.vehicleType = /pickup/.test(b) ? 'Truck' : /sport utility|suv/.test(b) ? 'SUV' : /van/.test(b) ? 'Van' : 'Car';
  }
  if (!out.vehicleYear || !out.vehicleMake || !out.vehicleModel) throw new Error('Add the vehicle first (VIN, or year, make and model) so the guide knows what to look up.');
  return out;
}
function laborLookup(row, ts, o) {
  o = o || {}; var sh = jobsSheet_(); guard_(sh, row, ts);
  var key = lgKey_(); if (!key) throw new Error('The labor guide is not connected yet. Add LABOR_GUIDES_KEY in Script Properties.');
  var job = cleanLine_(o.job || '').slice(0, 120); if (!job) throw new Error('Name the job on this line first.');
  var veh = lgVehicle_(row), miles = Number(String(o.miles || '').replace(/[^0-9]/g, '')) || 0;
  var body = Object.assign({}, veh, { serviceCategory: lgCategory_(job), serviceName: job, serviceDescription: String(o.desc || ('Replace or repair: ' + job)).slice(0, 300), skillLevel: 'Professional' });
  if (miles) body.vehicleMileage = miles;
  var ck = 'lg_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(body))), cache = CacheService.getScriptCache(), hit = !o.fresh && cache.get(ck);
  if (hit) return JSON.parse(hit);
  var res = UrlFetchApp.fetch(LG_API + '/parts-and-labor', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': key }, payload: JSON.stringify(body) });
  var code = res.getResponseCode(), j = {}; try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (code === 401) throw new Error('The labor guide key was not accepted. Make a new key in the ARI Labor app and update LABOR_GUIDES_KEY.');
  if (code === 402) throw new Error('Out of ARI Labor credits. Buy more in the ARI Labor app, then try again.');
  if (code === 429) throw new Error('Too many lookups at once. Wait a minute and try again.');
  if (code !== 200) throw new Error('The labor guide did not answer (' + code + (j.message ? ': ' + String(j.message).slice(0, 120) : '') + ').');
  var out = lgParse_(j); out.veh = [veh.vehicleYear, veh.vehicleMake, veh.vehicleModel, veh.vehicleEngine || ''].join(' ').trim();
  cache.put(ck, JSON.stringify(out), 21600);
  return out;
}
// The answer's exact shape is not published, so find the labor time wherever it is.
function lgParse_(j) {
  var hits = [], notes = [], parts = [];
  (function walk(x, path, d) {
    if (d > 8 || x == null) return;
    if (Array.isArray(x)) { x.forEach(function (y, i) { walk(y, path + '[' + i + ']', d + 1); }); return; }
    if (typeof x === 'object') { Object.keys(x).forEach(function (k) {
      var v = x[k], kp = path ? path + '.' + k : k;
      if (/(labou?r|book|flat).*(hour|hrs|time)|^(hours|laborhours|estimatedhours|time_?hours)$/i.test(k) || (/^(time|hours|duration|estimate)$/i.test(k) && /labou?r/i.test(path))) {
        var n = typeof v === 'number' ? v : (typeof v === 'string' && /^\s*\d+(\.\d+)?\s*(h|hr|hrs|hours)?\s*$/i.test(v) ? parseFloat(v) : (v && typeof v === 'object' && !Array.isArray(v) ? Number(v.min != null && v.max != null ? (Number(v.min) + Number(v.max)) / 2 : v.value != null ? v.value : NaN) : NaN));
        if (isFinite(n) && n > 0 && n < 60) hits.push({ k: kp, h: Math.round(n * 10) / 10, range: v && typeof v === 'object' && v.min != null ? [Number(v.min), Number(v.max)] : null });
      }
      if (/note|tip|summary|description/i.test(k) && typeof v === 'string' && v.length > 8 && notes.length < 3) notes.push(v.slice(0, 220));
      if (/^(name|partname|part)$/i.test(k) && typeof v === 'string' && /part/i.test(path) && parts.length < 8) parts.push(v.slice(0, 80));
      walk(v, kp, d + 1);
    }); }
  })(j, '', 0);
  var best = hits.filter(function (h) { return !/min|max|low|high/i.test(h.k.split('.').pop()); })[0] || hits[0] || null;
  return { hours: best ? best.h : null, range: best && best.range ? best.range : null, field: best ? best.k : '', notes: notes, parts: parts, raw: JSON.stringify(j).slice(0, 3000) };
}

function getMsgs(ts) { return blobGet_(msgSheet_(), ts); }

function saveMsgs(ts, json) {
  var s = msgSheet_(), r = findIns_(s, ts);
  // Texts sent or received through Twilio are the real record: keep any the app did not know about yet.
  if (r) {
    try {
      var cur = JSON.parse(String(s.getRange(r, 3).getValue()) || '{}'), inc = JSON.parse(json || '{}');
      inc.log = Array.isArray(inc.log) ? inc.log : [];
      var have = {}; inc.log.forEach(function (e) { if (e && e.id) have[e.id] = 1; });
      var add = (Array.isArray(cur.log) ? cur.log : []).filter(function (e) { return e && e.id && !have[e.id]; });
      if (add.length) { inc.log = inc.log.concat(add).sort(function (a, b) { return String(a.t) < String(b.t) ? -1 : 1; }); json = JSON.stringify(inc); }
    } catch (err) {}
  }
  return blobPut_(s, ts, json, r);
}

// Receipt photos go in a private "Receipts" folder inside your Job Board Drive folder.
function saveReceiptPhoto(b64, name) {
  var parent = DriveApp.getFolderById(FOLDER_ID), it = parent.getFoldersByName('Receipts');
  var folder = it.hasNext() ? it.next() : parent.createFolder('Receipts');
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', name));
  return { id: file.getId(), url: file.getUrl() };
}

// Keeps one visible "Receipts" sheet (for your books) in step with each job's receipts.
function saveReceipts(ts, jobNo, customer, json) {
  var ss = ss_(), sh = ss.getSheetByName('Receipts');
  if (!sh) {
    sh = ss.insertSheet('Receipts');
    sh.appendRow(['Date', 'Job #', 'Customer', 'Store', 'Amount ($)', 'Receipt #', 'Photo', 'Form timestamp']);
    sh.setFrozenRows(1);
    sh.getRange('H:H').setNumberFormat('@');
    sh.getRange('A:A').setNumberFormat('@');
  }
  var last = sh.getLastRow();
  if (last > 1) {
    var keys = sh.getRange(2, 8, last - 1, 1).getValues();
    for (var i = keys.length - 1; i >= 0; i--) if (String(keys[i][0]) === String(ts)) sh.deleteRow(i + 2);
  }
  var list = JSON.parse(json || '[]'), rows = [];
  list.forEach(function (r) {
    if (!(r.store || r.amt || r.no || r.url)) return;
    rows.push([String(r.date || ''), String(jobNo || ''), String(customer || ''), String(r.store || ''),
      r.amt === '' || r.amt == null ? '' : Number(r.amt), String(r.no || ''), String(r.url || ''), String(ts)]);
  });
  if (rows.length) {
    var start = sh.getLastRow() + 1;
    sh.getRange(start, 1, rows.length, 8).setValues(rows);
    sh.getRange(start, 8, rows.length, 1).setNumberFormat('@').setValues(rows.map(function (r) { return [r[7]]; }));
  }
  return true;
}

// ---------- Square pay links (exact amount per job) ----------
// Setup (one time): Apps Script > Project Settings (gear) > Script properties > Add:
//   SQUARE_TOKEN     = your Square access token (Square Developer Dashboard > your app > Credentials)
//   SQUARE_LOCATION  = your Square location ID (Developer Dashboard > Locations)
//   SQUARE_ENV       = sandbox   (optional: only while testing with a sandbox token; delete it for real payments)
//   SQUARE_TIPS      = off       (optional: turns off the tip screen; tips are on unless this says off)
// The token stays in Script properties, not in this code, so it never shows on the Job Board or in the sheet.
function payLinkSheet_() {
  var s = ss_().getSheetByName('PayLinks');
  if (!s) {
    s = ss_().insertSheet('PayLinks');
    s.getRange('A:A').setNumberFormat('@');
    s.appendRow(['Form timestamp', 'Created', 'Job #', 'Amount', 'Pay link', 'Link ID']);
    s.hideSheet();
  }
  return s;
}

function getPayLink(ts) {
  var s = payLinkSheet_(), r = findIns_(s, ts);
  if (!r) return null;
  var v = s.getRange(r, 1, 1, 6).getValues()[0];
  return { amt: Number(v[3]), url: String(v[4] || '') };
}

function makePayLink(row, ts, amount, jobNo, name) {
  var sh = jobsSheet_();
  guard_(sh, row, ts);
  var p = PropertiesService.getScriptProperties();
  var token = String(p.getProperty('SQUARE_TOKEN') || '').trim();
  var loc = String(p.getProperty('SQUARE_LOCATION') || '').trim();
  if (!token || !loc) throw new Error('Square is not set up yet. Add SQUARE_TOKEN and SQUARE_LOCATION in Apps Script > Project Settings > Script properties.');
  var cents = Math.round(Number(amount) * 100);
  if (!(cents > 0)) throw new Error('Enter an amount first.');
  var host = String(p.getProperty('SQUARE_ENV') || '').trim().toLowerCase() === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';
  var title = 'Great Dane Auto Care - Service';
  var body = {
    idempotency_key: Utilities.getUuid(),
    quick_pay: { name: title, price_money: { amount: cents, currency: 'USD' }, location_id: loc },
    checkout_options: { allow_tipping: String(p.getProperty('SQUARE_TIPS') || '').trim().toLowerCase() !== 'off' }
  };
  var res = UrlFetchApp.fetch(host + '/v2/online-checkout/payment-links', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'Authorization': 'Bearer ' + token, 'Square-Version': '2024-10-17' },
    payload: JSON.stringify(body)
  });
  var code = res.getResponseCode(), j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (code < 200 || code >= 300 || !j.payment_link) {
    var er = (j.errors && j.errors[0]) || {};
    throw new Error('Square said: ' + (er.detail || er.code || ('HTTP ' + code)));
  }
  var url = j.payment_link.url || j.payment_link.long_url;
  var s = payLinkSheet_(), r = findIns_(s, ts);
  if (!r) r = Math.max(s.getLastRow(), 1) + 1;
  s.getRange(r, 1).setNumberFormat('@').setValue(String(ts));
  s.getRange(r, 2, 1, 7).setValues([[new Date(), jobNo || '', cents / 100, url, j.payment_link.id || '', '', '']]);
  return { amt: cents / 100, url: url };
}

// Shares only inspection photos from your Job Board folder, view-only, so a recommendation text can link to them.
function photoLinks(ids) {
  var out = {};
  (ids || []).slice(0, 20).forEach(function (id) {
    try {
      var f = DriveApp.getFileById(String(id)), ok = false, it = f.getParents();
      while (it.hasNext()) if (it.next().getId() === FOLDER_ID) ok = true;
      if (!ok) return;
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      out[id] = 'https://drive.google.com/file/d/' + f.getId() + '/view';
    } catch (e) {}
  });
  return out;
}

// ---------- App API (for the installable Great Dane app) ----------
// Setup (one time): Project Settings > Script properties > add APP_KEY = a long passphrase only you know.
// Then Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone. Paste that URL and
// your APP_KEY into the app's first-launch screen. Every call must carry the key, or it is refused.
function apiFns_() {
  return { getJobs: getJobs, addJob: addJob, saveJob: saveJob, getQuote: getQuote, saveQuote: saveQuote, getParts: getParts, saveParts: saveParts, getInspection: getInspection, saveInspection: saveInspection, savePhoto: savePhoto, getPhoto: getPhoto, uploadReport: uploadReport, getPriceList: getPriceList, savePriceList: savePriceList, decodeVin: decodeVin, getMsgs: getMsgs, saveMsgs: saveMsgs, saveReceiptPhoto: saveReceiptPhoto, saveReceipts: saveReceipts, getPayLink: getPayLink, makePayLink: makePayLink, getConfig: getConfig, saveAppt: saveAppt, getAllParts: getAllParts, sendText: sendText, getInbox: getInbox, checkPaid: checkPaid, makeEstimate: makeEstimate, laborLookup: laborLookup, aiSuggest: aiSuggest, makeInvoice: makeInvoice, saveAddr: saveAddr };
}

// ---------- While you're in there: add-on suggestions for a quote ----------
// Built-in list works with no setup. With an Anthropic API key in Script Properties (ANTHROPIC_KEY), Claude looks at
// the exact vehicle, mileage and planned work instead. Suggestions never carry prices: the app prices them from the price list.
var AI_MODEL = 'claude-sonnet-5-5';
var ADDON_RULES = [
  [/timing belt/i, [['Water pump', 'Driven by the timing belt on most engines. Same labor, so replace it now.', 'do'],
    ['Timing belt tensioner', 'Wears out with the belt. A weak tensioner lets the new belt slip or jump teeth.', 'do'],
    ['Timing belt idler pulley', 'Its bearing wears with the belt. A seized pulley can shred the new belt.', 'do'],
    ['Camshaft seals', 'Already exposed. A leaking seal soaks the new belt in oil.', 'suggest'], ['Crankshaft front seal', 'Already exposed. A leaking seal soaks the new belt in oil.', 'suggest'],
    ['Serpentine (drive) belt', 'Comes off to reach the timing belt, so it costs only the part.', 'suggest'],
    ['Thermostat', 'Coolant is drained anyway.', 'suggest'],
    ['Coolant flush', 'Refill with fresh coolant after the water pump.', 'do']]],
  [/timing chain/i, [['Timing chain guides', 'Wear with the chain and cause the rattle.', 'do'], ['Timing chain tensioner', 'A weak tensioner lets the chain slap and rattle.', 'do'], ['Water pump (if chain-driven)', 'Same teardown on many engines.', 'suggest'], ['Front cover gasket', 'Single-use once the cover comes off.', 'do'], ['Crankshaft front seal', 'Already exposed. Cheap to replace now.', 'suggest'], ['Oil change', 'Fresh oil after chain work.', 'do']]],
  [/water pump/i, [['Thermostat', 'Same drain and refill, small part.', 'suggest'], ['Coolant flush', 'Refill with fresh coolant.', 'do'], ['Serpentine (drive) belt', 'Often removed for the job.', 'check'], ['Upper radiator hose', 'Check for a soft or swollen hose while the system is open.', 'check'], ['Lower radiator hose', 'Check for a soft or swollen hose while the system is open.', 'check']]],
  [/radiator/i, [['Thermostat', 'Coolant is drained anyway.', 'suggest'], ['Upper radiator hose', 'Old hoses often fail soon after a new radiator.', 'suggest'], ['Lower radiator hose', 'Old hoses often fail soon after a new radiator.', 'suggest'], ['Coolant flush', 'Fresh coolant in the new radiator.', 'do'], ['Radiator cap', 'Cheap, and a weak cap causes overheating.', 'suggest']]],
  [/brake pad|rotor/i, [['Brake fluid flush', 'Fluid absorbs water over time. Check it while you are on the brakes.', 'check'], ['Caliper slide pin service', 'Clean and grease so the new pads wear evenly.', 'do'], ['Brake hardware kit', 'New clips and springs stop squeaks.', 'suggest'], ['Rotors', 'Measure. Worn or warped rotors cause pulsing with new pads.', 'check']]],
  [/spark plug|ignition coil/i, [['Ignition coils', 'Check boots and coils while they are out. Oil in the plug wells means a leaking valve cover or tube seals.', 'check'], ['Valve cover gasket', 'If the plug wells have oil, fix the leak now.', 'check'], ['Air filter', 'Quick check while under the hood.', 'check']]],
  [/strut|coilover|shock/i, [['Strut mounts', 'Worn mounts clunk and wear the new struts.', 'suggest'], ['Strut bearings', 'A worn bearing makes the steering bind or pop.', 'check'], ['Sway bar links', 'Often disconnected for the job and worn on older cars.', 'check'], ['Wheel alignment', 'Needed after front strut replacement.', 'do']]],
  [/tie rod|control arm|ball joint/i, [['Wheel alignment', 'Needed after steering or suspension parts.', 'do'], ['Sway bar links', 'Check while the suspension is apart.', 'check'], ['Inner tie rod', 'Check for play while the suspension is apart.', 'check'], ['Outer tie rod', 'Check for play while the suspension is apart.', 'check']]],
  [/wheel bearing|hub/i, [['Wheel alignment', 'Recommended if suspension bolts were loosened.', 'check'], ['Brake pads', 'Already apart, inspect them.', 'check'], ['Brake rotors', 'Already apart, inspect them.', 'check']]],
  [/valve cover/i, [['Spark plugs', 'Easy to reach with the cover off on many engines.', 'suggest'], ['Spark plug tube seals', 'Leak into the plug wells if left old.', 'do'], ['PCV valve', 'A stuck PCV pushes oil past gaskets.', 'suggest']]],
  [/alternator/i, [['Battery test', 'A weak battery can wear out a new alternator.', 'do'], ['Serpentine (drive) belt', 'Comes off anyway.', 'suggest'], ['Drive belt tensioner', 'Check for noise or wobble.', 'check']]],
  [/starter/i, [['Battery test', 'A weak battery can make a starter seem bad.', 'do'], ['Battery cable ends', 'Corroded cables cause slow cranking.', 'check']]],
  [/serpentine|drive belt/i, [['Drive belt tensioner', 'A weak tensioner lets the new belt slip and squeal.', 'check'], ['Drive belt idler pulley', 'A worn bearing squeals and wears the new belt.', 'check']]],
  [/oil change/i, [['Engine air filter', 'Check it while under the hood.', 'check'], ['Cabin air filter', 'Often overdue.', 'check'], ['Wiper blades', 'Quick check.', 'check'], ['Tire rotation', 'Usually due with the oil.', 'suggest']]]
];
function aiReady_() { return !!String(PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY') || '').trim(); }
function aiSuggest(row, ts, o) {
  o = o || {}; var fresh = !!o.fresh;
  var sh = jobsSheet_(); guard_(sh, row, ts);
  var c = cols_(sh), v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0], g = function (k) { return c[k] ? v[c[k] - 1] : ''; };
  var q = {}, x = {}; try { q = JSON.parse(getQuote(ts) || '{}'); } catch (e) {} try { x = JSON.parse(getParts(ts) || '{}'); } catch (e) {}
  var jobs = (Array.isArray(o.jobs) && o.jobs.length ? o.jobs.map(function (n) { return { n: String(n || '').slice(0, 80) }; }).slice(0, 20) : (q.lines || [])).map(function (l) { return cleanLine_(l.n); }).filter(function (n) { return n && !/^(parts:?|labor|long distance)/i.test(n); });
  if (!jobs.length) jobs = String(g('svc') || '').split(/,\s*(?=[A-Z])/).map(cleanLine_).filter(String);
  if (!jobs.length) throw new Error('Add a service to the quote first.');
  var have = jobs.join(' | ').toLowerCase(), veh = [g('year'), g('make'), g('model')].join(' ').trim();
  var miles = String(x.odo || '').replace(/[^0-9]/g, '') || ((String(g('notes') || '').match(/([0-9]{2,3}[,.]?[0-9]{3}|[0-9]{2,3}k)\s*(mi|miles)?/i) || [])[0] || '');
  var key = String(PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY') || '').trim();
  if (key) {
    var ck = 'ai_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [veh, g('vin'), miles, have].join('|'))), cache = CacheService.getScriptCache();
    var hit = !fresh && cache.get(ck); if (hit) return JSON.parse(hit);
    try { var r = aiAsk_(key, { vehicle: veh || 'unknown', vin: String(g('vin') || ''), miles: miles || 'unknown', jobs: jobs, notes: String(g('notes') || '').slice(0, 400) }); cache.put(ck, JSON.stringify(r), 21600); return r; }
    catch (e) { var fb = addonRules_(jobs, have); fb.err = String(e.message || e); return fb; }
  }
  return addonRules_(jobs, have);
}
function addonRules_(jobs, have) {
  var seen = {}, items = [];
  ADDON_RULES.forEach(function (r) { if (!jobs.some(function (j) { return r[0].test(j); })) return;
    r[1].forEach(function (it) { var k = it[0].toLowerCase(); if (seen[k] || have.indexOf(k.split(' (')[0].replace(/s$/, '')) >= 0) return; seen[k] = 1; items.push({ n: it[0], why: it[1], lvl: it[2] }); }); });
  return { src: 'list', tip: '', items: items.slice(0, 8) };
}
function aiAsk_(key, d) {
  var sys = 'You are a master ASE-certified technician advising a one-person mobile mechanic in Florida (works in driveways, no lift). ' +
    'Given a vehicle and the work already quoted, list what should be replaced or checked during the same job because the labor overlaps ' +
    '("while you are in there"), plus well-known failures for this exact engine at this mileage that relate to the job. ' +
    'Be specific to the engine (e.g. name it). List each part as its own item (for example the timing belt tensioner and the idler pulley separately; timing belt parts separate from drive belt parts; pads separate from rotors). Only combine parts that must be replaced together as part of the job, like oil and filter in an oil change or a single-use gasket with the part it seals. Skip anything already quoted. Never give prices. At most 6 items, most important first. ' +
    'Answer with JSON only, no prose, in this shape: {"tip":"one short sentence for the mechanic, e.g. interference engine or a known trap; empty if none",' +
    '"items":[{"n":"short service name a customer understands","why":"one plain sentence for the customer","lvl":"do|suggest|check","h":extra labor hours beyond the main job as a number, 0 if it overlaps}]}. ' +
    'lvl: do = should be done with this job, suggest = worth offering, check = inspect and replace only if worn. If the vehicle is unknown, give general advice.';
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: AI_MODEL, max_tokens: 1200, system: sys, messages: [{ role: 'user', content: JSON.stringify(d) }] }) });
  var code = res.getResponseCode(), j = {}; try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (code !== 200) throw new Error(code === 401 ? 'The AI key was not accepted.' : code === 429 || code === 529 ? 'The AI is busy. Try again in a minute.' : 'The AI did not answer (' + code + (j.error && j.error.message ? ': ' + String(j.error.message).slice(0, 120) : '') + ').');
  var txt = ((j.content || []).filter(function (b) { return b.type === 'text'; })[0] || {}).text || '';
  var m = txt.match(/\{[\s\S]*\}/), o = {}; try { o = JSON.parse(m ? m[0] : '{}'); } catch (e) { throw new Error('The AI answer could not be read. Try again.'); }
  var items = (Array.isArray(o.items) ? o.items : []).map(function (it) {
    return { n: String(it.n || '').slice(0, 80), why: String(it.why || '').slice(0, 220), lvl: ['do', 'suggest', 'check'].indexOf(it.lvl) >= 0 ? it.lvl : 'suggest', h: Math.max(0, Math.min(20, Number(it.h) || 0)) };
  }).filter(function (it) { return it.n; }).slice(0, 6);
  return { src: 'ai', tip: String(o.tip || '').slice(0, 240), items: items };
}

function getConfig() {
  return { rate: LABOR_RATE, ai: aiReady_(), lg: lgReady_(), card: cardReady_(), square: SQUARE_LINK, review: REVIEW_LINK, tax: TAX_RATE, btax: TAX_ON_BILL ? TAX_RATE : 0, book: BOOK_LINK, tw: twReady_(), hook: twReady_() ? twHook_() : '' };
}

function doPost(e) {
  if (e && e.parameter && e.parameter.hook) return twInbound_(e);
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = String(req.fn || '');
    if (fn === 'go') {  // a short link: needs only its code
      try { out = { ok: true, result: go.apply(null, req.args || []) }; } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
      return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
    }
    if (fn === 'estGet' || fn === 'estSign' || fn === 'depPay' || fn === 'invGet' || fn === 'invPay') {  // the customer's estimate and invoice pages: need only their secret link
      var PUB = { estGet: estGet, estSign: estSign, depPay: depPay, invGet: invGet, invPay: invPay };
      var pl = LockService.getScriptLock(); pl.waitLock(20000);
      try { out = { ok: true, result: PUB[fn].apply(null, req.args || []) }; } catch (err) { out = { ok: false, error: String(err && err.message || err) }; } finally { pl.releaseLock(); }
      return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
    }
    var key = String(PropertiesService.getScriptProperties().getProperty('APP_KEY') || '');
    if (!key || key.length < 12) throw new Error('The app is not set up yet: add APP_KEY (12+ characters) in Script properties.');
    if (String(req.key || '') !== key) { Utilities.sleep(800); throw new Error('Wrong access key.'); }
    var F = apiFns_();
    if (!Object.prototype.hasOwnProperty.call(F, fn)) throw new Error('Unknown action: ' + fn);
    var lock = /^(save|make|upload)/.test(fn) ? LockService.getScriptLock() : null;
    if (lock) lock.waitLock(20000);
    try { out = { ok: true, result: F[fn].apply(null, req.args || []) }; }
    finally { if (lock) lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Appointments (confirmed times) ----------
function schedSheet_() {
  var s = ss_().getSheetByName('Schedule');
  if (!s) {
    s = ss_().insertSheet('Schedule');
    s.getRange('A:A').setNumberFormat('@');
    s.appendRow(['Form timestamp', 'Start (ISO)', 'Minutes', 'Calendar event', 'Updated']);
    s.hideSheet();
  }
  return s;
}

function apptMap_() {
  var s = ss_().getSheetByName('Schedule'), out = {};
  if (!s || s.getLastRow() < 2) return out;
  var tz = ss_().getSpreadsheetTimeZone();
  s.getRange(2, 1, s.getLastRow() - 1, 3).getValues().forEach(function (r) {
    if (!r[0] || !r[1]) return;
    // Sheets may have turned the saved start into a date: put it back to 2026-12-11T09:45
    var st = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, "yyyy-MM-dd'T'HH:mm") : String(r[1]).replace(/^(\d{4}-\d\d-\d\d)[ T](\d):/, '$1T0$2:').replace(' ', 'T');
    out[fmt_(r[0], tz)] = { start: st, dur: Number(r[2]) || 60 };
  });
  return out;
}

// start: ISO string like 2026-12-11T09:45 (local time); empty start clears the appointment.
function saveAppt(row, ts, start, minutes, ms) {
  var sh = jobsSheet_();
  guard_(sh, row, ts);
  var s = schedSheet_(), r = findIns_(s, ts), dur = Math.max(10, Math.min(600, Number(minutes) || 60));
  if (!r) r = Math.max(s.getLastRow(), 1) + 1;
  var evId = r <= s.getLastRow() ? String(s.getRange(r, 4).getValue() || '') : '';
  s.getRange(r, 1).setNumberFormat('@').setValue(String(ts));
  if (CAL_SYNC) {
    try {
      var cal = CalendarApp.getDefaultCalendar(), ev = evId ? cal.getEventById(evId) : null;
      if (!start) { if (ev) ev.deleteEvent(); evId = ''; }
      else {
        var c = cols_(sh), v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
        var name = String(v[c.name - 1] || ''), car = [v[c.year - 1], v[c.make - 1], v[c.model - 1]].join(' ').trim();
        var t0 = ms ? new Date(Number(ms)) : new Date(start), t1 = new Date(t0.getTime() + dur * 60000);
        var title = 'Job #' + (v[c.jobNo - 1] || '') + ' ' + name + (car ? ' - ' + car : '');
        var desc = 'Services: ' + String(v[c.svc - 1] || '').replace(/\s+-\s+(?:Starting at\s+)?\$\d+(\.\d+)?/g, '') + '\nPhone: ' + fmtPh_(v[c.phone - 1]) + '\nVIN: ' + String(v[c.vin - 1] || '');
        var loc = addrOf_(v[c.loc - 1]);
        if (ev) { ev.setTitle(title); ev.setTime(t0, t1); ev.setLocation(loc); ev.setDescription(desc); }
        else { ev = cal.createEvent(title, t0, t1, { location: loc, description: desc }); ev.addPopupReminder(60); evId = ev.getId(); }
      }
    } catch (e) { /* calendar is a convenience; the appointment still saves */ }
  }
  s.getRange(r, 2).setNumberFormat('@');  // keep the start as text so Sheets does not turn it into a date
  s.getRange(r, 2, 1, 4).setValues([[String(start || ''), dur, evId, new Date()]]);
  return { start: String(start || ''), dur: dur };
}

// All saved Parts data, for the parts pickup list.
function getAllParts() {
  var s = partsSheet_(), out = {};
  if (s.getLastRow() < 2) return out;
  s.getRange(2, 1, s.getLastRow() - 1, 3).getValues().forEach(function (r) { if (r[0]) out[String(r[0])] = String(r[2] || ''); });
  return out;
}

// ---------- Texting through Twilio ----------
// Setup (one time): Project Settings > Script properties > add TWILIO_SID, TWILIO_TOKEN and
// TWILIO_FROM (your Twilio number, like +13215551234). In Twilio, set your number's
// "A message comes in" webhook to the link shown in the app's Settings (HTTP POST).
function tw_() {
  var p = PropertiesService.getScriptProperties();
  return { sid: String(p.getProperty('TWILIO_SID') || '').trim(), token: String(p.getProperty('TWILIO_TOKEN') || '').trim(), from: String(p.getProperty('TWILIO_FROM') || '').trim() };
}
function twReady_() { var t = tw_(); return !!(t.sid && t.token && t.from); }
function twHook_() {
  var sig = Utilities.computeHmacSha256Signature('great-dane-hook', tw_().token);
  return sig.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 32);
}
function e164_(p) {
  var d = String(p || '').replace(/\D/g, '');
  if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
  return d.length === 10 ? '+1' + d : '';
}
function textLog_() {
  var s = ss_().getSheetByName('Texts');
  if (!s) {
    s = ss_().insertSheet('Texts');
    s.getRange('A:D').setNumberFormat('@');
    s.appendRow(['When', 'Direction', 'Phone', 'Job timestamp', 'Customer', 'Text', 'Twilio ID', 'Status']);
    s.setFrozenRows(1);
    s.hideSheet();
  }
  return s;
}
function appendMsg_(ts, entry) {
  var s = msgSheet_(), r = findIns_(s, ts), o = {};
  if (r) { try { o = JSON.parse(String(s.getRange(r, 3).getValue()) || '{}'); } catch (err) { o = {}; } }
  o.log = Array.isArray(o.log) ? o.log : [];
  if (!entry.id || !o.log.some(function (e) { return e && e.id === entry.id; })) o.log.push(entry);
  blobPut_(s, ts, JSON.stringify(o), r);
  return o;
}
// 321-408-0532 style; anything that isn't a US 10-digit number is left as typed.
function fmtPh_(p) { var s = String(p == null ? '' : p).trim(), d = s.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : s; }
// Finds the job a phone number belongs to: the newest open job, or else the newest job.
function jobByPhone_(phone) {
  var want = String(phone || '').replace(/\D/g, '').slice(-10);
  if (want.length < 10) return null;
  var jobs = getJobs(), hit = jobs.filter(function (j) { return String(j.phone).replace(/\D/g, '').slice(-10) === want; });
  return hit.filter(function (j) { return !j.done; })[0] || hit[0] || null;
}

function sendText(row, ts, body, tag) {
  var t = tw_();
  if (!(t.sid && t.token && t.from)) throw new Error('Texting is not set up yet: add TWILIO_SID, TWILIO_TOKEN and TWILIO_FROM in Script properties.');
  body = String(body || '').trim();
  if (!body) throw new Error('Type a message first.');
  if (body.length > 1500) throw new Error('That text is too long. Keep it under 1,500 characters.');
  var sh = jobsSheet_(); guard_(sh, row, ts);
  var c = cols_(sh), to = e164_(sh.getRange(row, col_(c, 'phone')).getValue()), name = String(sh.getRange(row, col_(c, 'name')).getValue() || '');
  if (!to) throw new Error('This job does not have a 10-digit phone number.');
  var res = UrlFetchApp.fetch('https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(t.sid) + '/Messages.json', {
    method: 'post', muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(t.sid + ':' + t.token) },
    payload: { To: to, From: t.from, Body: body }
  });
  var d = {}; try { d = JSON.parse(res.getContentText()); } catch (err) {}
  if (res.getResponseCode() >= 300) {
    var why = d.code === 21608 ? 'Your Twilio trial can only text phone numbers you have verified in Twilio. Verify this number there, or upgrade your Twilio account.'
      : d.code === 21610 ? 'This customer replied STOP, so Twilio will not send them texts. They can reply START to opt back in.'
      : d.code === 21211 || d.code === 21614 ? 'Twilio says this phone number cannot get texts. Check the number on the job.'
      : d.code === 20003 ? 'Twilio did not accept your SID or token. Check TWILIO_SID and TWILIO_TOKEN in Script properties.'
      : d.code === 21606 || d.code === 21659 ? 'Twilio did not accept your From number. Check TWILIO_FROM in Script properties.'
      : 'Twilio did not send the text' + (d.message ? ': ' + d.message : '.');
    throw new Error(why);
  }
  var entry = { k: 'sent', t: new Date().toISOString(), x: body, via: 'tw', id: String(d.sid || Utilities.getUuid()) };
  if (tag) entry.s = String(tag);
  textLog_().appendRow([entry.t, 'out', to, String(ts), name, body, entry.id, String(d.status || '')]);
  return appendMsg_(ts, entry);
}

// Twilio calls this when a customer texts your number.
function twInbound_(e) {
  var p = e.parameter || {}, t = tw_(), xml = ContentService.createTextOutput('<?xml version="1.0" encoding="UTF-8"?><Response></Response>').setMimeType(ContentService.MimeType.XML);
  if (!t.token || String(p.hook) !== twHook_() || String(p.AccountSid || '') !== t.sid) return xml;
  var from = e164_(p.From), body = String(p.Body || '').trim(), n = Number(p.NumMedia || 0), sid = String(p.MessageSid || Utilities.getUuid());
  if (n > 0) body += (body ? '\n' : '') + '[The customer sent ' + n + ' picture' + (n > 1 ? 's' : '') + '. Open Twilio to see ' + (n > 1 ? 'them' : 'it') + '.]';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var job = null;
  try {
    job = jobByPhone_(from);
    var entry = { k: 'in', t: new Date().toISOString(), x: body, via: 'tw', id: sid };
    if (job) appendMsg_(job.ts, entry);
    textLog_().appendRow([entry.t, 'in', from, job ? job.ts : '', job ? job.name : '', body, sid, 'received']);
  } finally { lock.releaseLock(); }
  if (TEXT_EMAIL) {
    try {
      var who = job ? job.name + (job.jobNo ? ' (#' + job.jobNo + ')' : '') : from;
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Text from ' + who,
        body + '\n\n' + (job ? 'Open the job in your Great Dane app to reply.' : 'This number does not match a job yet. It is saved in the Texts tab of your Job Tracker sheet.') + '\nhttps://greatdaneautocare.github.io/great-dane-app/');
    } catch (err) {}
  }
  return xml;
}

// Recent customer texts, newest first, for the app's "New texts" card.
function getInbox() {
  var s = ss_().getSheetByName('Texts');
  if (!s || s.getLastRow() < 2) return [];
  var n = Math.min(200, s.getLastRow() - 1), v = s.getRange(s.getLastRow() - n + 1, 1, n, 6).getValues(), out = [];
  for (var i = v.length - 1; i >= 0 && out.length < 30; i--) {
    if (v[i][1] !== 'in') continue;
    out.push({ t: String(v[i][0]), phone: String(v[i][2]), ts: String(v[i][3]), name: String(v[i][4]), x: String(v[i][5]).slice(0, 300) });
  }
  return out;
}

// ---------- Square: notice when a pay link gets paid ----------
function sq_() {
  var p = PropertiesService.getScriptProperties(), token = String(p.getProperty('SQUARE_TOKEN') || '').trim();
  if (!token) return null;
  var host = String(p.getProperty('SQUARE_ENV') || '').trim().toLowerCase() === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';
  return { token: token, host: host };
}
function sqGet_(sq, path) {
  var res = UrlFetchApp.fetch(sq.host + path, { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + sq.token, 'Square-Version': '2024-10-17' } });
  if (res.getResponseCode() !== 200) return null;
  try { return JSON.parse(res.getContentText()); } catch (e) { return null; }
}
// Checks unpaid pay links (made in the last 60 days, or one job if onlyTs is given). Fills in Amount Paid, tip included.
function checkPaid(onlyTs) {
  var s = ss_().getSheetByName('PayLinks'), sq = sq_();
  if (!s || s.getLastRow() < 2 || !sq) return [];
  if (s.getRange(1, 7).getValue() !== 'Paid on') s.getRange(1, 7, 1, 2).setValues([['Paid on', 'Order ID']]);
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return [];
  var out = [];
  try {
    var sh = jobsSheet_(), c = cols_(sh), tz = ss_().getSpreadsheetTimeZone(), n = lastJobRow_(sh);
    if (n < 2) return [];
    var tsCol = sh.getRange(2, 1, n - 1, 1).getValues(), paidCol = sh.getRange(2, col_(c, 'paid'), n - 1, 1).getValues(), nameCol = sh.getRange(2, col_(c, 'name'), n - 1, 1).getValues();
    var rowOf = {}; tsCol.forEach(function (r, i) { rowOf[fmt_(r[0], tz)] = i; });
    var v = s.getRange(2, 1, s.getLastRow() - 1, 8).getValues(), cutoff = Date.now() - 60 * 864e5;
    v.forEach(function (r, i) {
      var ts = String(r[0]); if (onlyTs && ts !== String(onlyTs)) return;
      if (r[6] || !r[5]) return;
      if (!onlyTs && r[1] instanceof Date && r[1].getTime() < cutoff) return;
      var ji = rowOf[ts]; if (ji == null) return;
      if (paidCol[ji][0] !== '' && paidCol[ji][0] != null) { s.getRange(i + 2, 7).setValue('recorded in app'); return; }
      var orderId = String(r[7] || '');
      if (!orderId) { var l = sqGet_(sq, '/v2/online-checkout/payment-links/' + encodeURIComponent(r[5])); orderId = l && l.payment_link && l.payment_link.order_id || ''; if (orderId) s.getRange(i + 2, 8).setValue(orderId); }
      if (!orderId) return;
      var o = sqGet_(sq, '/v2/orders/' + encodeURIComponent(orderId)), ord = o && o.order;
      if (!ord) return;
      var cents = (ord.tenders || []).reduce(function (a, t) { return a + (t.amount_money ? Number(t.amount_money.amount) || 0 : 0); }, 0);
      if (!(cents > 0)) return;
      var amt = cents / 100;
      sh.getRange(ji + 2, col_(c, 'paid')).setValue(amt);
      s.getRange(i + 2, 7).setValue(new Date());
      out.push({ ts: ts, name: String(nameCol[ji][0] || ''), amt: amt });
    });
    if (out.length) SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return out;
}

// ---------- Automations (run setupAutomations once from the editor) ----------
// New booking: email you the details with a link to the job. Every 15 minutes: check pay links and email you when one is paid. Sundays at 10 PM: back up the Job Tracker.
function setupAutomations() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(paidTick|weeklyBackup|onBooking)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onBooking').forSpreadsheet(SHEET_ID).onFormSubmit().create();
  ScriptApp.newTrigger('paidTick').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(22).create();
  return 'Automations are on.';
}
// ---------- New job from the Job Board (a customer who called or texted) ----------
// It goes through the same Google Form as the booking page, so the row, job number and status work exactly like a booking.
var FORM_POST = 'https://docs.google.com/forms/d/e/1FAIpQLScjc7Fial55ahl8p72D_qWfoz2JVcx3E8aITBpUnvhQJrElpQ/formResponse';
var FORM_ENTRY = { svc: '754025647', own: '1241392535', when: '63190930', name: '2072724160', phone: '405079324', addr: '110297425', there: '935682847', vin: '1877736890', ok: '718748116', notes: '1095309741' };
var THERE_OPTS = { yes: "Yes, I'll be there", no: "No, I'll leave the car unlocked or the keys somewhere safe (tell us where below)" };
// Customer details you fill in or fix later from the Job Board (Edit details on a job).
function custSave_(sh, c, row, u) {
  if ('name' in u) sh.getRange(row, col_(c, 'name')).setValue(String(u.name || '').replace(/\s+/g, ' ').trim() || 'New customer');
  if ('phone' in u) { var d = String(u.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); sh.getRange(row, col_(c, 'phone')).setValue(d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : String(u.phone || '').trim() || 'Not given'); }
  if ('own' in u && c.own) sh.getRange(row, c.own).setValue(u.own ? 'Yes' : 'No');
  if ('loc' in u && c.loc) sh.getRange(row, c.loc).setValue(String(u.loc || '').trim() || 'To be confirmed');
  if ('svc' in u && c.svc && Array.isArray(u.svc) && u.svc.length) sh.getRange(row, c.svc).setValue(u.svc.map(String).join(', '));
  if (('vin' in u || 'ymm' in u) && c.vin) {
    var vin = String(u.vin || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), ymm = String(u.ymm || '').replace(/\s+/g, ' ').trim();
    var cur = String(sh.getRange(row, c.vin).getValue() || '');
    var nv = vin.length === 17 ? vin : ymm ? ymm + ' (no VIN yet)' : cur;
    if (nv !== cur) {  // the vehicle changed: clear year, make and model so they fill in again from the new VIN or text
      sh.getRange(row, c.vin).setValue(nv);
      ['year', 'make', 'model'].forEach(function (k) { if (c[k]) sh.getRange(row, c[k]).setValue(''); });
    }
  }
  if ('ok' in u && c.ok) sh.getRange(row, c.ok).setValue(u.ok ? 'Yes' : 'No');
  if ('there' in u && c.there) sh.getRange(row, c.there).setValue(THERE_OPTS[u.there] || '');
}
function addJob(d) {
  d = d || {};
  var svc = (Array.isArray(d.svc) ? d.svc : []).map(function (x) { return String(x).trim(); }).filter(Boolean);
  var name = String(d.name || '').replace(/\s+/g, ' ').trim(), ph = String(d.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  var vin = String(d.vin || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), ymm = String(d.ymm || '').replace(/\s+/g, ' ').trim();
  // Nothing is required here: blanks get placeholders you can fill in later with Edit details.
  var todo = [];
  if (!svc.length) { svc = ['Other']; todo.push('services'); }
  if (!name) { name = 'New customer'; todo.push('name'); }
  if (ph.length !== 10) todo.push('phone');
  if (vin.length !== 17 && !ymm) todo.push('vehicle');
  if (!String(d.addr || '').trim()) todo.push('address');
  var tz = ss_().getSpreadsheetTimeZone(), noTime = !/^\d{4}-\d{2}-\d{2}$/.test(String(d.day || ''));
  var dp = noTime ? Utilities.formatDate(new Date(Date.now() + 864e5), tz, 'yyyy-MM-dd').split('-') : String(d.day).split('-');
  var hr = /^\d{1,2}$/.test(String(d.hour)) && +d.hour >= 0 && +d.hour <= 23 ? +d.hour : 12;
  var notes = [String(d.notes || '').trim(), noTime ? 'Time not set yet.' : (String(d.hour) === 'any' ? 'Any time works.' : ''), todo.length ? 'Still need: ' + todo.join(', ') + '.' : '', 'Added in the Job Board.'].filter(Boolean).join('\n');
  var pairs = svc.map(function (x) { return ['entry.' + FORM_ENTRY.svc, x]; }).concat([
    ['entry.' + FORM_ENTRY.own, d.own ? 'Yes' : 'No'],
    ['entry.' + FORM_ENTRY.when + '_year', dp[0]], ['entry.' + FORM_ENTRY.when + '_month', String(+dp[1])], ['entry.' + FORM_ENTRY.when + '_day', String(+dp[2])],
    ['entry.' + FORM_ENTRY.when + '_hour', ('0' + hr).slice(-2)], ['entry.' + FORM_ENTRY.when + '_minute', '00'],
    ['entry.' + FORM_ENTRY.name, name], ['entry.' + FORM_ENTRY.phone, ph.length === 10 ? ph.slice(0, 3) + '-' + ph.slice(3, 6) + '-' + ph.slice(6) : 'Not given'],
    ['entry.' + FORM_ENTRY.addr, String(d.addr || '').trim() || 'To be confirmed'],
    ['entry.' + FORM_ENTRY.vin, vin.length === 17 ? vin : ymm ? ymm + ' (no VIN yet)' : 'Not given yet'],
    ['entry.' + FORM_ENTRY.ok, d.ok === true ? 'Yes' : 'No'], ['entry.' + FORM_ENTRY.notes, notes], ['fvv', '1'], ['pageHistory', '0']]);
  if (THERE_OPTS[d.there]) pairs.push(['entry.' + FORM_ENTRY.there, THERE_OPTS[d.there]]);
  var body = pairs.map(function (p) { return encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1]); }).join('&');
  var before = lastJobRow_(jobsSheet_());
  CacheService.getScriptCache().put('manualJob', '1', 60);  // no "new booking" email for a job you added yourself
  var res = UrlFetchApp.fetch(FORM_POST, { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: body, muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) throw new Error('The job did not save (Google Form said ' + res.getResponseCode() + '). Check that every service is still an option on the form, then try again.');
  // The form writes the row a moment later; wait for it so the app can open the new job.
  for (var k = 0; k < 10; k++) {
    Utilities.sleep(1200); SpreadsheetApp.flush();
    var sh = jobsSheet_();
    if (lastJobRow_(sh) > before) {
      var j = getJobs().filter(function (x) { return x.row > before && (ph.length === 10 ? last10_(x.phone) === ph : x.name === name); })[0];
      if (j) return { ts: j.ts, jobNo: j.jobNo || '' };
    }
  }
  return { ts: '', jobNo: '' };
}
function last10_(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
function onBooking(e) {
  if (!BOOKING_EMAIL) return;
  if (CacheService.getScriptCache().get('manualJob')) return;  // you added this job yourself in the Job Board
  SpreadsheetApp.flush();
  var sh = jobsSheet_(), row = e && e.range && e.range.getSheet().getName() === sh.getName() ? e.range.getRow() : lastJobRow_(sh);
  var j = getJobs().filter(function (x) { return x.row === row; })[0];
  if (!j) return;
  var m = String(j.when).match(/(\d+)\/(\d+)\/(\d{4}) (\d+):(\d\d)/), when = j.when;
  if (m) when = Utilities.formatDate(new Date(+m[3], m[1] - 1, +m[2], +m[4], +m[5]), ss_().getSpreadsheetTimeZone(), 'EEE MMM d, h:mm a');
  var svc = j.svc.replace(/\s+-\s+(?:Starting at\s+)?\$\d+(\.\d+)?/g, '');
  var body = [
    'New booking from ' + j.name + (j.jobNo ? ' (job #' + j.jobNo + ')' : ''),
    '', 'Wants: ' + svc, 'When: ' + (when || 'not given'),
    'Where: ' + (j.loc || 'not given') + (j.locIn ? ' (they wrote: ' + j.locIn + ')' : j.locGuess ? ' (best match: ' + j.locGuess + ')' : ''),
    'Phone: ' + j.phone, 'Vehicle: ' + [j.year, j.make, j.model].join(' ').trim() + (j.vin ? ', VIN ' + j.vin : ''),
    j.there ? 'Will they be there: ' + j.there : '', j.notes ? 'Notes: ' + j.notes : '', j.own && /^\s*y/i.test(j.own) ? 'They have their own parts.' : '',
    '', 'Open the job: https://greatdaneautocare.github.io/great-dane-app/' + (j.jobNo ? '?job=' + j.jobNo : '')
  ].filter(function (l, i, a) { return l !== '' || (a[i - 1] !== '' && i > 0); }).join('\n');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'New booking: ' + j.name + ' - ' + [j.year, j.make, j.model].join(' ').trim(), body);
}
function paidTick() {
  var r = checkPaid();
  r.forEach(function (p) {
    try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Paid: ' + p.name + ' $' + p.amt.toFixed(2), p.name + ' paid $' + p.amt.toFixed(2) + ' through your Square pay link (tip included). It is marked Paid in your Job Board.\nhttps://greatdaneautocare.github.io/great-dane-app/'); } catch (e) {}
  });
}
function weeklyBackup() {
  var parent = DriveApp.getFolderById(FOLDER_ID), it = parent.getFoldersByName('Job Tracker Backups');
  var f = it.hasNext() ? it.next() : parent.createFolder('Job Tracker Backups');
  DriveApp.getFileById(SHEET_ID).makeCopy('Job Tracker backup ' + Utilities.formatDate(new Date(), ss_().getSpreadsheetTimeZone(), 'yyyy-MM-dd'), f);
  var files = [], fi = f.getFiles(); while (fi.hasNext()) files.push(fi.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(8).forEach(function (x) { x.setTrashed(true); });
}

// ---------- Florida estimates (s. 559.905) and invoices (s. 559.911) ----------
function subFolder_(name) {
  var parent = DriveApp.getFolderById(FOLDER_ID), it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function estSheet_() {
  var s = ss_().getSheetByName('Estimates');
  if (!s) {
    s = ss_().insertSheet('Estimates');
    s.getRange('A:B').setNumberFormat('@');
    s.appendRow(['Form timestamp', 'Link code', 'Updated', 'Estimate (what the customer sees)', 'Status', 'Signature details', 'Earlier signed versions']);
    s.hideSheet();
  }
  return s;
}
function invSheet_() {
  var s = ss_().getSheetByName('Invoices');
  if (!s) {
    s = ss_().insertSheet('Invoices');
    s.getRange('A:A').setNumberFormat('@');
    s.appendRow(['Form timestamp', 'Made', 'Amount', 'Invoice link', 'File ID', 'Made from']);
    s.hideSheet();
  }
  return s;
}
function estUrl_(token) { return LINK_BASE + 'e?' + token; }
// Random code from letters and digits that are hard to mix up (no 0/O, 1/l/I).
function code_(n) {
  var A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', s = '';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now());
  for (var i = 0; i < n; i++) s += A.charAt(((b[i] % 256) + 256) % 256 % A.length);
  return s;
}

// ---------- Short links ----------
// Texts carry LINK_BASE + 'r?code'; the r page asks go() for the real Drive link and opens it.
// The Links tab keeps every code, so a link already texted keeps working.
var SHORT_OK = /^https:\/\/(drive|docs)\.google\.com\//;
function linkSheet_() {
  var ss = ss_(), s = ss.getSheetByName('Links');
  if (!s) { s = ss.insertSheet('Links'); s.getRange(1, 1, 1, 3).setValues([['Code', 'Link', 'Made']]); s.setFrozenRows(1); }
  return s;
}
function linkMap_() {
  var s = linkSheet_(), m = {};
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0] && r[1]) m[String(r[1])] = String(r[0]); });
  return m;
}
// Short link for a Drive link (made once, then reused). Anything else comes back unchanged.
function shortUrl_(url, m) {
  url = String(url || '');
  if (!SHORT_OK.test(url)) return url;
  m = m || linkMap_();
  if (!m[url]) {
    var c = code_(8);
    linkSheet_().appendRow([c, url, new Date()]);
    m[url] = c;
  }
  return LINK_BASE + 'r?' + m[url];
}
function go(code) {  // public: the r page turns a code into its link
  code = String(code || '').replace(/[^A-Za-z0-9]/g, '');
  if (code.length < 6 || code.length > 16) throw new Error('This link is not valid.');
  var s = linkSheet_();
  if (s.getLastRow() > 1) {
    var v = s.getRange(2, 1, s.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === code && SHORT_OK.test(String(v[i][1]))) return String(v[i][1]);
  }
  throw new Error('This link is not valid or has expired. Text Great Dane Auto Care for a new one.');
}
function estMap_() {
  var s = ss_().getSheetByName('Estimates'), out = {};
  if (!s || s.getLastRow() < 2) return out;
  var n = s.getLastRow() - 1, ab = s.getRange(2, 1, n, 2).getValues(), ef = s.getRange(2, 5, n, 2).getValues();  // skip column D (the full estimate)
  var hi = s.getLastColumn() >= 9 ? s.getRange(2, 8, n, 2).getValues() : [];
  ab.forEach(function (x, i) {
    var r = [x[0], x[1], '', '', ef[i][0], ef[i][1]];
    if (!r[0]) return;
    var sig = {}; try { sig = JSON.parse(String(r[5] || '{}')); } catch (e) {}
    var dp = null; try { dp = hi[i] && hi[i][0] ? JSON.parse(String(hi[i][0])) : null; } catch (e) {}
    out[String(r[0])] = { url: estUrl_(String(r[1])), status: String(r[4] || ''), at: sig.at || '', choice: sig.choice || '', name: sig.name || '', approved: sig.approved || null, total: sig.total || '',
      dep: hi[i] ? Number(hi[i][1]) || 0 : 0, depPaid: dp ? dp.amt : 0 };
  });
  return out;
}
function invMap_() {
  var s = ss_().getSheetByName('Invoices'), out = {};
  if (!s || s.getLastRow() < 2) return out;
  var n = s.getLastRow() - 1, w = Math.min(Math.max(s.getLastColumn(), 6), 7), pv = s.getLastColumn() >= 9 ? s.getRange(2, 9, n, 1).getValues() : [];  // skip column H (the invoice page)
  s.getRange(2, 1, n, w).getValues().forEach(function (r, i) {
    if (!r[0]) return;
    var code = String(r[6] || ''), py = null; try { py = pv[i] && pv[i][0] ? JSON.parse(String(pv[i][0])) : null; } catch (e) {}
    out[String(r[0])] = { amt: Number(r[2]) || 0, url: code ? invUrl_(code) : String(r[3] || ''), pdf: String(r[3] || ''), key: String(r[5] || ''), paidOnline: py ? py.total : '' };
  });
  return out;
}
function money_(n) { return '$' + (Math.round(Number(n || 0) * 100) / 100).toFixed(2); }
function esc_(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
// Test jobs (customer name starts with TEST) get a $1 deposit whenever parts are priced, so the real card flow can be tried and refunded in Square.
function isTestJob_(snap) { return /^\s*test\b/i.test(String(((snap || {}).job || {}).name || '')); }
function depAmt_(snap, cost, total) {
  if (snap.test || isTestJob_(snap)) return cost > 0 && total >= 1 ? 1 : 0;
  return cost > DEPOSIT_OVER ? Math.min(Math.ceil(cost), Math.floor(total)) : 0;
}
function partsCost_(parts) { return Math.round((parts || []).reduce(function (a, p) { var n = parseFloat(String(p.pr == null ? '' : p.pr).replace(/[^0-9.]/g, '')); return a + (isFinite(n) ? n : 0); }, 0) * 100) / 100; }
function cleanLine_(n) { return String(n || '').replace(/\s+-\s+(?:Starting at\s+)?\$\d+(\.\d+)?/i, '').trim(); }
// Everything a Florida estimate or invoice needs, read from the job, its quote, parts and appointment.
// The customer's recommended work from the inspection, and which of it they approved on the recommendations estimate.
function recItems_(ts) { var s = {}; try { s = JSON.parse(getInspection(ts) || '{}'); } catch (e) {} return (s.recs || []).filter(function (r) { return String(r.n || '').trim(); }); }
// Names of the optional quote lines the customer approved when signing (null if the estimate was never signed).
function optApproved_(ts) {
  var s = ss_().getSheetByName('Estimates'); if (!s) return null;
  var r = findIns_(s, String(ts)); if (!r) return null;
  var v = s.getRange(r, 1, 1, 7).getValues()[0], sg = null;
  try { if (String(v[4]) === 'signed') sg = JSON.parse(String(v[5] || '{}')); else { var h = JSON.parse(String(v[6] || '[]')); if (h.length) sg = h[h.length - 1].signature; } } catch (e) {}
  return sg ? (sg.approved || []) : null;
}
function recApproved_(ts) {
  var s = ss_().getSheetByName('Estimates'); if (!s) return null;
  var r = findIns_(s, String(ts) + '|rec'); if (!r) return null;
  var v = s.getRange(r, 1, 1, 6).getValues()[0]; if (String(v[4]) !== 'signed') return null;
  try { return JSON.parse(String(v[5] || '{}')).approved || []; } catch (e) { return null; }
}
function docLine_(l, rec) {
  var qty = Number(l.q) > 0 ? Number(l.q) : 1, o = { n: cleanLine_(l.n), q: qty, p: Number(l.p) || 0, a: Math.round(qty * (Number(l.p) || 0) * 100) / 100 };
  if (Number(l.h) > 0 && !l.man) { o.lab = Math.round(Number(l.h) * LABOR_RATE * qty * 100) / 100; o.par = Math.round((o.a - o.lab) * 100) / 100; }
  if (l.xp) o.xp = 1;
  if (l.opt && !rec) { o.opt = 1; o.why = String(l.why || '').slice(0, 200); }
  if (rec) { o.rec = 1; o.d = String(l.d || '').slice(0, 200); o.ph = (l.ph || []).slice(0, 6); }
  return o;
}
// kind: '' = the quote, 'rec' = recommended work, 'inv' = the quote plus approved recommended work (for the invoice).
function jobDoc_(row, ts, kind) {
  var sh = jobsSheet_(), c = cols_(sh), v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0], tz = ss_().getSpreadsheetTimeZone();
  var g = function (k) { return v[c[k] - 1]; }, custParts = !!(c.own && /^\s*y/i.test(String(g('own') || '')));
  var priced = function (l) { return String(l.n || '').trim() && l.p !== '' && l.p != null && Number(l.p) > 0 && !l.refer; };
  var q = {}; try { q = JSON.parse(getQuote(ts) || '{}'); } catch (e) {}
  // Optional (recommended) quote lines: the customer ticks them on the estimate. The invoice keeps only the ones approved.
  var oa = kind === 'inv' ? optApproved_(ts) : null, okOpt = function (l) { return !!oa && oa.indexOf(cleanLine_(l.n)) >= 0; };
  var qlines = (q.lines || []).filter(priced).filter(function (l) { return kind !== 'inv' || !l.opt || okOpt(l); })
    .map(function (l) { var o = docLine_(l, false); if (kind === 'inv') { delete o.opt; delete o.why; } return o; });
  var declined = kind === 'inv' ? (q.lines || []).filter(priced).filter(function (l) { return l.opt && !okOpt(l); }).map(function (l) { return cleanLine_(l.n); }) : [];
  var recs = kind === 'rec' || kind === 'inv' ? recItems_(ts) : [], appr = kind === 'inv' ? (recApproved_(ts) || []) : null;
  var rlines = recs.filter(priced).filter(function (r) { return !appr || appr.indexOf(String(r.n).trim()) >= 0; }).map(function (l) { return docLine_(l, true); });
  var lines = kind === 'rec' ? rlines : kind === 'inv' ? qlines.concat(rlines) : qlines;
  var x = {}; try { x = JSON.parse(getParts(ts) || '{}'); } catch (e) {}
  // Florida's $1.50 lead-acid battery fee is shown on its own line, carved out of the battery price, so the total matches the quote.
  var batteries = 0;
  lines.forEach(function (l) { if (/batter/i.test(l.n) && !/terminal/i.test(l.n) && l.p > 1.5) { batteries += l.q; l.bf = 1.5 * l.q; l.p = Math.round((l.p - 1.5) * 100) / 100; l.a = Math.round(l.q * l.p * 100) / 100; if (l.par != null) l.par = Math.round((l.a - l.lab) * 100) / 100; } });
  var req = lines.filter(function (l) { return !l.opt; });  // totals cover the required work; optional lines are added by the customer's ticks
  batteries = req.reduce(function (a, l) { return a + (l.bf ? l.q : 0); }, 0);
  var sub = Math.round(req.reduce(function (a, l) { return a + l.a; }, 0) * 100) / 100, fee = batteries * 1.5;
  var tax = TAX_ON_BILL ? Math.round(sub * TAX_RATE) / 100 : 0;
  var ap = apptMap_()[String(ts)], when = ap && ap.start ? String(ap.start).replace('T', ' ') : fmt_(g('when'), tz);
  return {
    shop: { name: SHOP.name, legal: SHOP.legal, addr: SHOP.addr, phone: SHOP.phone, email: SHOP.email, reg: FDACS_REG },
    job: { no: String(g('jobNo') || ''), name: String(g('name') || ''), phone: fmtPh_(g('phone')), loc: addrOf_(g('loc')), notes: String(g('notes') || '') },
    veh: { year: String(g('year') || ''), make: String(g('make') || ''), model: String(g('model') || ''), vin: String(g('vin') || ''), odo: String(x.odo || ''), tag: String(x.tag || '') },
    lines: lines, batteries: batteries, fee: fee, taxIncluded: !TAX_ON_BILL, taxRate: TAX_RATE, tax: tax, sub: sub,
    total: Math.round((sub + fee + tax) * 100) / 100, when: when, guarantee: custParts ? NO_GUARANTEE : GUARANTEE, custParts: custParts, estCharge: 'Free',
    rate: 'Flat rate per service (parts and labor included)', report: String(g('report') || ''),
    notes: recs.filter(function (r) { return r.refer; }).map(function (r) { return cleanLine_(r.n); }), declined: declined,
    parts: (x.list || []).filter(function (p) { return !p.rec || (appr && appr.indexOf(String(p.s || '').trim()) >= 0) || kind === 'rec'; })
      .filter(function (p) { return declined.indexOf(cleanLine_(p.s || '')) < 0; })
      .map(function (p) { return { n: String(p.n || '').trim(), s: cleanLine_(p.s || ''), pr: p.pr }; }).filter(function (p) { return p.n; })
  };
}
// Makes or refreshes the customer's estimate link from the saved quote. A change after signing needs a new signature.
function makeEstimate(row, ts, kind) {
  var sh = jobsSheet_(); guard_(sh, row, ts);
  kind = kind === 'rec' ? 'rec' : '';
  var d = jobDoc_(row, ts, kind), key = kind ? String(ts) + '|rec' : String(ts);
  if (!d.lines.length || !(d.total > 0)) return null;
  var links = {};
  if (kind) { var ids = []; d.lines.forEach(function (l) { (l.ph || []).forEach(function (id) { ids.push(id); }); }); if (ids.length) links = photoLinks(ids); }
  var snap = { kind: kind, shop: d.shop, job: d.job, veh: d.veh, lines: d.lines.map(function (l) {
      var o = { n: l.n, q: l.q, p: l.p, a: l.a }; if (l.bf) o.bf = l.bf; if (l.opt) { o.opt = 1; o.why = l.why || ''; }
      if (kind) { o.d = l.d || ''; o.ph = (l.ph || []).filter(function (id) { return links[id]; }).map(function (id) { return { v: links[id], t: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800' }; }); }
      return o; }),
    batteries: d.batteries, fee: d.fee, taxIncluded: d.taxIncluded, taxRate: d.taxRate, tax: d.tax, sub: d.sub, total: d.total, when: d.when, guarantee: d.guarantee, custParts: !!d.custParts, estCharge: d.estCharge, rate: d.rate,
    notes: kind ? d.notes : [], report: kind ? d.report : '', created: new Date().toISOString() };
  // Parts deposit: the parts cost (rounded up to the dollar) when it is over DEPOSIT_OVER. Paid on the estimate page after signing.
  // Parts cost per line (receipt or store prices, else the parts share of the quote). Optional lines count only if the customer ticks them.
  var pmap = {}, lk = function (n) { return cleanLine_(n).toLowerCase(); };
  (d.parts || []).forEach(function (p) { var k = lk(p.s || ''); pmap[k] = (pmap[k] || 0) + partsCost_([p]); });
  var lineKeys = {}; d.lines.forEach(function (l) { lineKeys[lk(l.n)] = 1; });
  var loose = Object.keys(pmap).filter(function (k) { return !lineKeys[k]; }).reduce(function (a, k) { return a + pmap[k]; }, 0);
  var lpc = function (l) { return pmap[lk(l.n)] || (l.par > 0 ? l.par : 0); };
  var depBase = Math.round((loose + d.lines.filter(function (l) { return !l.opt; }).reduce(function (a, l) { return a + lpc(l); }, 0)) * 100) / 100, optPc = {}, optAll = 0;
  d.lines.forEach(function (l, i) { if (l.opt) { optPc[i] = Math.round(lpc(l) * 100) / 100; optAll += optPc[i]; } });
  if (!kind && DEPOSIT_OVER > 0) {
    snap.depBase = depBase; snap.optPc = optPc;
    if (isTestJob_(snap)) snap.test = 1;
    var da = depAmt_(snap, depBase, d.total); if (da) snap.deposit = da;
    if (optAll > 0 && (snap.test ? depBase + optAll > 0 : depBase + optAll > DEPOSIT_OVER)) snap.depMaybe = true;
  }
  var s = estSheet_(), r = findIns_(s, key), token, status = 'sent', sig = '';
  if (r) {
    var cur = s.getRange(r, 1, 1, 6).getValues()[0], old = {};
    token = String(cur[1]); try { old = JSON.parse(String(cur[3] || '{}')); } catch (e) {}
    var same = JSON.stringify(old.lines) === JSON.stringify(snap.lines) && old.total === snap.total;  // a deposit change alone never asks for a new signature
    if (same && String(cur[4]) === 'signed') return { url: estUrl_(token), status: 'signed', dep: old.deposit || 0 };
    if (same) snap.created = old.created || snap.created;
    if (String(cur[4]) === 'signed') {  // keep the signed version on record, then ask for a new signature
      status = 'changed';
      var hist = []; try { hist = JSON.parse(String(s.getRange(r, 7).getValue() || '[]')); } catch (e) {}
      hist.push({ estimate: old, signature: JSON.parse(String(cur[5] || '{}')) });
      s.getRange(r, 7).setValue(JSON.stringify(hist));
    }
  } else {
    token = code_(10);
    r = Math.max(s.getLastRow(), 1) + 1;
  }
  s.getRange(r, 1, 1, 2).setNumberFormat('@').setValues([[key, token]]);
  s.getRange(r, 3, 1, 4).setValues([[new Date(), JSON.stringify(snap), status, sig]]);
  if (s.getRange(1, 8).getValue() !== 'Deposit paid') s.getRange(1, 8, 1, 2).setValues([['Deposit paid', 'Deposit due']]);
  s.getRange(r, 9).setValue(snap.deposit || '');
  return { url: estUrl_(token), status: status, dep: snap.deposit || 0 };
}
function estFind_(token) {
  token = String(token || '').replace(/[^A-Za-z0-9]/g, '');
  if (token.length < 10) throw new Error('This estimate link is not valid.');
  var s = ss_().getSheetByName('Estimates');
  if (!s || s.getLastRow() < 2) throw new Error('This estimate link is not valid.');
  var k = s.getRange(2, 2, s.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < k.length; i++) if (String(k[i][0]) === token) return { s: s, r: i + 2 };
  throw new Error('This estimate link is not valid or has been replaced. Ask Great Dane Auto Care for a new link.');
}
function estGet(token) {
  var f = estFind_(token), w = Math.max(f.s.getLastColumn(), 6), v = f.s.getRange(f.r, 1, 1, w).getValues()[0], snap = JSON.parse(String(v[3] || '{}')), sig = {};
  try { sig = JSON.parse(String(v[5] || '{}')); } catch (e) {}
  delete sig.file;
  snap.status = String(v[4] || 'sent') === 'signed' ? 'signed' : 'open';
  snap.signed = snap.status === 'signed' ? sig : null;
  delete snap.depBase; delete snap.optPc;
  var dp = null; try { dp = v[7] ? JSON.parse(String(v[7])) : null; } catch (e) {}
  snap.depPaid = dp ? { amt: dp.amt, at: dp.at, card: dp.card || '', receipt: dp.receipt || '' } : null;
  if (snap.deposit > 0 && !dp && cardReady_()) snap.card = { app: SQUARE_APP_ID, loc: String(PropertiesService.getScriptProperties().getProperty('SQUARE_LOCATION') || '').trim(), sandbox: /^sandbox-/.test(SQUARE_APP_ID) };
  return snap;
}
// The parts deposit, paid by card on the estimate page right after the customer signs. The amount comes from the saved estimate.
function depPay(token, d) {
  d = d || {};
  var f = estFind_(token), w = Math.max(f.s.getLastColumn(), 8), v = f.s.getRange(f.r, 1, 1, w).getValues()[0], snap = JSON.parse(String(v[3] || '{}'));
  if (v[7]) { var was = JSON.parse(String(v[7])); return { amt: was.amt, card: was.card || '', receipt: was.receipt || '', already: true }; }
  if (!(snap.deposit > 0)) throw new Error('This estimate does not need a deposit.');
  if (String(v[4]) !== 'signed') throw new Error('Please approve the estimate first.');
  if (!cardReady_()) throw new Error('Card payments are not set up yet. Text ' + SHOP.phone + ' and we will sort out the deposit.');
  var cents = Math.round(Number(snap.deposit) * 100);
  if (d.amt != null && Math.round(Number(d.amt) * 100) !== cents) throw new Error('This estimate was just updated. Please check the new deposit.');
  var pay = sqCharge_({ src: d.src, vt: d.vt, key: d.key, cents: cents, tag: 'd' + String(v[1]), ref: String((snap.job || {}).no || ''), note: 'Parts deposit, job #' + ((snap.job || {}).no || '') + ' - ' + ((snap.job || {}).name || '') });
  var rec = { id: pay.id, at: new Date().toISOString(), amt: cents / 100, card: pay.card, receipt: pay.receipt };
  f.s.getRange(f.r, 8).setValue(JSON.stringify(rec));
  SpreadsheetApp.flush();
  var nm = (snap.job || {}).name || 'A customer';
  try { appendMsg_(String(v[0]), { k: 'note', t: rec.at, x: 'Parts deposit paid: ' + money_(rec.amt) + (rec.card ? ' (' + rec.card + ')' : '') + '.', id: 'dep-' + pay.id }); } catch (e) {}
  try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Deposit paid: ' + nm + ' ' + money_(rec.amt), nm + ' paid the ' + money_(rec.amt) + ' parts deposit for job #' + ((snap.job || {}).no || '') + '. You can order the parts.\nhttps://greatdaneautocare.github.io/great-dane-app/'); } catch (e) {}
  return { amt: rec.amt, card: rec.card, receipt: rec.receipt };
}
// One card charge through Square. Throws a customer-friendly message when the card is declined.
function sqCharge_(o) {
  var cache = CacheService.getScriptCache(), ck = 'payfail_' + o.tag, fails = Number(cache.get(ck) || 0);
  if (fails >= 8) throw new Error('Too many tries. Please wait an hour, or text ' + SHOP.phone + '.');
  var ok = /^[A-Za-z0-9:_\-]{10,600}$/, src = String(o.src || ''), vt = String(o.vt || '');
  if (!ok.test(src)) throw new Error('Your card details did not come through. Please try again.');
  var key = String(o.key || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  if (key.length < 16) key = Utilities.getUuid().replace(/-/g, '');
  var p = PropertiesService.getScriptProperties(), sq = sq_(), loc = String(p.getProperty('SQUARE_LOCATION') || '').trim();
  var body = { source_id: src, idempotency_key: (o.tag + key).slice(0, 45), amount_money: { amount: o.cents, currency: 'USD' }, location_id: loc, autocomplete: true,
    reference_id: String(o.ref || '').slice(0, 40), note: String(o.note || '').slice(0, 500) };
  if (vt && ok.test(vt)) body.verification_token = vt;
  var res = UrlFetchApp.fetch(sq.host + '/v2/payments', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + sq.token, 'Square-Version': '2024-10-17' }, payload: JSON.stringify(body) });
  var j = {}; try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  var pay = j.payment;
  if (!pay || !/^(COMPLETED|APPROVED)$/.test(String(pay.status))) {
    cache.put(ck, String(fails + 1), 3600);
    var er = (j.errors && j.errors[0]) || {};
    throw new Error(DECLINE_[er.code] || (res.getResponseCode() >= 500 ? 'Square had a problem. Please try again in a minute.' : 'The payment did not go through' + (er.detail ? ' (' + er.detail + ')' : '') + '. Please try again or use another card.'));
  }
  var cd = (pay.card_details && pay.card_details.card) || {};
  return { id: pay.id, receipt: String(pay.receipt_url || ''),
    card: [cd.card_brand ? String(cd.card_brand).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : '', cd.last_4 ? 'ending ' + cd.last_4 : ''].join(' ').trim() };
}
function estSign(token, d) {
  var f = estFind_(token), v = f.s.getRange(f.r, 1, 1, 6).getValues()[0], snap = JSON.parse(String(v[3] || '{}'));
  if (String(v[4]) === 'signed') return estGet(token);
  d = d || {};
  if (d.ver && snap.created && String(d.ver) !== String(snap.created)) throw new Error('This estimate was just updated. Please look over the new version, then sign.');
  var name = String(d.name || '').trim().slice(0, 80);
  if (name.length < 2) throw new Error('Please type your full name.');
  if (snap.custParts && d.noGuar !== true) throw new Error('Please check the box that says you understand there is no guarantee when you supply the parts.');
  if (!d.agree) throw new Error('Please check the box to agree to sign electronically.');
  var choice = '', cap = '', appr = null, tot = snap.total;
  if (snap.kind === 'rec') {
    var idx = (d.approve || []).map(Number), sel = (snap.lines || []).filter(function (l, i) { return idx.indexOf(i) >= 0; });
    if (!sel.length) throw new Error('Please check at least one item you would like done.');
    appr = sel.map(function (l) { return l.n; });
    var ssub = Math.round(sel.reduce(function (a, l) { return a + l.a; }, 0) * 100) / 100, sfee = sel.reduce(function (a, l) { return a + (l.bf || 0); }, 0);
    tot = Math.round((ssub + sfee + (snap.taxIncluded ? 0 : Math.round(ssub * Number(snap.taxRate || 0)) / 100)) * 100) / 100;
  }
  var hasOpt = snap.kind !== 'rec' && (snap.lines || []).some(function (l) { return l.opt; });
  if (hasOpt) {  // required work plus the recommended items the customer ticked
    var oidx = (d.approve || []).map(Number), chosen = (snap.lines || []).filter(function (l, i) { return !l.opt || oidx.indexOf(i) >= 0; });
    appr = (snap.lines || []).filter(function (l, i) { return l.opt && oidx.indexOf(i) >= 0; }).map(function (l) { return l.n; });
    var csub = Math.round(chosen.reduce(function (a, l) { return a + l.a; }, 0) * 100) / 100, cfee = chosen.reduce(function (a, l) { return a + (l.bf || 0); }, 0);
    tot = Math.round((csub + cfee + (snap.taxIncluded ? 0 : Math.round(csub * Number(snap.taxRate || 0)) / 100)) * 100) / 100;
    if (DEPOSIT_OVER > 0 && snap.depBase != null) {  // the parts deposit follows what they approved
      var dep = Number(snap.depBase) || 0; (snap.lines || []).forEach(function (l, i) { if (l.opt && oidx.indexOf(i) >= 0) dep += Number((snap.optPc || {})[i]) || 0; });
      var da2 = depAmt_(snap, dep, tot); if (da2) snap.deposit = da2; else delete snap.deposit;
      f.s.getRange(f.r, 4).setValue(JSON.stringify(snap));
      try { f.s.getRange(f.r, 9).setValue(snap.deposit || ''); } catch (e) {}
    }
  }
  if (tot > 150) {
    choice = String(d.choice || '');
    if (['A', 'B', 'C'].indexOf(choice) < 0) throw new Error('Please check one of the statements in the box.');
    if (choice === 'B') { cap = Number(String(d.cap || '').replace(/[^0-9.]/g, '')); if (!(cap > 0)) throw new Error('Please enter the dollar amount the repair may not go over.'); }
  }
  var pay = ['Card', 'Card or pay link', 'Cash', 'Other'].indexOf(String(d.pay)) >= 0 ? String(d.pay) : 'Card';
  var parts = ['Return them to me', 'Save them for my inspection', 'Dispose of them'].indexOf(String(d.parts)) >= 0 ? String(d.parts) : 'Dispose of them';
  // The typed name plus the agree box is the electronic signature. An older page may still send a drawn one; keep it if so.
  var sigData = String(d.sig || ''), file = '';
  if (sigData && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(sigData) && sigData.length <= 300000) {
    var blob = Utilities.newBlob(Utilities.base64Decode(sigData.split(',')[1]), 'image/png', 'Signature ' + (snap.job.no || '') + ' ' + name + '.png');
    file = subFolder_('Estimates').createFile(blob).getId();
  }
  var sig = { name: name, at: new Date().toISOString(), choice: choice, cap: cap, pay: pay, parts: parts, approved: appr, total: tot, other: String(d.other || '').slice(0, 120), odo: String(d.odo || '').replace(/[^0-9]/g, '').slice(0, 7), file: file };
  if (snap.custParts) sig.noGuar = true;  // they checked: no guarantee with customer-supplied parts
  f.s.getRange(f.r, 5, 1, 2).setValues([['signed', JSON.stringify(sig)]]);
  var what = snap.kind === 'rec' ? 'Recommended work approved (' + appr.join(', ') + ')' : 'Estimate signed' + (hasOpt ? ' (recommended items approved: ' + (appr.length ? appr.join(', ') : 'none') + ')' : '');
  var label = choice === 'A' ? 'requested a written estimate' : choice === 'B' ? 'no written estimate, limit ' + money_(cap) : choice === 'C' ? 'did not request a written estimate' : 'signed';
  var ts = String(v[0]);
  try { appendMsg_(ts, { k: 'note', t: sig.at, x: what + ' by ' + name + ' (' + label + '). Total ' + money_(tot) + '. Old parts: ' + parts + '.', id: 'est-' + token + '-' + sig.at }); } catch (e) {}
  try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), what + ': ' + name + ' ' + money_(tot), name + ' signed for job #' + (snap.job.no || '') + ' (' + label + ').\nOld parts: ' + parts + '\nhttps://greatdaneautocare.github.io/great-dane-app/'); } catch (e) {}
  return estGet(token);
}
// Makes the invoice PDF in Drive (view-only link) for the amount on the Pay tab.
function makeInvoice(row, ts, o) {
  var sh = jobsSheet_(); guard_(sh, row, ts);
  o = o || {};
  var d = jobDoc_(row, ts, 'inv'), tz = ss_().getSpreadsheetTimeZone(), amt = Number(o.amt) || d.total;
  var em = estMap_()[String(ts)] || {}, sg = {};
  try { var es = estSheet_(), er = findIns_(es, ts); if (er) { sg = JSON.parse(String(es.getRange(er, 6).getValue() || '{}')) || {}; if (!sg.at) { var hs = JSON.parse(String(es.getRange(er, 7).getValue() || '[]')); if (hs.length) sg = hs[hs.length - 1].signature || {}; } } } catch (e) {}
  var sigParts = sg.parts || '', odo = String(o.odo || d.veh.odo || sg.odo || '').trim();
  if (!odo) throw new Error('Enter the odometer reading first. Florida requires it on the invoice.');
  var adj = Math.round((amt - d.total) * 100) / 100;
  // Florida s. 559.911: every service is itemized into labor and each part with its cost. Part costs come from the Parts page.
  var used = {}, keyOf = function (n) { return String(n || '').toLowerCase(); }, num = function (x) { var n = parseFloat(String(x == null ? '' : x).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : null; };
  var partsFor = function (l) { return d.parts.filter(function (p, i) { if (used[i]) return false; var hit = l.xp ? !p.s || !d.lines.some(function (m) { return keyOf(m.n) === keyOf(p.s); }) : keyOf(p.s) === keyOf(l.n); if (hit) used[i] = 1; return hit; }); };
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  var partRow = function (n, amt) { return '<tr><td class="ind">' + esc_(n) + '</td><td>Part (new)</td><td></td><td></td><td class="r">' + money_(amt) + '</td></tr>'; };
  var labRow = function (amt) { return '<tr><td class="ind">Labor</td><td>Labor</td><td></td><td></td><td class="r">' + money_(amt) + '</td></tr>'; };
  var firstRec = true;
  var rows = d.lines.map(function (l) {
    var ps = partsFor(l), head = '';
    if (l.rec && firstRec) { firstRec = false; head = '<tr><td colspan="5" style="background:#f6f6f6"><b>Recommended work you approved</b></td></tr>'; }
    if (l.xp) return head + ps.map(function (p) { return '<tr><td>' + esc_(p.n) + '</td><td>Part (new)</td><td class="r">' + l.q + '</td><td class="r">' + money_(l.p) + '</td><td class="r">' + money_(l.a) + '</td></tr>'; }).join('') +
      (ps.length ? '' : '<tr><td>' + esc_(l.n) + '</td><td>Part (new)</td><td class="r">' + l.q + '</td><td class="r">' + money_(l.p) + '</td><td class="r">' + money_(l.a) + '</td></tr>');
    var costs = ps.map(function (p) { return num(p.pr); }), known = ps.length && costs.every(function (c) { return c !== null; }), sum = known ? r2(costs.reduce(function (a, c) { return a + c; }, 0)) : 0;
    var lab, par, body = '';
    if (l.lab != null) { lab = l.lab; par = r2(l.a - lab); }
    else if (!ps.length) { lab = l.a; par = 0; }
    else if (known && sum <= l.a + 0.01) { par = sum; lab = r2(l.a - sum); }
    else { lab = null; par = null; }
    if (lab === null) body = '<tr><td class="ind">' + esc_(ps.map(function (p) { return p.n; }).join(', ')) + ' and labor</td><td>Parts (new) and labor</td><td></td><td></td><td class="r">' + money_(l.a) + '</td></tr>';
    else {
      if (lab > 0) body += labRow(lab);
      if (par > 0) body += known && Math.abs(sum - par) <= 0.05 ? ps.map(function (p, k) { return partRow(p.n, costs[k]); }).join('') : partRow(ps.length ? ps.map(function (p) { return p.n; }).join(', ') : 'Parts', par);
    }
    return head + '<tr><td><b>' + esc_(l.n) + '</b></td><td>Service</td><td class="r">' + l.q + '</td><td></td><td class="r"><b>' + money_(l.a) + '</b></td></tr>' + body;
  }).join('');
  var left = d.parts.filter(function (p, i) { return !used[i]; });
  if (left.length) rows += left.map(function (p) { return '<tr><td class="ind">' + esc_(p.n) + '</td><td>Part (new)</td><td></td><td></td><td class="r">Included above</td></tr>'; }).join('');
  // Items given at no cost must be listed too.
  rows += '<tr><td colspan="5" style="background:#f6f6f6"><b>Included at no charge</b></td></tr>' +
    ['Multi-point vehicle inspection' + (d.report ? ' with photo report' : ''), 'Fluid top-off', 'Tire pressure check and fill'].map(function (n) { return '<tr><td>' + esc_(n) + '</td><td>Service</td><td class="r">1</td><td class="r">$0.00</td><td class="r">$0.00</td></tr>'; }).join('');
  if (d.fee) rows += '<tr><td>Florida lead-acid battery fee (s. 403.7185, F.S.)</td><td>Fee</td><td class="r">' + d.batteries + '</td><td class="r">$1.50</td><td class="r">' + money_(d.fee) + '</td></tr>';
  if (adj) rows += '<tr><td>' + (adj < 0 ? 'Discount' : 'Additional approved work') + '</td><td></td><td></td><td></td><td class="r">' + money_(adj) + '</td></tr>';
  var dep = depPaid_(ts), due = Math.round((amt - dep) * 100) / 100;  // a parts deposit already paid comes off what is due
  var paid = o.paid ? 'Paid ' + money_(amt) + (o.method ? ' by ' + esc_(o.method) : '') : 'Balance due: ' + money_(due);
  var html = '<html><head><style>body{font-family:Arial,sans-serif;font-size:10pt;color:#141414;margin:28px}h1{font-size:18pt;margin:0}' +
    '.top{border-bottom:3px solid #CE460B;padding-bottom:8px;margin-bottom:12px}.m{color:#555;font-size:9pt}table{width:100%;border-collapse:collapse;margin-top:10px}' +
    'th{background:#eee;text-align:left;font-size:8.5pt;padding:5px}td{border-bottom:1px solid #ccc;padding:5px;font-size:9.5pt}.r{text-align:right}.ind{padding-left:18px;color:#444}.tot td{font-weight:bold;border:0}.box{border:1px solid #bbb;padding:8px;margin-top:10px}</style></head><body>' +
    '<div class="top"><h1>' + esc_(SHOP.name) + ' &mdash; INVOICE</h1><div class="m">' + [SHOP.legal, SHOP.addr, SHOP.phone, SHOP.email].filter(String).map(esc_).join(' &middot; ') + '</div>' +
    '<div class="m">FDACS Motor Vehicle Repair Registration #: <b>' + esc_(FDACS_REG || 'Pending') + '</b> &middot; Invoice #' + esc_(d.job.no) + ' &middot; Date: ' + Utilities.formatDate(new Date(), tz, 'MMM d, yyyy') + '</div></div>' +
    '<table><tr><td><b>Customer:</b> ' + esc_(d.job.name) + '<br>' + esc_(d.job.phone) + '<br>' + esc_(d.job.loc) + '</td><td><b>Vehicle:</b> ' + esc_([d.veh.year, d.veh.make, d.veh.model].join(' ')) + '<br>VIN: ' + esc_(d.veh.vin || '-') + '<br>Odometer: ' + esc_(odo || '-') + ' &middot; License plate: ' + esc_(o.tag || d.veh.tag || '-') + '</td></tr></table>' +
    '<div class="box"><b>Work performed:</b> ' + esc_(d.lines.map(function (l) { return l.n; }).join('; ')) + '. A multi-point inspection was completed' + (d.report ? ' and the report was sent to you' : '') + '.</div>' +
    '<table><tr><th>Description of work, parts and labor</th><th>Type</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr>' + rows + '</table>' +
    '<table class="tot"><tr><td class="r">Subtotal</td><td class="r" style="width:110px">' + money_(d.sub + d.fee + adj) + '</td></tr><tr><td class="r">Sales tax' + (d.taxIncluded ? '' : ' (' + d.taxRate + '%)') + '</td><td class="r">' + (d.taxIncluded ? 'Included in prices' : money_(d.tax)) + '</td></tr><tr><td class="r">TOTAL</td><td class="r">' + money_(amt) + '</td></tr>' + (dep > 0 ? '<tr><td class="r">Parts deposit paid</td><td class="r">-' + money_(dep) + '</td></tr>' : '') + '<tr><td class="r">' + paid + '</td><td></td></tr></table>' +
    (d.declined && d.declined.length ? '<p><b>Recommended work you declined:</b> ' + d.declined.map(esc_).join(', ') + '. Not done and not charged.</p>' : '') +
    '<div class="box"><b>Parts:</b> All replacement parts installed are new. No used, rebuilt or reconditioned parts were installed.<br>' +
    '<b>Guarantee:</b> ' + esc_(d.guarantee || GUARANTEE) + '.<br>' +
    '<b>Labor rate:</b> ' + money_(LABOR_RATE) + ' per hour.<br>' +
    '<b>Replaced parts:</b> ' + esc_(sigParts || 'Disposed of') + '.' + (em.status === 'signed' ? '<br><b>Estimate:</b> signed electronically by ' + esc_(em.name) + '.' : '') + '</div>' +
    (o.pay && !o.paid ? '<p style="font-size:11pt"><b>Pay online:</b> <a href="' + esc_(o.pay) + '">' + esc_(o.pay) + '</a></p>' : '') +
    '<p style="color:#CE460B;font-weight:bold">Thank you for choosing Great Dane Auto Care!</p></body></html>';
  var body = html.slice(html.indexOf('<div class="top">'), html.lastIndexOf('</div>') + 6);  // the invoice itself, for the customer's invoice page
  var pdf = Utilities.newBlob(html, 'text/html', 'invoice.html').getAs('application/pdf').setName('Invoice ' + d.job.no + ' - ' + d.job.name + ' - ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd') + '.pdf');
  var file = subFolder_('Invoices').createFile(pdf);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var s = invSheet_(), r = findIns_(s, ts);  // older invoice files stay in Drive, so a link already texted keeps working
  if (!r) r = Math.max(s.getLastRow(), 1) + 1;
  var url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
  s.getRange(r, 1).setNumberFormat('@').setValue(String(ts));
  if (s.getRange(1, 6).getValue() !== 'Made from') s.getRange(1, 6).setValue('Made from');
  s.getRange(r, 2, 1, 5).setValues([[new Date(), amt, url, file.getId(), String(o.key || '')]]);  // key: what the invoice was made from, so the app can tell when it is out of date
  // The customer's invoice page (i?code): the same invoice with card payment built in. The code stays the same when the invoice is remade.
  if (s.getRange(1, 7).getValue() !== 'Pay code') s.getRange(1, 7, 1, 3).setValues([['Pay code', 'Invoice page', 'Paid online']]);
  var pc = String(s.getRange(r, 7).getValue() || '');
  if (!/^[A-Za-z0-9]{10,}$/.test(pc)) { pc = code_(10); s.getRange(r, 7).setNumberFormat('@').setValue(pc); }
  s.getRange(r, 8).setValue(JSON.stringify({ html: body, amt: due, total: amt, dep: dep, paid: !!o.paid, method: o.method || '', pay: o.pay || '', no: d.job.no, name: d.job.name, ts: String(ts), made: new Date().toISOString() }));
  var pdfUrl = url;
  try { pdfUrl = shortUrl_(url); } catch (e) {}
  return { amt: amt, url: invUrl_(pc), pdf: pdfUrl, key: String(o.key || '') };
}

// ---------- Invoice page with card payment (i?code) ----------
// The page loads Square's card form; the card number goes straight to Square, which gives the page a one-time token.
// invPay charges that token for the invoice total (set here, never by the page) plus the tip the customer picked.
function invUrl_(code) { return LINK_BASE + 'i?' + code; }
function depPaid_(ts) {  // parts deposit already paid on this job's estimate
  var s = ss_().getSheetByName('Estimates'); if (!s || s.getLastColumn() < 8) return 0;
  var r = findIns_(s, String(ts)); if (!r) return 0;
  try { var v = String(s.getRange(r, 8).getValue() || ''); return v ? Number(JSON.parse(v).amt) || 0 : 0; } catch (e) { return 0; }
}
function cardReady_() { var p = PropertiesService.getScriptProperties(); return !!(SQUARE_APP_ID && String(p.getProperty('SQUARE_TOKEN') || '').trim() && String(p.getProperty('SQUARE_LOCATION') || '').trim()); }
function invFind_(code) {
  code = String(code || '').replace(/[^A-Za-z0-9]/g, '');
  if (code.length < 10 || code.length > 16) throw new Error('This invoice link is not complete. Please use the full link from your text message.');
  var s = ss_().getSheetByName('Invoices');
  if (s && s.getLastRow() > 1 && s.getLastColumn() >= 8) {
    var v = s.getRange(2, 7, s.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === code) {
      var r = i + 2, meta = {}, py = null;
      try { meta = JSON.parse(String(s.getRange(r, 8).getValue() || '{}')) || {}; } catch (e) {}
      try { var pv = String(s.getRange(r, 9).getValue() || ''); py = pv ? JSON.parse(pv) : null; } catch (e) {}
      return { s: s, r: r, code: code, meta: meta, paid: py, pdf: String(s.getRange(r, 4).getValue() || '') };
    }
  }
  throw new Error('This invoice link is not valid. Text ' + SHOP.name + ' at ' + SHOP.phone + ' for a new one.');
}
function jobPaidCell_(ts) {  // the Amount Paid cell of the job, or null
  var sh = jobsSheet_(), c = cols_(sh), tz = ss_().getSpreadsheetTimeZone(), n = lastJobRow_(sh);
  if (n < 2 || !c.paid) return null;
  var v = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) if (fmt_(v[i][0], tz) === String(ts)) return sh.getRange(i + 2, col_(c, 'paid'));
  return null;
}
function invGet(code) {
  var f = invFind_(code), m = f.meta, p = PropertiesService.getScriptProperties(), cell = null;
  try { cell = jobPaidCell_(m.ts); } catch (e) {}
  var paidAmt = cell ? cell.getValue() : '';
  var paid = f.paid ? f.paid : (m.paid || (paidAmt !== '' && paidAmt != null && Number(paidAmt) > 0)) ? { total: Number(paidAmt) || m.amt, method: m.method || '' } : null;
  var pdf = f.pdf; try { pdf = shortUrl_(f.pdf); } catch (e) {}
  var out = { html: m.html || '', amt: Number(m.amt) || 0, no: m.no || '', first: String(m.name || '').trim().split(/\s+/)[0], made: m.made || '', pdf: pdf, paid: paid,
    shop: { name: SHOP.name, addr: SHOP.addr, phone: SHOP.phone, email: SHOP.email, reg: FDACS_REG }, tips: TIP_CHOICES };
  if (!paid) {
    if (cardReady_()) out.card = { app: SQUARE_APP_ID, loc: String(p.getProperty('SQUARE_LOCATION') || '').trim(), sandbox: /^sandbox-/.test(SQUARE_APP_ID) };
    else if (m.pay) out.payLink = m.pay;
  }
  return out;
}
var DECLINE_ = { GENERIC_DECLINE: 'Your card was declined. Please try another card.', CVV_FAILURE: 'The security code (CVV) did not match. Please check it and try again.',
  ADDRESS_VERIFICATION_FAILURE: 'The ZIP code did not match your card. Please check it and try again.', INVALID_EXPIRATION: 'The expiration date is not valid. Please check it.',
  INSUFFICIENT_FUNDS: 'The card was declined for insufficient funds. Please try another card.', CARD_EXPIRED: 'This card has expired. Please try another card.',
  INVALID_CARD: 'The card number is not valid. Please check it.', CARD_NOT_SUPPORTED: 'This card type is not accepted. Please try another card.',
  CARD_DECLINED_VERIFICATION_REQUIRED: 'Your bank needs to verify this payment. Please try again and follow your bank\'s steps.', TRANSACTION_LIMIT: 'The card was declined for going over its limit. Please try another card.' };
function invPay(code, d) {
  d = d || {};
  var f = invFind_(code), m = f.meta;
  if (f.paid) return { total: f.paid.total, tip: f.paid.tip || 0, receipt: f.paid.receipt || '', card: f.paid.card || '', already: true };
  if (m.paid) throw new Error('This invoice is already paid. Thank you!');
  var cell = null; try { cell = jobPaidCell_(m.ts); } catch (e) {}
  if (cell && Number(cell.getValue()) > 0) throw new Error('This invoice is already paid. Thank you!');
  if (!cardReady_()) throw new Error('Card payments are not set up yet. Text ' + SHOP.phone + ' and we will send a pay link.');
  var cache = CacheService.getScriptCache(), ck = 'invfail_' + f.code, fails = Number(cache.get(ck) || 0);
  if (fails >= 8) throw new Error('Too many tries with this invoice. Please wait an hour, or text ' + SHOP.phone + '.');
  var cents = Math.round(Number(m.amt) * 100);
  if (!(cents > 0)) throw new Error('This invoice has no amount due.');
  var tip = Math.round(Number(d.tip) || 0);
  if (!(tip >= 0 && tip <= cents)) throw new Error('That tip amount is not valid.');
  if (d.total != null && Math.round(Number(d.total) * 100) !== cents + tip) throw new Error('This invoice was just updated. Please check the new total.');
  var src = String(d.src || ''), vt = String(d.vt || ''), ok = /^[A-Za-z0-9:_\-]{10,600}$/;
  if (!ok.test(src)) throw new Error('Your card details did not come through. Please try again.');
  var key = String(d.key || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  if (key.length < 16) key = Utilities.getUuid().replace(/-/g, '');
  var p = PropertiesService.getScriptProperties(), sq = sq_(), loc = String(p.getProperty('SQUARE_LOCATION') || '').trim();
  var body = { source_id: src, idempotency_key: ('i' + f.code + key).slice(0, 45), amount_money: { amount: cents, currency: 'USD' }, location_id: loc, autocomplete: true,
    reference_id: String(m.no || '').slice(0, 40), note: ('Invoice #' + (m.no || '') + ' - ' + (m.name || '')).slice(0, 500) };
  if (tip > 0) body.tip_money = { amount: tip, currency: 'USD' };
  if (vt && ok.test(vt)) body.verification_token = vt;
  var res = UrlFetchApp.fetch(sq.host + '/v2/payments', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + sq.token, 'Square-Version': '2024-10-17' }, payload: JSON.stringify(body) });
  var j = {}; try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  var pay = j.payment;
  if (!pay || !/^(COMPLETED|APPROVED)$/.test(String(pay.status))) {
    cache.put(ck, String(fails + 1), 3600);
    var er = (j.errors && j.errors[0]) || {};
    throw new Error(DECLINE_[er.code] || (res.getResponseCode() >= 500 ? 'Square had a problem. Please try again in a minute.' : 'The payment did not go through' + (er.detail ? ' (' + er.detail + ')' : '') + '. Please try again or use another card.'));
  }
  var cd = (pay.card_details && pay.card_details.card) || {};
  var rec = { id: pay.id, at: new Date().toISOString(), amt: cents / 100, tip: tip / 100, total: (cents + tip) / 100,
    card: [cd.card_brand ? String(cd.card_brand).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : '', cd.last_4 ? 'ending ' + cd.last_4 : ''].join(' ').trim(),
    receipt: String(pay.receipt_url || '') };
  f.s.getRange(f.r, 9).setValue(JSON.stringify(rec));
  try { if (cell && (cell.getValue() === '' || cell.getValue() == null)) cell.setValue(Math.round((rec.total + (Number(m.dep) || 0)) * 100) / 100); } catch (e) {}
  SpreadsheetApp.flush();
  try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Paid: ' + (m.name || '') + ' $' + rec.total.toFixed(2), (m.name || 'A customer') + ' paid invoice #' + (m.no || '') + ' on the invoice page: $' + rec.amt.toFixed(2) + (rec.tip ? ' + $' + rec.tip.toFixed(2) + ' tip' : '') + ' = $' + rec.total.toFixed(2) + (rec.card ? ' (' + rec.card + ')' : '') + '. It is marked Paid in your Job Board.\nhttps://greatdaneautocare.github.io/great-dane-app/'); } catch (e) {}
  return { total: rec.total, tip: rec.tip, receipt: rec.receipt, card: rec.card };
}
