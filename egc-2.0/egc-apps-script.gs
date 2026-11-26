/**
 * EGC 2.0 – Google Apps Script Backend
 * Version: 2.0.0
 *
 * OPSÆTNING:
 * 1. Opret nyt Google Sheets-regneark
 * 2. Gå til Udvidelser → Apps Script
 * 3. Indsæt denne kode og gem
 * 4. Deploy → Ny deployment → Web-app
 *    - Kør som: Mig (din Google-konto)
 *    - Hvem har adgang: Alle (offentlig)
 * 5. Kopiér URL og indsæt i index.html → CFG.APPS_SCRIPT_URL
 *
 * ARKSTRUKTUR (oprettes automatisk første gang):
 * - Ark "Banestatus": status, besked, timestamp, adminNavn
 * - Ark "Infobar": id, tekst, type, publiceretDato, udlobDato, aktiv
 * - Ark "Popup": id, titel, tekst, type, publiceretDato, udlobDato, aktiv
 * - Ark "Arrangementer": id, titel, dato, tid, sted, beskrivelse, kapacitet, status, sprogDA, sprogEN, sprogDE, udlobDato
 * - Ark "Tilmeldinger": id, arrangementId, navn, email, telefon, tidspunkt, bekraeftet
 * - Ark "Frivillige": id, titel, dato, kontaktNavn, kontaktEmail, beskrivelse, aktiv
 * - Ark "FrivilligTilmeldinger": id, opgaveId, navn, email, telefon, tidspunkt
 * - Ark "Turneringer": id, titel, dato, type, tags, golfboxUrl, beskrivelse, aktiv, udlobDato
 * - Ark "WeatherCache": sidstOpdateret, data (JSON)
 * - Ark "AdminLog": tidspunkt, handling, administrator
 */

// ── Konfiguration ─────────────────────────────────────────────────────────────
const CONFIG = {
  ADMIN_PASSWORD_HASH: PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD_HASH'),
  SESSION_TTL_HOURS: 8,
  CORS_ORIGIN: '*', // Sæt til din GitHub Pages URL for bedre sikkerhed
  GDPR_RETENTION_DAYS: 365,
  TIMEZONE: 'Europe/Copenhagen',

  // Ark-navne
  SHEETS: {
    BANESTATUS: 'Banestatus',
    INFOBAR: 'Infobar',
    POPUP: 'Popup',
    ARRANGEMENTER: 'Arrangementer',
    TILMELDINGER: 'Tilmeldinger',
    FRIVILLIGE: 'Frivillige',
    FRIVILLIG_TILMELDINGER: 'FrivilligTilmeldinger',
    TURNERINGER: 'Turneringer',
    WEATHER_CACHE: 'WeatherCache',
    ADMIN_LOG: 'AdminLog'
  }
};

// ── Hoved-router ──────────────────────────────────────────────────────────────
function doGet(e) {
  try {
    const action = e.parameter.action || 'status';
    const lang = e.parameter.lang || 'da';

    switch (action) {
      case 'status':        return jsonResponse(getPublicStatus(lang));
      case 'events':        return jsonResponse(getPublicEvents(lang));
      case 'volunteers':    return jsonResponse(getPublicVolunteers());
      case 'tournaments':   return jsonResponse(getPublicTournaments());
      case 'infobar':       return jsonResponse(getPublicInfobar(lang));
      case 'popup':         return jsonResponse(getPublicPopup(lang));
      case 'health':        return jsonResponse({ ok: true, version: '2.0.0' });
      default:              return jsonResponse({ error: 'Ukendt handling' }, 400);
    }
  } catch (err) {
    logError(err);
    return jsonResponse({ error: 'Serverfejl' }, 500);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action || '';
    const token = body.token || '';

    // Åbne handlinger (ingen login)
    switch (action) {
      case 'register':          return jsonResponse(registerForEvent(body));
      case 'unregister':        return jsonResponse(unregisterFromEvent(body));
      case 'volunteerSignup':   return jsonResponse(volunteerSignup(body));
      case 'adminLogin':        return jsonResponse(adminLogin(body));
    }

    // Beskyttede handlinger (kræver admin-token)
    if (!validateAdminToken(token)) {
      return jsonResponse({ error: 'Ikke autoriseret' }, 401);
    }

    switch (action) {
      case 'updateCourseStatus':    return jsonResponse(updateCourseStatus(body));
      case 'saveInfobar':           return jsonResponse(saveInfobar(body));
      case 'savePopup':             return jsonResponse(savePopup(body));
      case 'saveEvent':             return jsonResponse(saveEvent(body));
      case 'deleteEvent':           return jsonResponse(deleteItem(CONFIG.SHEETS.ARRANGEMENTER, body.id));
      case 'saveVolunteer':         return jsonResponse(saveVolunteer(body));
      case 'deleteVolunteer':       return jsonResponse(deleteItem(CONFIG.SHEETS.FRIVILLIGE, body.id));
      case 'saveTournament':        return jsonResponse(saveTournament(body));
      case 'deleteTournament':      return jsonResponse(deleteItem(CONFIG.SHEETS.TURNERINGER, body.id));
      case 'exportRegistrations':   return jsonResponse(exportRegistrations(body));
      case 'deleteExpiredGdpr':     return jsonResponse(deleteExpiredGdprData());
      case 'adminLogout':           return jsonResponse(adminLogout(token));
      default:                      return jsonResponse({ error: 'Ukendt admin-handling' }, 400);
    }
  } catch (err) {
    logError(err);
    return jsonResponse({ error: 'Serverfejl: ' + err.message }, 500);
  }
}

