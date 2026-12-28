// Legt einen Eintrag in apps/kartenschmiede/sammlung/bestand.json an oder ändert ihn und verkleinert ein Foto dazu.
// Aufruf: node scripts/sammlung-eintrag.mjs --id=<id> [--name=…] [--status=unbemalt|grundiert|bemalt] [--rolle=held|gegner|offen]
//         [--anzahl=N] [--herkunft=…] [--maps=1,2] [--karte=<kartenId>] [--notiz=…] [--foto=<bild>] [--loeschen]
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : []; }).filter(x => x.length));
const ordner = path.join(import.meta.dirname, "..", "apps", "kartenschmiede", "sammlung");
const datei = path.join(ordner, "bestand.json");
if (!arg.id || !/^[a-z0-9-]{8,64}$/i.test(arg.id)) { console.error("--id=<8-64 Zeichen a-z 0-9 ->  fehlt oder ist ungültig"); process.exit(1); }

const bestand = JSON.parse(fs.readFileSync(datei, "utf8"));
const i = bestand.minis.findIndex(m => m.id === arg.id);
const fotoPfad = path.join(ordner, "fotos", `${arg.id}.jpg`);
if (arg.loeschen) {
  if (i >= 0) bestand.minis.splice(i, 1);
  fs.rmSync(fotoPfad, { force: true });
} else {
  const alt = i >= 0 ? bestand.minis[i] : { id: arg.id, status: "unbemalt", rolle: "offen", anzahl: 1 };
  const neu = { ...alt };
  if (arg.name) neu.name = arg.name;
  for (const k of ["status", "rolle", "herkunft", "notiz"]) if (typeof arg[k] === "string") neu[k] = arg[k];
  if (arg.anzahl) neu.anzahl = Number(arg.anzahl);
  if (arg.maps) neu.maps = String(arg.maps).split(",").map(Number).filter(Number.isInteger);
  if (arg.karte) neu.kartenId = arg.karte;
  if (!neu.name) { console.error("Neuer Eintrag braucht --name"); process.exit(1); }
  if (i >= 0) bestand.minis[i] = neu; else bestand.minis.push(neu);
  if (arg.foto) {
    fs.mkdirSync(path.dirname(fotoPfad), { recursive: true });
    // rotate() liest die EXIF-Drehung, 720 px reichen für Raster und Dialog, JPEG bleibt klein
    await sharp(arg.foto).rotate().resize(720, 720, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toFile(fotoPfad);
  }
}
bestand.stand = new Date().toISOString().slice(0, 10);
fs.writeFileSync(datei, JSON.stringify(bestand, null, 2) + "\n");
console.log(arg.loeschen ? "entfernt" : "gespeichert", arg.id);
