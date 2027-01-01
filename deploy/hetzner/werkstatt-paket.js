// Läuft im App-Container (`node - < werkstatt-paket.js`) und schreibt die FREIGESCHALTETEN Werkstatt-Figuren nach stdout,
// damit Testläufe sie vom Branch live-save übernehmen. Nur lesen. Nie dabei: Entwürfe, Originaltexte, Bild-Prompts.
const fs = require("fs");
const path = require("path");
const ordner = path.join(path.dirname(process.env.OLY_APP_SQLITE_PATH || "/app/data/persistence/oly-app.sqlite"), "werkstatt");
const lese = (name, leer) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ordner, name), "utf8"));
  } catch (fehler) {
    if (fehler.code === "ENOENT") return leer;
    throw fehler;
  }
};
const frei = lese("freigeschaltet.json", { version: 1, stand: 0, figuren: {} });
const aktiv = Object.fromEntries(Object.entries(frei.figuren).filter(([, f]) => !f.zurueckgezogenAm));
const eigene = lese("eigene.json", { version: 1, figuren: {} }).figuren;
const figuren = {};
for (const id of Object.keys(aktiv)) {
  const e = eigene[id];
  if (!e) continue;
  const { direkt, mappe = {}, ...rest } = e;
  figuren[id] = { ...rest, mappe: { optik: mappe.optik, kampfart: mappe.kampfart, beziehungen: mappe.beziehungen } };
}
process.stdout.write(JSON.stringify({ version: 1, freigeschaltet: { ...frei, figuren: aktiv }, eigene: { version: 1, figuren } }));