// ── Offentlige GET-handlers ───────────────────────────────────────────────────
function getPublicStatus(lang) {
  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(CONFIG.SHEETS.BANESTATUS);
  if (!sh || sh.getLastRow() < 2) {
    return { status: 'unknown', besked: '', timestamp: null };
  }
  const row = sh.getRange(2, 1, 1, 4).getValues()[0];
  return {
    status: row[0] || 'unknown',   // open | closed | limited | unknown
    besked: row[1] || '',
    timestamp: row[2] ? row[2].toISOString() : null,
    adminNavn: row[3] || ''
  };
}

function getPublicEvents(lang) {
  ensureSheets();
  const now = nowCph();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.ARRANGEMENTER);
  if (!sh || sh.getLastRow() < 2) return { events: [] };

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues();
  const events = rows
    .filter(r => r[0] && r[7] !== 'deleted')
    .filter(r => !r[11] || new Date(r[11]) > now)   // udlobDato
    .filter(r => !r[4] || new Date(r[4]) >= now)    // dato >= nu (inkl. arkiv-filter separat)
    .map(r => ({
      id: r[0],
      titel: r[lang === 'en' ? 9 : lang === 'de' ? 10 : 1] || r[1],
      dato: r[2] ? formatDateCph(new Date(r[2])) : '',
      datoRaw: r[2] ? new Date(r[2]).toISOString() : '',
      tid: r[3] || '',
      sted: r[4] || '',
      beskrivelse: r[lang === 'en' ? 9 : lang === 'de' ? 10 : 5] || r[5],
      kapacitet: r[6] || null,
      status: r[7] || 'draft',
      tilmeldingsFrist: r[11] ? new Date(r[11]).toISOString() : null
    }))
    .filter(e => e.status === 'published')
    .sort((a, b) => a.datoRaw.localeCompare(b.datoRaw));

  return { events };
}

function getPublicVolunteers() {
  ensureSheets();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.FRIVILLIGE);
  if (!sh || sh.getLastRow() < 2) return { volunteers: [] };

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues();
  const volunteers = rows
    .filter(r => r[0] && r[6] === true)
    .map(r => ({
      id: r[0],
      titel: r[1],
      dato: r[2] ? formatDateCph(new Date(r[2])) : '',
      kontaktNavn: r[3],
      kontaktEmail: r[4],
      beskrivelse: r[5]
    }));

  return { volunteers };
}

function getPublicTournaments() {
  ensureSheets();
  const now = nowCph();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.TURNERINGER);
  if (!sh || sh.getLastRow() < 2) return { tournaments: [] };

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues();
  const tournaments = rows
    .filter(r => r[0] && r[7] === true)
    .filter(r => !r[8] || new Date(r[8]) > now)
    .map(r => ({
      id: r[0],
      titel: r[1],
      dato: r[2] ? formatDateCph(new Date(r[2])) : '',
      datoRaw: r[2] ? new Date(r[2]).toISOString() : '',
      type: r[3],
      tags: r[4] ? r[4].split(',') : [],
      golfboxUrl: r[5] || 'https://www.golfbox.dk',
      beskrivelse: r[6]
    }))
    .sort((a, b) => a.datoRaw.localeCompare(b.datoRaw));

  return { tournaments };
}

