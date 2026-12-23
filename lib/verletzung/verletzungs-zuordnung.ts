/**
 * VERLETZUNGS-KATALOG JE DISZIPLIN (23.12., Stempel `verletzungsKatalog`, Baustein V2 aus `plan/einbindung-alle-20-23-12.md`,
 * Quelle `plan/verletzungen-je-disziplin-22-12.md`, Regeldatei `docs/regeln/verletzung-folgen.md`).
 *
 * Chris 23.12.: Verletzungen sollen zur Disziplin passen. Der Katalog VERTEILT nur: Ob, wie schwer und wie lange bleibt der Wurf wie bisher (`verletzungs-wurf.ts`).
 * Er ändert, welches Körperteil und welcher Name gezogen wird:
 *   1. neue Körperteile je Disziplin (`ZUSATZ_ANTEILE`; die alten Anteile schrumpfen gleichmäßig), neu dabei Fuß und Knöchel,
 *   2. neue Namen (`verletzungs-diagnosen.ts`: Fuß in `DIAGNOSEN.fuss`, Bisse, Feuer und Einzelne in `ZUSATZ_DIAGNOSEN`),
 *   3. ein neu freigeschaltetes Körperteil zieht nur die Namen, die die Vorfall-Liste für diese Disziplin nennt,
 *   4. nichts, wofür es im Spiel noch keinen Moment gibt (`gesperrt` bzw. `GESPERRTE_NAMEN`).
 */
