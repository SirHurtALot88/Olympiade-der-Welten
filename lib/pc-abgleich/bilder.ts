/**
 * WERKSTATT-BILDER AN DEN PC (02.01.): freigeschaltete Figuren haben ihr Porträt nur neben der Server-Datenbank
 * (`werkstatt/freigeschaltet/`), der Abgleich überträgt den Spielstand, nicht diese Dateien. Der PC holt darum, was ihm fehlt.
 * Beide Seiten lassen nur Namen durch, die `freigabeBildPfad` kennt.
 */
import fs from "node:fs";
import path from "node:path";

import { freigabeBilderOrdner, freigabeBildPfad } from "@/lib/werkstatt/freigabe-ablage";

const BILD_NAME = /^player-\d+-[a-z0-9-]+\.jpg$/;
const GLEICHZEITIG = 4;

export type BildEintrag = { name: string; groesse: number };
export type BildZugang = { rufe: (aktion: string, init?: { zeit?: number }) => Promise<Response> };

/** Server: welche Bilder es gibt. */
export function bilderListe(): BildEintrag[] {
  const ordner = freigabeBilderOrdner();
  if (!fs.existsSync(ordner)) return [];
  return fs
    .readdirSync(ordner)
    .filter((name) => BILD_NAME.test(name))
    .map((name) => ({ name, groesse: fs.statSync(path.join(ordner, name)).size }));
}

/** Server: Inhalt eines Bildes, `null` für alles andere. */
export function bildInhalt(name: string): Buffer | null {
  const pfad = freigabeBildPfad(name);
  return pfad ? fs.readFileSync(pfad) : null;
}

/** PC: fehlende und geänderte Bilder holen. Gibt die Zahl der geholten zurück. */
export async function holeBilder(zugang: BildZugang): Promise<number> {
  const liste = (await (await zugang.rufe("bilder")).json()) as { bilder?: BildEintrag[] };
  const ordner = freigabeBilderOrdner();
  const fehlen = (liste.bilder ?? []).filter(({ name, groesse }) => {
    if (!BILD_NAME.test(name)) return false;
    const pfad = path.join(ordner, name);
    return !fs.existsSync(pfad) || fs.statSync(pfad).size !== groesse;
  });
  if (!fehlen.length) return 0;
  fs.mkdirSync(ordner, { recursive: true });
  let naechstes = 0;
  let geholt = 0;
  const arbeite = async () => {
    for (let bild = fehlen[naechstes++]; bild; bild = fehlen[naechstes++]) {
      const inhalt = Buffer.from(await (await zugang.rufe(`bild?datei=${encodeURIComponent(bild.name)}`, { zeit: 60_000 })).arrayBuffer());
      if (inhalt.length !== bild.groesse) continue; // halb angekommen: beim nächsten Start noch einmal
      const ziel = path.join(ordner, bild.name);
      fs.writeFileSync(`${ziel}.neu`, inhalt);
      fs.renameSync(`${ziel}.neu`, ziel);
      geholt += 1;
    }
  };
  await Promise.all(Array.from({ length: GLEICHZEITIG }, arbeite));
  return geholt;
}
