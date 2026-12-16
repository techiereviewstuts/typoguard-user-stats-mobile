/**
 * TypoGuard Stats — password-gated read API for the stats Google Sheet.
 *
 * This is an ADDITIONAL file in the same Apps Script project as the existing
 * importStats script — it does not touch or replace it.
 *
 * Setup:
 *  1. Open the sheet → Extensions → Apps Script.
 *  2. File → New → Script file → name it "ReadApi" → paste this file's
 *     contents. Your existing Code.gs (importStats, triggers, etc.) stays
 *     exactly as it is.
 *  3. Project Settings (gear icon) → Script Properties → add a property
 *     named APP_PASSWORD with the password you want to require. This value
 *     stays on Google's servers — it is never written to the public repo.
 *  4. Deploy → New deployment → type "Web app".
 *       Execute as: Me
 *       Who has access: Anyone
 *  5. Copy the resulting /exec URL back to me — it's not secret, just a
 *     public endpoint address (the password is what actually protects it).
 *
 * The script runs as the sheet's owner, so it can read the sheet even after
 * the sheet itself is restricted to that owner's account only. The only way
 * in from the outside is the password check below.
 */

var SHEET_NAMES = ['Overview', 'Daily', 'Funnel', 'Monthly by User', 'Yearly by User', 'By Country', 'By Language'];

function doPost(e) {
  return handleRequest(e);
}

function doGet(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  try {
    var expected = PropertiesService.getScriptProperties().getProperty('APP_PASSWORD');
    var given = (e && e.parameter && e.parameter.password) || '';
    if (!expected || given !== expected) {
      return jsonOutput({ ok: false, error: 'unauthorized' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var data = {};
    SHEET_NAMES.forEach(function (name) {
      var sheet = ss.getSheetByName(name);
      data[name] = sheet ? sheet.getDataRange().getDisplayValues() : [];
    });

    return jsonOutput({ ok: true, data: data });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
