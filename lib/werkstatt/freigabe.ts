/**
 * Freischalten und Zurücknehmen (nur Chris klickt das). Eine Figur muss geprüft sein, ihre Werte vollständig und ihr Name frei:
 * gegen das Spiel, die anderen Werkstatt-Figuren und die schon freigeschalteten. NUR SERVER.
 */
import fs from "node:fs";
import path from "node:path";

import { buildPlayerId } from "@/lib/player-import/character-import-service";
import { ladeAlles, bildDateiPfad } from "@/lib/werkstatt/eigene";
import { aktiveFreigaben, freigabeBilderOrdner, leseFreigaben, schreibeFreigaben, type Freigabe } from "@/lib/werkstatt/freigabe-ablage";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeName } from "@/lib/werkstatt/namen";
import { pruefeWerte } from "@/lib/werkstatt/pruefung";
import type { WerkstattEintrag } from "@/lib/werkstatt/typen";

const inhalt = (name: string, werte: unknown, beziehungen: unknown) => JSON.stringify([name, werte, beziehungen]);

/** Hängt den Freischalt-Stand an einen Werkstatt-Eintrag. */
export function mitFreigabe(eintrag: WerkstattEintrag, ablage = leseFreigaben()): WerkstattEintrag {
  const f = ablage.figuren[eintrag.id];
  if (!f || f.zurueckgezogenAm) return { ...eintrag, freigabe: null };
  const veraltet = inhalt(f.name, f.werte, f.beziehungen) !== inhalt(eintrag.name, eintrag.werte, eintrag.beziehungen);
  return { ...eintrag, freigabe: { am: f.am, playerId: f.playerId, veraltet } };
}

export type FreigabeErgebnis = { ok: true; eintrag: WerkstattEintrag } | { ok: false; status: 400 | 404; fehler: string[] };

export function schalteFrei(werkstattId: string, von: string): FreigabeErgebnis {
  const { eintraege } = ladeAlles();
  const e = eintraege.find((x) => x.id === werkstattId);
  if (!e) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  if (e.status !== "geprueft") return { ok: false, status: 400, fehler: ["Nur geprüfte Figuren lassen sich freischalten"] };
  const fehler = pruefeWerte(e.werte, werkstattListen());
  if (fehler.length) return { ok: false, status: 400, fehler };

  const ablage = leseFreigaben();
  const alt = ablage.figuren[e.id];
  const andere = aktiveFreigaben(ablage).filter((f) => f.werkstattId !== e.id);
  const bestand = werkstattBestand();
  const treffer = pruefeName(e.name, [...bestand, ...andere, ...eintraege.filter((x) => x.id !== e.id && x.name)]).vergeben;
  if (!e.name || treffer.length) return { ok: false, status: 400, fehler: [`Name ist vergeben oder zu ähnlich: ${[...new Set(treffer)].slice(0, 4).join(", ")}`] };

  // Die Nummer zählt über alle je vergebenen weiter, auch über zurückgenommene.
  const playerId = alt?.playerId ?? buildPlayerId(e.name, [...bestand, ...Object.values(ablage.figuren).map((f) => ({ id: f.playerId }))] as typeof bestand);
  const stempel = Date.now();
  let bildUrl = e.bildUrl;
  if (e.eigen) {
    // Eigene Bilder liegen nur auf dem Server: eine Kopie, die auch nach Ändern oder Löschen der Figur bleibt.
    const quelle = bildDateiPfad(`${e.id}.jpg`);
    bildUrl = null;
    if (quelle) {
      fs.mkdirSync(freigabeBilderOrdner(), { recursive: true });
      fs.copyFileSync(quelle, path.join(freigabeBilderOrdner(), `${playerId}.jpg`));
      bildUrl = `/api/werkstatt/bild/${playerId}.jpg?v=${stempel}`;
    }
  }
  const figur: Freigabe = {
    werkstattId: e.id,
    playerId,
    name: e.name,
    werte: e.werte,
    beziehungen: e.beziehungen,
    bildUrl,
    am: new Date(stempel).toISOString(),
    von,
  };
  ablage.figuren[e.id] = figur;
  ablage.stand += 1;
  schreibeFreigaben(ablage);
  return { ok: true, eintrag: mitFreigabe(e, ablage) };
}