function getPublicInfobar(lang) {
  ensureSheets();
  const now = nowCph();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.INFOBAR);
  if (!sh || sh.getLastRow() < 2) return { messages: [] };

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues();
  const messages = rows
    .filter(r => r[0] && r[5] === true)
    .filter(r => !r[3] || new Date(r[3]) <= now)
    .filter(r => !r[4] || new Date(r[4]) > now)
    .map(r => ({ id: r[0], tekst: r[1], type: r[2] || 'info' }));

  return { messages };
}

function getPublicPopup(lang) {
  ensureSheets();
  const now = nowCph();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.POPUP);
  if (!sh || sh.getLastRow() < 2) return { popup: null };

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues();
  const active = rows
    .filter(r => r[0] && r[5] === true)
    .filter(r => !r[3] || new Date(r[3]) <= now)
    .filter(r => !r[4] || new Date(r[4]) > now);

  if (!active.length) return { popup: null };
  const r = active[0];
  return { popup: { id: r[0], titel: r[1], tekst: r[2], type: r[3] || 'info' } };
}

// ── POST-handlers ─────────────────────────────────────────────────────────────
function adminLogin(body) {
  const { password } = body;
  const storedHash = CONFIG.ADMIN_PASSWORD_HASH;

  if (!storedHash) {
    return { error: 'Admin ikke konfigureret. Se INSTALLATIONSVEJLEDNING.' };
  }

  // Enkel hash-sammenligning (SHA-256 via Utilities)
  const inputHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password,
    Utilities.Charset.UTF_8
  ).map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');

  if (inputHash !== storedHash) {
    Utilities.sleep(500); // Forsinkelse mod brute force
    return { ok: false, error: 'Forkert adgangskode' };
  }

  const token = Utilities.getUuid();
  const expires = new Date(Date.now() + CONFIG.SESSION_TTL_HOURS * 3600000).toISOString();
  PropertiesService.getScriptProperties().setProperty('admin_token_' + token, expires);

  logAdmin('LOGIN', 'Admin loggede ind');
  return { ok: true, token, expires };
}

function adminLogout(token) {
  PropertiesService.getScriptProperties().deleteProperty('admin_token_' + token);
  return { ok: true };
}

function validateAdminToken(token) {
  if (!token) return false;
  const expires = PropertiesService.getScriptProperties().getProperty('admin_token_' + token);
  if (!expires) return false;
  if (new Date(expires) < new Date()) {
    PropertiesService.getScriptProperties().deleteProperty('admin_token_' + token);
    return false;
  }
  return true;
}

function updateCourseStatus(body) {
  ensureSheets();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.BANESTATUS);

  // Ryd og skriv ny status
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 4).clearContent();
  sh.getRange(2, 1, 1, 4).setValues([[
    body.status || 'unknown',
    body.besked || '',
    new Date(),
    body.adminNavn || 'Admin'
  ]]);

  logAdmin('COURSE_STATUS', 'Banestatus opdateret: ' + body.status);
  return { ok: true };
}

function saveInfobar(body) {
  return saveToSheet(CONFIG.SHEETS.INFOBAR, body, [
    'id', 'tekst', 'type', 'publiceretDato', 'udlobDato', 'aktiv'
  ]);
}

function savePopup(body) {
  return saveToSheet(CONFIG.SHEETS.POPUP, body, [
    'id', 'titel', 'tekst', 'publiceretDato', 'udlobDato', 'aktiv'
  ]);
}

function saveEvent(body) {
  return saveToSheet(CONFIG.SHEETS.ARRANGEMENTER, body, [
    'id', 'titel', 'dato', 'tid', 'sted', 'beskrivelse',
    'kapacitet', 'status', 'sprogDA', 'sprogEN', 'sprogDE', 'udlobDato'
  ]);
}

function saveVolunteer(body) {
  return saveToSheet(CONFIG.SHEETS.FRIVILLIGE, body, [
    'id', 'titel', 'dato', 'kontaktNavn', 'kontaktEmail', 'beskrivelse', 'aktiv'
  ]);
}

function saveTournament(body) {
  return saveToSheet(CONFIG.SHEETS.TURNERINGER, body, [
    'id', 'titel', 'dato', 'type', 'tags', 'golfboxUrl', 'beskrivelse', 'aktiv', 'udlobDato'
  ]);
}

