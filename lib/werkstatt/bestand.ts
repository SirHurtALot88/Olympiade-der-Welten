/**
 * Spieler, die schon im Spiel sind, in der Werkstatt ansehen und ändern (Chris, 26.12.). Die Spielerliste im Repo bleibt,
 * wie sie ist: gespeichert werden nur die Abweichungen (`<Volume>/werkstatt/bestand.json`), ins Spiel kommen sie erst mit
 * dem Freischalten und nur in neue Spiele (`freigabe-spiel.ts`). Ansehen schreibt nichts. NUR SERVER.
 */
import fs from "node:fs";
import path from "node:path";

import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { Player } from "@/lib/data/olyDataTypes";
import { spielerGroesse } from "@/lib/data/playerSizeData";
import { loreKurzFuer, loreTextFuer } from "@/lib/lore/spieler-lore";
import { mitAenderungen, schreibeJsonSicher, standDatei, unterschied, type WerkstattAenderungen } from "@/lib/werkstatt/ablage";
import { spielerMitAenderungen } from "@/lib/werkstatt/bestand-anwenden";
import { aktiveFreigaben, leseFreigaben, schreibeFreigaben, type Freigabe, type FreigabeAblage } from "@/lib/werkstatt/freigabe-ablage";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { neueFehler } from "@/lib/werkstatt/pruefung";
import { ramonaEintrag, ramonaOriginal } from "@/lib/werkstatt/ramona-bestand";
import { marktwerteFuerListe } from "@/lib/werkstatt/rechnung";
import type { PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";
import { calculateDynamicClassScores } from "@/lib/training/class-progression-config";
import {
  WERKSTATT_ATTRIBUTE,
  type WerkstattBestandAktion,
  type WerkstattEintrag,
  type WerkstattListenSpieler,
  type WerkstattRechnung,
  type WerkstattWerte,
} from "@/lib/werkstatt/typen";

type Entwurf = { aenderungen: WerkstattAenderungen; am: string; von: string };
/** `passt`: Chris hat über die offenen Punkte dieses Spielers entschieden. */
type Ablage = { version: 1; spieler: Record<string, Entwurf>; passt?: Record<string, true> };

const datei = () => path.join(path.dirname(standDatei()), "bestand.json");

function lese(): Ablage {
  try {
    // Eine kaputte Datei wirft: lieber laut scheitern als sie durch eine leere ersetzen.
    return JSON.parse(fs.readFileSync(datei(), "utf8")) as Ablage;
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, spieler: {} };
    throw fehler;
  }
}

let nachId: Map<string, Player> | null = null;
const spielerVon = (id: string): Player | undefined => (nachId ??= new Map(werkstattBestand().map((p) => [p.id, p]))).get(id);

/** Der Spieler, wie er heute in der Liste steht, in der Form der Werkstatt-Werte. */
export function werteVon(p: Player): WerkstattWerte {
  const blatt = (p.attributeSheetStats ?? {}) as Partial<Record<string, number>>;
  return {
    race: p.race,
    alignment: p.alignment ?? "",
    gender: p.gender ?? "",
    height: spielerGroesse(p) ?? 0,
    subclasses: [...(p.subclasses ?? [])],
    traitsPositive: [...p.traitsPositive],
    traitsNegative: [...p.traitsNegative],
    attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, blatt[a] ?? 0])) as WerkstattWerte["attributes"],
    kurztext: loreTextFuer(p.id) ?? p.flavorDe ?? "",
    kurzzeile: loreKurzFuer(p.id) ?? "",
    persoenlichkeit: { ...p.persoenlichkeit },
  };
}

const bildVon = (p: Player, variant: "thumb" | "default") => getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath, { variant });

function standVon(entwurf: Entwurf | undefined, freigaben: FreigabeAblage, id: string): WerkstattListenSpieler["stand"] {
  const frei = freigaben.bestand?.[id];
  const gleich = JSON.stringify(entwurf?.aenderungen ?? {}) === JSON.stringify(frei?.aenderungen ?? {});
  return !gleich ? "geaendert" : frei ? "freigeschaltet" : "";
}

