/**
 * Demo-Entwürfe für die Seite „Karten einstellen“ (Messung, Screenshots) -- erfundene Daten, nur lokal.
 *   LEC_SQLITE_PATH=/tmp/x npx tsx scripts/seed-einstellen-demo.ts [Anzahl=100]
 * Jedes Foto ist ein ~1,5-3 MB großes Rauschbild (wie ein Handyfoto), damit Ladezeiten realistisch sind.
 */
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { loadDotEnv } from "./_env";
import { pruefStandVon } from "../src/lib/einstellen/entwuerfe";

loadDotEnv();
import path from "node:path";
const prisma = new PrismaClient({ datasourceUrl: `file:${path.resolve(process.env.LEC_SQLITE_PATH ?? "data/lec.sqlite")}` });
const N = Number(process.argv[2] || 100);
const SELT = ["Ultra Rare", "Secret Rare", "Super Rare", "Quarter Century Secret Rare", "Prismatic Secret Rare"];

async function foto(i: number) {
  const w = 1800, h = 2400;
  const raw = Buffer.alloc(w * h * 3);
  for (let p = 0; p < raw.length; p++) raw[p] = (p * 31 + i * 17 + ((p >> 7) ^ (p * 13))) & 255;
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 85 }).toBuffer();
}

async function main() {
  await prisma.einstellEntwurf.deleteMany({});
  const bild = await foto(1);
  console.log("Foto", Math.round(bild.length / 1024), "KB");
  for (let i = 0; i < N; i++) {
    const code = `DEMO-DE${String(i + 1).padStart(3, "0")}`;
    const seltenheit = SELT[i % SELT.length];
    const geprueft = i % 3 !== 0;
    const alt = (n: number) => ({ idProduct: 1000 + i * 10 + n, version: n + 1, seltenheit: SELT[(i + n) % SELT.length], trend: 1.5 + n, avg1: 1.4, avg7: 1.3, avg30: 1.2, link: "https://www.cardmarket.com/de", direkt: n === 0, gewaehlt: n === 0 });
    const daten = {
        status: geprueft ? "geprueft" : "entwurf",
        code, name: `Demokarte ${i + 1}`, seltenheit, auflage: "1st", zustand: "NM", pack: 1,
        titel: `Yu-Gi-Oh! ${code} Demokarte ${i + 1} ${seltenheit} NM 1st`,
        preis: 4.99 + (i % 12), menge: 1 + (i % 3), steuersatz: "19",
        merkmale: JSON.stringify({ steuer: { topf: "19 % ab 1.1.2027 (Display-Ware)" }, preis: { marge: 28, marktwert: 1.21, gewinn: 1.5, ekRechnung: 0.5, cm: { trend: 1.44, avg1: 1.23, avg7: 1.19, avg30: 0.99, ab: 0.4 } }, cardmarket: { qualitaet: "ok", link: "https://www.cardmarket.com/de", direktlink: true }, alternativen: [alt(0), alt(1), alt(2), alt(3)] }),
        hinweise: JSON.stringify([]), unsicher: JSON.stringify([]),
        schonDa: JSON.stringify(i % 7 === 0 ? [{ id: "x", titel: "Yu-Gi-Oh! Andere Karte Ultra Rare NM", bestand: 4, aktiv: true, ebayAktiv: true }] : []),
        foto: new Uint8Array(bild), fotoMime: "image/jpeg",
        pruefung: geprueft ? JSON.stringify({ at: new Date().toISOString(), gebuehren: { posten: [], summe: 0 }, warnungen: [], shopKategorie: "Yu-Gi-Oh! > Booster", merkmale: [{ name: "Spiel", wert: "Yu-Gi-Oh!" }], merkmaleOhneWert: [] }) : null,
        pruefStand: null as string | null,
    };
    if (geprueft) daten.pruefStand = pruefStandVon({ ...daten, shopKategorie: null, beschreibung: null, ebayBildUrl: null });
    await prisma.einstellEntwurf.create({ data: daten });
  }
  console.log(N, "Entwürfe angelegt");
}
main().finally(() => prisma.$disconnect());