import { ART_MISCHUNG, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { DIAGNOSEN, ZUSATZ_DIAGNOSEN, type Diagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import type { VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";
import { VORFAELLE, type Ausloeser } from "@/lib/verletzung/verletzungs-vorfaelle";

const KEINE_SAEURE = "es gibt keinen Säure-Moment";
const KEIN_KONTAKT = "am Schachbrett gibt es keinen Schlag oder Stich";
const nurSchach = { "speed-schach": KEIN_KONTAKT } as const;
const keinStich = { "speed-schach": KEIN_KONTAKT, "i-spy": "kein Schlag oder Stich dieser Wucht" } as const;

/** Schon vorhandene Namen, die in diesen Disziplinen etwas behaupten, was es dort nicht gibt. */
export const GESPERRTE_NAMEN: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "Verätztes Auge": { hockey: KEINE_SAEURE, fechten: KEINE_SAEURE, "speed-schach": KEINE_SAEURE, "i-spy": KEINE_SAEURE },
  "Blaues Auge": nurSchach,
  "Aufgeplatzte Augenbraue": nurSchach,
  "Augapfelprellung": nurSchach,
  "Zugeschwollenes Auge": nurSchach,
  "Hornhautverletzung": nurSchach,
  "Bindehautriss": nurSchach,
  "Augenhöhlenbruch": nurSchach,
  "Durchstochenes Auge": keinStich,
  "Zertrümmerte Augenhöhle": keinStich,
  "Prellung am Schläfenbein": { "speed-schach": "Schubsen zwischen den Brettern noch nicht gebaut" },
  "Schwere Gesichtsverbrennung": {
    showcase: "Casting mit Fackeln noch nicht gebaut",
    fechten: "kein Feuer-Moment",
    eiskunstlauf: "kein Feuer-Moment",
  },
};

/** Neu freigeschaltete bzw. neue Körperteile je Disziplin mit ihrem Anteil; die bisherigen Anteile teilen sich den Rest im alten Verhältnis. */
export const ZUSATZ_ANTEILE: Readonly<Record<string, Partial<Record<VerletzungsArt, number>>>> = {
  "time-trial": { schulter: 0.1, fuss: 0.1 },
  staffel: { kopf: 0.08, rippen_organe: 0.06, handsehne: 0.04, fuss: 0.12 },
  spurt: { fuss: 0.14 },
  tdm: { handsehne: 0.05, fuss: 0.08 },
  "mini-dm": { ruecken: 0.06, fuss: 0.06 },
  battlefield: { fuss: 0.08 },
  football: { fuss: 0.08 },
  basketball: { fuss: 0.12 },
  hockey: { handsehne: 0.06, gesicht: 0.06 },
  fechten: { trauma: 0.1 },
  "takeshis-castle": { rippen_organe: 0.08, fuss: 0.1 },
  climbing: { kopf: 0.08 },
  gewichtheben: { fuss: 0.08 },
  tennis: { kopf: 0.05, fuss: 0.1 },
  eiskunstlauf: { fuss: 0.08 },
  "speed-schach": { handsehne: 0.08, kopf: 0.08 },
  "i-spy": { handsehne: 0.15 },
};

type Mischung = ReadonlyArray<readonly [VerletzungsArt, number]>;

export const KATALOG_MISCHUNG: Readonly<Record<string, Mischung>> = Object.fromEntries(
  Object.entries(ART_MISCHUNG).map(([disziplinId, alt]) => {
    const zusatz = Object.entries(ZUSATZ_ANTEILE[disziplinId] ?? {}) as Array<[VerletzungsArt, number]>;
    const rest = 1 - zusatz.reduce((s, [, anteil]) => s + anteil, 0);
    return [disziplinId, [...alt.map(([art, anteil]) => [art, anteil * rest] as const), ...zusatz]];
  }),
);

/** Alle Namen, die in dieser Disziplin für Körperteil, Schwere und Dauer (ohne Reha) gezogen werden dürfen. */
export function passendeDiagnosen(disziplinId: string, art: VerletzungsArt, schwere: VerletzungsSchwere, dauer: number): readonly Diagnose[] {
  // Fuß ist überall neu und bringt seine eigenen Namen mit; alle anderen neuen Körperteile ziehen nur, was die Vorfall-Liste dort nennt.
  const nurVorfaelle = art !== "fuss" && !ART_MISCHUNG[disziplinId]?.some(([a]) => a === art);
  const genannt = nurVorfaelle ? new Set((VORFAELLE[disziplinId] ?? []).map((v) => v.name)) : null;
  const passt = (e: Diagnose) => dauer >= e.von && dauer <= e.bis && (!e.nur || e.nur.includes(disziplinId)) && !GESPERRTE_NAMEN[e.name]?.[disziplinId];
  return [...DIAGNOSEN[art][schwere].filter((e) => passt(e) && (!genannt || genannt.has(e.name))), ...(ZUSATZ_DIAGNOSEN[art]?.[schwere] ?? []).filter(passt)];
}

/**
 * Zieht Körperteil und Name aus dem Katalog (`uArt`, `uName` gleichverteilt in [0, 1)). Körperteile ohne passenden Namen für genau diese Schwere und Dauer fallen aus der Mischung,
 * die übrigen teilen sich den Wurf im selben Verhältnis. `null` ohne bekannte Disziplin.
 */
export function zieheImKatalog(
  e: { disziplinId: string; schwere: VerletzungsSchwere; dauer: number },
  uArt: number,
  uName: number,
): { art: VerletzungsArt; diagnose: string } | null {
  const kandidaten = (KATALOG_MISCHUNG[e.disziplinId] ?? [])
    .map(([art, anteil]) => ({ art, anteil, namen: passendeDiagnosen(e.disziplinId, art, e.schwere, e.dauer) }))
    .filter((k) => k.namen.length > 0);
  if (kandidaten.length === 0) return null;
  let rest = uArt * kandidaten.reduce((s, k) => s + k.anteil, 0);
  let wahl = kandidaten[kandidaten.length - 1];
  for (const k of kandidaten) {
    if (rest < k.anteil) {
      wahl = k;
      break;
    }
    rest -= k.anteil;
  }
  return { art: wahl.art, diagnose: wahl.namen[Math.min(wahl.namen.length - 1, Math.max(0, Math.floor(uName * wahl.namen.length)))].name };
}

/** Wer oder was löst diesen Vorfall in dieser Disziplin aus? Für den Anschluss an einen Moment in der Arena. */
export function ausloeserFuer(disziplinId: string, name: string): Ausloeser {
  const vorfall = VORFAELLE[disziplinId]?.find((v) => v.name === name);
  if (vorfall) return vorfall.ausloeser;
  const eintrag = [...Object.values(DIAGNOSEN), ...Object.values(ZUSATZ_DIAGNOSEN)].flatMap((je) => Object.values(je).flat()).find((e) => e.name === name);
  return eintrag?.ausloeser ?? "eigener_fehler";
}