const punkteVon = (id: string) => {
  const e = ramonaEintrag(id);
  return [...(e?.pruefen ?? []), ...(e?.charakter ?? [])];
};
/** Offen bleibt ein Spieler, bis Chris entschieden hat. Ein angefangener Entwurf allein zählt nicht. */
const offeneVorschlaege = (id: string, passt: Ablage["passt"]) => (passt?.[id] ? [] : punkteVon(id));

/** Wie viele Spieler im Bestand noch auf Chris warten (Zahl am Reiter). */
export function zaehleOffene(): number {
  const { passt } = lese();
  return werkstattBestand().filter((p) => offeneVorschlaege(p.id, passt).length).length;
}

/** Die Marktwert-Formel läuft über die ganze Liste: je Freigabe-Stand nur einmal rechnen. */
let neuMarktwerte: { schluessel: string; werte: Map<string, number> } | null = null;
function neueZeilen(figuren: Freigabe[]): WerkstattListenSpieler[] {
  if (figuren.length === 0) return [];
  const schluessel = figuren.map((f) => `${f.playerId}|${f.am}`).join();
  if (neuMarktwerte?.schluessel !== schluessel) {
    neuMarktwerte = { schluessel, werte: marktwerteFuerListe(figuren.map((f) => ({ id: f.playerId, werte: f.werte }))) };
  }
  const marktwerte = neuMarktwerte.werte;
  return figuren.map((f) => ({
    id: f.werkstattId,
    name: f.name,
    rasse: f.werte.race,
    klasse: klasseAusWerten(f.werte),
    groesse: f.werte.height,
    marktwert: marktwerte.get(f.playerId) ?? 0,
    bild: f.bildUrl,
    stand: "neu",
    pruefen: 0,
  }));
}

/** Alle Spieler eines neuen Spiels, schlank für die Auswahl: die Liste aus dem Repo und dahinter die freigeschalteten neuen Figuren. */
export function listeBestand(): WerkstattListenSpieler[] {
  const { spieler: entwuerfe, passt } = lese();
  const freigaben = leseFreigaben();
  const alte = werkstattBestand().map((p): WerkstattListenSpieler => {
    const e = entwuerfe[p.id];
    const a = e?.aenderungen ?? freigaben.bestand?.[p.id]?.aenderungen;
    return {
      id: p.id,
      name: p.name,
      rasse: a?.race ?? p.race,
      // Nur die Klasse: `spielerMitAenderungen` rechnet dazu den Marktwert über die ganze Liste, das sind rund 0,1 s je Spieler.
      klasse: a?.attributes && p.attributeSheetStats ? klasseAusWerten({ attributes: { ...(p.attributeSheetStats as unknown as WerkstattWerte["attributes"]), ...a.attributes } }, p.className) : p.className,
      groesse: a?.height ?? spielerGroesse(p) ?? 0,
      marktwert: p.marketValue,
      bild: bildVon(p, "thumb"),
      stand: standVon(e, freigaben, p.id),
      pruefen: offeneVorschlaege(p.id, passt).length,
    };
  });
  // Dieselbe Auswahl wie beim Anlegen eines Spiels (`mitFreigeschaltetenFiguren`): wer schon in der Liste steht, zählt nicht doppelt.
  const vorhanden = new Set(werkstattBestand().flatMap((p) => [p.id, p.name]));
  const neue = aktiveFreigaben(freigaben).filter((f) => !vorhanden.has(f.playerId) && !vorhanden.has(f.name));
  return [...alte, ...neueZeilen(neue)];
}