function registerForEvent(body) {
  const { arrangementId, navn, email, telefon } = body;
  if (!arrangementId || !navn || !email) return { error: 'Mangler påkrævede felter' };

  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Tjek kapacitet
  const evSh = ss.getSheetByName(CONFIG.SHEETS.ARRANGEMENTER);
  const evRows = evSh ? evSh.getDataRange().getValues() : [];
  const evRow = evRows.find(r => r[0] == arrangementId);
  if (!evRow) return { error: 'Arrangement ikke fundet' };
  const kapacitet = evRow[6];

  const tilSh = ss.getSheetByName(CONFIG.SHEETS.TILMELDINGER);
  const tilRows = tilSh ? tilSh.getDataRange().getValues() : [];

  // Tjek dobbeltregistrering
  const existing = tilRows.slice(1).find(r => r[1] == arrangementId && r[3] === email);
  if (existing) return { error: 'duplicate', message: 'Allerede tilmeldt' };

  // Tjek kapacitet
  if (kapacitet) {
    const count = tilRows.slice(1).filter(r => r[1] == arrangementId && r[6] !== 'cancelled').length;
    if (count >= kapacitet) return { error: 'full', message: 'Fuldt tilmeldt' };
  }

  const id = genId();
  const now = new Date();
  tilSh.appendRow([id, arrangementId, navn, email, telefon || '', now.toISOString(), 'confirmed']);

  logAdmin('REGISTER', 'Tilmelding: ' + navn + ' → ' + arrangementId);
  return { ok: true, id, message: 'Tilmelding bekræftet' };
}

function unregisterFromEvent(body) {
  const { arrangementId, email } = body;
  if (!arrangementId || !email) return { error: 'Mangler felter' };

  ensureSheets();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.TILMELDINGER);
  if (!sh) return { error: 'Ingen tilmeldinger' };

  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][1] == arrangementId && rows[i][3] === email && rows[i][6] !== 'cancelled') {
      sh.getRange(i + 1, 7).setValue('cancelled');
      return { ok: true };
    }
  }
  return { error: 'Tilmelding ikke fundet' };
}

function volunteerSignup(body) {
  const { opgaveId, navn, email, telefon } = body;
  if (!opgaveId || !navn || !email) return { error: 'Mangler felter' };

  ensureSheets();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.FRIVILLIG_TILMELDINGER);

  // Tjek dobbelt
  if (sh && sh.getLastRow() > 1) {
    const rows = sh.getDataRange().getValues().slice(1);
    if (rows.find(r => r[1] == opgaveId && r[3] === email)) {
      return { error: 'duplicate' };
    }
  }

  sh.appendRow([genId(), opgaveId, navn, email, telefon || '', new Date().toISOString()]);
  return { ok: true };
}

function exportRegistrations(body) {
  const { arrangementId } = body;
  ensureSheets();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.TILMELDINGER);
  if (!sh) return { data: [] };

  const rows = sh.getDataRange().getValues().slice(1);
  const filtered = arrangementId
    ? rows.filter(r => r[1] == arrangementId)
    : rows;

  return {
    data: filtered.map(r => ({
      id: r[0], arrangementId: r[1], navn: r[2],
      email: r[3], telefon: r[4], tidspunkt: r[5], status: r[6]
    }))
  };
}

function deleteExpiredGdprData() {
  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cutoff = new Date(Date.now() - CONFIG.GDPR_RETENTION_DAYS * 86400000);
  let deleted = 0;

  [CONFIG.SHEETS.TILMELDINGER, CONFIG.SHEETS.FRIVILLIG_TILMELDINGER].forEach(shName => {
    const sh = ss.getSheetByName(shName);
    if (!sh || sh.getLastRow() < 2) return;

    const rows = sh.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) {
      const tidspunkt = rows[i][5];
      if (tidspunkt && new Date(tidspunkt) < cutoff) {
        sh.deleteRow(i + 1);
        deleted++;
      }
    }
  });

  logAdmin('GDPR_CLEANUP', deleted + ' poster slettet (ældre end ' + CONFIG.GDPR_RETENTION_DAYS + ' dage)');
  return { ok: true, deleted };
}

// ── Hjælpefunktioner ──────────────────────────────────────────────────────────
function saveToSheet(shName, body, fields) {
  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(shName);

  const id = body.id || genId();
  const values = fields.map(f => {
    if (f === 'id') return id;
    const v = body[f];
    if (v instanceof Date) return v;
    if (typeof v === 'boolean') return v;
    return v !== undefined ? v : '';
  });

  // Opdatér eksisterende eller tilføj ny
  if (sh.getLastRow() > 1) {
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] == id) {
        sh.getRange(i + 1, 1, 1, values.length).setValues([values]);
        return { ok: true, id };
      }
    }
  }
  sh.appendRow(values);
  return { ok: true, id };
}

