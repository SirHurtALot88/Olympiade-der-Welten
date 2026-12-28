/**
 * Läuft per `--require` in jedem Prozess des Wächters (auch in den Rechen-Kindprozessen, über NODE_OPTIONS): zählt an der Datenbank,
 * wie oft der ganze Spielstand gelesen und geschrieben wird, und ersetzt `next/headers`, damit die API-Funktionen ohne Server laufen.
 * Kein Produktcode wird geändert, deshalb zählt main genauso wie der PR.
 */
const Module = require("node:module");
const fs = require("node:fs");
const path = require("node:path");

const z = (globalThis.__olyWaechter ??= { gelesen: 0, geschrieben: 0, zeilen: 0, bytes: 0 });
const ordner = process.env.OLY_WAECHTER_DIR;

function umhuelle(statement, sql) {
  const ganzGelesen = /^SELECT player_id, payload_json FROM players WHERE save_id = \? ORDER BY/.test(sql);
  const ganzGeschrieben = /^INSERT INTO saves\s*\(/.test(sql);
  const schreibt = /^(INSERT|UPDATE|DELETE)/.test(sql);
  if (!ganzGelesen && !schreibt) return statement;
  for (const methode of ["all", "get", "run", "iterate"]) {
    const original = statement[methode];
    statement[methode] = function (...args) {
      if (ganzGelesen) z.gelesen += 1;
      if (ganzGeschrieben) z.geschrieben += 1;
      const ergebnis = original.apply(this, args);
      if (schreibt && methode === "run") {
        z.zeilen += ergebnis.changes;
        if (ergebnis.changes) for (const a of args) if (typeof a === "string" || Buffer.isBuffer(a)) z.bytes += a.length;
      }
      return ergebnis;
    };
  }
  return statement;
}

const laden = Module._load;
let datenbank = null;
Module._load = function (anfrage, eltern, ...rest) {
  if (anfrage === "next/headers") {
    return { cookies: async () => ({ get: () => undefined, set() {}, delete() {} }), headers: async () => new Headers() };
  }
  const modul = laden.call(this, anfrage, eltern, ...rest);
  if (anfrage !== "better-sqlite3") return modul;
  if (datenbank) return datenbank;
  const prepare = modul.prototype.prepare;
  modul.prototype.prepare = function (sql) {
    return umhuelle(prepare.call(this, sql), String(sql).trim());
  };
  datenbank = modul;
  return modul;
};

// Jeder andere Prozess (Rechen-Kinder, Saisonwechsel-Station) meldet beim Ende Zähler und Speicherspitze.
if (ordner && process.env.OLY_WAECHTER_HAUPT !== String(process.pid)) {
  process.on("exit", () => {
    try {
      fs.writeFileSync(path.join(ordner, `kind-${process.pid}.json`), JSON.stringify({ ...z, spitzeKb: process.resourceUsage().maxRSS, argv: process.argv.slice(1, 3) }));
    } catch {
      /* Ordner schon weg */
    }
  });
}