export function ladeBestandEintrag(id: string): WerkstattEintrag | null {
  const p = spielerVon(id);
  if (!p) return null;
  const freigaben = leseFreigaben();
  const frei = freigaben.bestand?.[id];
  const vorschlag = werteVon(p);
  const ablage = lese();
  const werte = mitAenderungen(vorschlag, ablage.spieler[id]?.aenderungen);
  const ramona = ramonaEintrag(id);
  const bild = bildVon(p, "default");
  return {
    id,
    eigen: null,
    bestand: { klasse: p.className },
    von: ramona ? "Ramona" : "",
    wunsch: null,
    vorschlagWerte: {},
    name: p.name,
    nameRamona: ramona?.nameRamona ?? null,
    nameGrund: ramona?.nameRamona ? "im Spiel schon länger der andere Name" : null,
    bildUrl: bild,
    bildKleinUrl: bildVon(p, "thumb"),
    originalText: ramonaOriginal(id),
    abgehakt: Boolean(ablage.passt?.[id]),
    pruefen: offeneVorschlaege(id, ablage.passt),
    bildPrompt: "",
    ort: null,
    beziehungen: [],
    persoenlichkeitGrund: (ramona?.charakter ?? []).map((v) => ({ feld: v.feld as PersoenlichkeitsWert, wert: Number(v.vorschlag), zitat: v.zitat })),
    vergleich: [],
    vergleichSchnitt: {},
    uebersetzt: [],
    unsicher: [],
    abgeleitet: [],
    belege: [],
    vorschlag,
    werte,
    status: "geprueft",
    geaendert: JSON.stringify(werte) !== JSON.stringify(vorschlag),
    neuEingespielt: false,
    hinweise: [],
    freigabe: frei ? { am: frei.am, playerId: id, veraltet: standVon(ablage.spieler[id], freigaben, id) === "geaendert" } : null,
  };
}

export type BestandErgebnis = { ok: true; eintrag: WerkstattEintrag } | { ok: false; status: 400 | 404; fehler: string[] };

export function aendereBestand(id: string, aktion: WerkstattBestandAktion, werte: WerkstattWerte | undefined, von: string): BestandErgebnis {
  const p = spielerVon(id);
  if (!p) return { ok: false, status: 404, fehler: ["Spieler nicht gefunden"] };
  const vorschlag = werteVon(p);
  const ablage = lese();
  if (aktion === "original") {
    delete ablage.spieler[id];
    delete ablage.passt?.[id];
  } else if (werte) {
    const fehler = neueFehler(vorschlag, werte, werkstattListen());
    if (fehler.length) return { ok: false, status: 400, fehler };
    const aenderungen = unterschied(vorschlag, werte);
    // Wieder wie vorher heißt: kein Eintrag, der Spieler gilt als unverändert.
    if (Object.keys(aenderungen).length) ablage.spieler[id] = { aenderungen, am: new Date().toISOString(), von };
    else delete ablage.spieler[id];
  }
  // „passt“ ist die Entscheidung über die offenen Punkte und schaltet das Ergebnis gleich frei.
  const freischalten = aktion === "freischalten" || aktion === "passt";
  if (freischalten && punkteVon(id).length) ablage.passt = { ...ablage.passt, [id]: true };
  if (aktion === "original" || freischalten || werte) schreibeJsonSicher(datei(), ablage);

  if (freischalten || aktion === "original") {
    const freigaben = leseFreigaben();
    const bestand = { ...freigaben.bestand };
    const neu = freischalten ? ablage.spieler[id]?.aenderungen : undefined;
    if (neu) bestand[id] = { aenderungen: neu, am: new Date().toISOString(), von };
    else delete bestand[id];
    // Nur ein echter Wechsel ist eine neue Ausgabe der Spielerliste.
    if (neu || freigaben.bestand?.[id]) schreibeFreigaben({ ...freigaben, stand: freigaben.stand + 1, bestand });
  }
  return { ok: true, eintrag: ladeBestandEintrag(id)! };
}

/** Marktwert, Gehalt und Disziplinen eines Spielers mit den eingestellten Werten. Rechnet nur. */
export function rechneBestand(id: string, werte: WerkstattWerte): WerkstattRechnung | null {
  const p = spielerVon(id);
  if (!p) return null;
  const s = spielerMitAenderungen(p, unterschied(werteVon(p), werte));
  const alle = werkstattBestand();
  return {
    marktwert: s.marketValue,
    gehalt: s.salaryDemand,
    rangMarktwert: alle.filter((x) => x.id !== id && x.marketValue > s.marketValue).length + 1,
    vonSpielern: alle.length,
    besteDisziplinen: Object.entries(s.disciplineRatings)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([d, wert]) => ({ name: officialDisciplineWeightLabels[d as keyof typeof officialDisciplineWeightLabels] ?? d, wert })),
    klasseNachWerten: calculateDynamicClassScores({ ...werte.attributes }).slice(0, 3).map((k) => k.className),
    andereSpieler: { verschoben: 0, groessteAenderung: 0 },
  };
}
