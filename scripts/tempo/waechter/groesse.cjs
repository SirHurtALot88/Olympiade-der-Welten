/** Größe eines Spielstands: alle Inhalte (`payload_json`), ohne leere Datenbankseiten. */
const Database = require("better-sqlite3");

module.exports.standGroesseKb = function standGroesseKb(datei, saveId) {
  const db = new Database(datei, { readonly: true });
  let summe = 0;
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) {
    const spalten = db.prepare(`PRAGMA table_info("${name}")`).all().map((s) => s.name);
    if (!spalten.includes("payload_json") || !spalten.includes("save_id")) continue;
    summe += db.prepare(`SELECT COALESCE(SUM(LENGTH(CAST(payload_json AS BLOB))), 0) AS n FROM "${name}" WHERE save_id = ?`).get(saveId).n;
  }
  db.close();
  return Math.round(summe / 1024);
};