function deleteItem(shName, id) {
  if (!id) return { error: 'Ingen id' };
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(shName);
  if (!sh) return { error: 'Ark ikke fundet' };

  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] == id) { sh.deleteRow(i + 1); return { ok: true }; }
  }
  return { error: 'Ikke fundet' };
}

function genId() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function nowCph() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: CONFIG.TIMEZONE }));
}

function formatDateCph(date) {
  return Intl.DateTimeFormat('da-DK', {
    timeZone: CONFIG.TIMEZONE,
    day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);
}

function jsonResponse(data, statusCode) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

function logAdmin(handling, detalje) {
  try {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEETS.ADMIN_LOG);
    if (sh) sh.appendRow([new Date().toISOString(), handling, detalje]);
  } catch(e) {}
}

function logError(err) {
  console.error('[EGC Apps Script] ' + err.message, err.stack);
}

// ── Ark-opsætning ─────────────────────────────────────────────────────────────
function ensureSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const headers = {
    [CONFIG.SHEETS.BANESTATUS]: ['status', 'besked', 'timestamp', 'adminNavn'],
    [CONFIG.SHEETS.INFOBAR]: ['id', 'tekst', 'type', 'publiceretDato', 'udlobDato', 'aktiv'],
    [CONFIG.SHEETS.POPUP]: ['id', 'titel', 'tekst', 'publiceretDato', 'udlobDato', 'aktiv'],
    [CONFIG.SHEETS.ARRANGEMENTER]: ['id', 'titel', 'dato', 'tid', 'sted', 'beskrivelse', 'kapacitet', 'status', 'sprogDA', 'sprogEN', 'sprogDE', 'udlobDato'],
    [CONFIG.SHEETS.TILMELDINGER]: ['id', 'arrangementId', 'navn', 'email', 'telefon', 'tidspunkt', 'status'],
    [CONFIG.SHEETS.FRIVILLIGE]: ['id', 'titel', 'dato', 'kontaktNavn', 'kontaktEmail', 'beskrivelse', 'aktiv'],
    [CONFIG.SHEETS.FRIVILLIG_TILMELDINGER]: ['id', 'opgaveId', 'navn', 'email', 'telefon', 'tidspunkt'],
    [CONFIG.SHEETS.TURNERINGER]: ['id', 'titel', 'dato', 'type', 'tags', 'golfboxUrl', 'beskrivelse', 'aktiv', 'udlobDato'],
    [CONFIG.SHEETS.WEATHER_CACHE]: ['sidstOpdateret', 'data'],
    [CONFIG.SHEETS.ADMIN_LOG]: ['tidspunkt', 'handling', 'detalje']
  };

  Object.entries(headers).forEach(([name, cols]) => {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, cols.length).setValues([cols]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, cols.length).setBackground('#1a2e1a').setFontColor('#ffffff').setFontWeight('bold');
    }
  });
}

// ── Trigger: Auto-oprydning ───────────────────────────────────────────────────
function setupTrigger() {
  // Kør denne funktion manuelt én gang for at sætte daglig oprydning op
  ScriptApp.newTrigger('dailyCleanup')
    .timeBased().everyDays(1).atHour(2).create();
}

function dailyCleanup() {
  deleteExpiredGdprData();
  // Fremtidigt: notificér admin om udløbende content
}

/**
 * INSTALLER ADMIN-ADGANGSKODE:
 * 1. I Apps Script: Kør setAdminPassword() med din ønskede adgangskode
 * 2. Eller: Gå til Projektindstillinger → Scriptegenskaber → Tilføj ADMIN_PASSWORD_HASH
 *
 * Generer hash:
 * - Åbn browser-konsol: crypto.subtle.digest('SHA-256', new TextEncoder().encode('DIN_KODE'))
 *   .then(b => Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join(''))
 *   .then(console.log)
 */
function setAdminPassword(password) {
  // Kald manuelt: setAdminPassword('DIN_SIKRE_KODE')
  if (!password) { Logger.log('Angiv adgangskode som parameter'); return; }
  const hash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password,
    Utilities.Charset.UTF_8
  ).map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSWORD_HASH', hash);
  Logger.log('Hash gemt: ' + hash.slice(0, 8) + '...');
}
