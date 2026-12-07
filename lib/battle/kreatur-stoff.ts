/**
 * STOFF DES TREFFER-EFFEKTS JE KREATUR (Blut- und Treffer-Effekte, Bau 07.12.).
 *
 * Konzept und Mockup: `docs/design/blut-effekte-konzept-07-12.md`, `public/mockups/blut-effekte-07-12.html`
 * (von Chris am 07.12. freigegeben: „mockup ist gut! achtung golems gibts auch als eisen lava golems etc!“).
 * Bauprotokoll: `docs/design/blut-effekte-bau-07-12.md`.
 *
 * Ein Treffer in der Arena zeigt keinen fest eingebackenen Spritzer mehr, sondern einen Effekt in dem „Stoff“
 * der getroffenen Kreatur: rotes Blut beim Menschen, Öl und Funken beim Roboter, Glut beim Lava-Golem.
 * Diese Datei ist die EINE Zuordnung Spieler -> Stoff. Reihenfolge:
 *   1. Überschreibung je Figur (`data/figuren-stoff-overrides.json`, Schlüssel Spieler-ID),
 *   2. Unterklasse (`Undead` -> schwarz-rot, `Bot` -> Öl und Funken),
 *   3. Rasse (Tabelle `STOFF_JE_RASSE`),
 *   4. sonst rot.
 *
 * REINE ANZEIGE. Der Stoff erreicht den Arena-Motor nur über die generierte `public/mockups/battle-mode.figuren.js`
 * (`window.__ARENA_STOFFE`, gebaut von `scripts/baue-arena-figuren.mjs`). Diese Datei gehört nicht zum Eingabe-Hash
 * des Vorlaufs (`lib/battle/arena-eingabe-hash.ts` hasht nur Engine und Rezepte) und wird von keiner Wertung gelesen.
 */

export const STOFFE = [
  "rot",
  "gruen",
  "blau",
  "schwarzrot",
  "oel",
  "gold",
  "blaetter",
  "bausteine",
  "stein",
  "metall",
  "lava",
  "eis",
  "kristall",
] as const;

export type Stoff = (typeof STOFFE)[number];

/** Drei Farbstufen (dunkel, mittel, hell): der neutrale Graustufen-Streifen wird über genau diese drei eingefärbt. */
export type DreiStufen = readonly [string, string, string];

export interface StoffArt {
  /** Kurzer Anzeigename (Doku, Schalter-Hilfe). */
  titel: string;
  /** Farbstufen des Stoffs. */
  pal: DreiStufen;
  /**
   * Nass = Blut im Sinn des Schalters: bei „aus“ verschwindet es ganz (Spritzer, Tropfen, Flecken, Lache).
   * Trockene Stoffe (Funken, Splitter, Blätter, Bausteine, Glut) bleiben bei „aus“ in kleiner Menge.
   */
  nass: boolean;
  /** Hat einen trockenen Teil, der bei „aus“ in kleiner Menge bleibt (Funken beim Öl; alle nicht nassen Stoffe). */
  trocken: boolean;
  /** Zweite Farbreihe, wo der Stoff zwei Teile hat (Funken beim Öl und beim Metall, kalte Kruste bei Lava, Laub beim Welken). */
  zweit?: DreiStufen;
}

export const STOFF_ART: Readonly<Record<Stoff, StoffArt>> = {
  rot: { titel: "Rot", pal: ["#5e0b12", "#b8161f", "#ff6a58"], nass: true, trocken: false },
  gruen: { titel: "Grün", pal: ["#1c4a10", "#4fae22", "#b9f45c"], nass: true, trocken: false },
  blau: { titel: "Blau", pal: ["#102e6c", "#2f7fe0", "#a6dcff"], nass: true, trocken: false },
  schwarzrot: { titel: "Schwarz-Rot", pal: ["#070304", "#2c060c", "#a3121c"], nass: true, trocken: false },
  oel: { titel: "Öl und Funken", pal: ["#050608", "#1e1b18", "#566a80"], nass: true, trocken: true, zweit: ["#ff9d1e", "#ffd75a", "#fffbe0"] },
  gold: { titel: "Gold", pal: ["#7c4a06", "#f0b52c", "#fff4b4"], nass: true, trocken: false },
  // Blätter: grün beim Treffer; `zweit` ist das welke Laub (gelb bis braun) für das Ende.
  blaetter: { titel: "Blätter", pal: ["#2d5a1a", "#5f9e2f", "#b8e07a"], nass: false, trocken: true, zweit: ["#6a3a14", "#b0702a", "#e6d36a"] },
  // Bausteine: Ersatzfarbe; die eigentlichen Steinfarben kommen je Figur aus der Überschreibung (`farben`).
  bausteine: { titel: "Bausteine", pal: ["#7a1a14", "#d83a2e", "#ff9a8a"], nass: false, trocken: true },
  stein: { titel: "Steinsplitter", pal: ["#33261e", "#7b5f49", "#c2a686"], nass: false, trocken: true },
  // Eisen/Metall: Metallsplitter und Funken, kein Öl.
  metall: { titel: "Metallsplitter", pal: ["#24282e", "#7d8794", "#e3e9f0"], nass: false, trocken: true, zweit: ["#ff9d1e", "#ffd75a", "#fffbe0"] },
  // Lava: Glut und Magma (leuchtend); `zweit` ist die erkaltende Lava im Tod.
  lava: { titel: "Glut und Magma", pal: ["#7a1606", "#ff5a14", "#ffe27a"], nass: false, trocken: true, zweit: ["#1c1412", "#3e2a22", "#7a3a1c"] },
  eis: { titel: "Eissplitter", pal: ["#1c4a6e", "#7cc4ec", "#f2fbff"], nass: false, trocken: true },
  kristall: { titel: "Kristallsplitter", pal: ["#3a1a6e", "#9a62e0", "#f0d8ff"], nass: false, trocken: true },
};

/** Standard je Rasse (Chris 07.12. plus Projektleitung 07.12.; Rassen aus `data/generated/oly-player-stats.json`). */
export const STOFF_JE_RASSE: Readonly<Record<string, Stoff>> = {
  Human: "rot",
  Elf: "rot",
  Orc: "rot",
  Goblin: "rot",
  Dwarf: "rot",
  Gnom: "rot",
  Tauren: "rot",
  Animal: "rot",
  Dragon: "rot",
  Unknown: "rot",
  Alien: "gruen",
  Lizard: "gruen",
  Mutant: "gruen",
  Aqua: "blau",
  Fish: "blau",
  Demon: "schwarzrot",
  Voidborn: "schwarzrot",
  Construct: "oel",
  Plant: "blaetter",
  Divine: "gold",
};

/** Unterklassen, die über der Rasse stehen (quer über alle Rassen). Reihenfolge zählt: Undead vor Bot. */
export const STOFF_JE_UNTERKLASSE: ReadonlyArray<readonly [string, Stoff]> = [
  ["Undead", "schwarzrot"],
  ["Bot", "oel"],
];

export const STOFF_STANDARD: Stoff = "rot";

export interface StoffUeberschreibung {
  stoff: Stoff;
  /** Eigene Farben: drei Stufen (dunkel/mittel/hell) oder bei `bausteine` die Steinfarben (beliebig viele). */
  farben?: string[];
  name?: string;
  grund?: string;
}

export interface StoffSpieler {
  id?: string;
  race?: string | null;
  subclasses?: readonly string[] | null;
}

export type StoffQuelle = "figur" | "unterklasse" | "rasse" | "standard";

export interface StoffErgebnis {
  stoff: Stoff;
  quelle: StoffQuelle;
  farben?: string[];
}

export const istStoff = (x: unknown): x is Stoff => typeof x === "string" && (STOFFE as readonly string[]).includes(x);

const FARBE = /^#[0-9a-f]{6}$/i;

/** Prüft einen Überschreibungs-Eintrag; liefert eine Fehlermeldung oder null. */
export function pruefeUeberschreibung(e: unknown): string | null {
  if (!e || typeof e !== "object") return "kein Objekt";
  const u = e as Record<string, unknown>;
  if (!istStoff(u.stoff)) return `unbekannter Stoff ${JSON.stringify(u.stoff)}`;
  if (u.farben != null) {
    if (!Array.isArray(u.farben) || !u.farben.every((f) => typeof f === "string" && FARBE.test(f))) return "farben: Liste von #rrggbb";
    if (u.stoff === "bausteine" ? u.farben.length < 2 : u.farben.length !== 3) {
      return u.stoff === "bausteine" ? "farben: mindestens zwei Steinfarben" : "farben: genau drei Stufen (dunkel, mittel, hell)";
    }
  }
  return null;
}

/** Der Stoff eines Spielers: Überschreibung je Figur, dann Unterklasse, dann Rasse, sonst rot. */
export function stoffFuer(
  spieler: StoffSpieler,
  ueberschreibungen: Readonly<Record<string, StoffUeberschreibung>> = {},
): StoffErgebnis {
  const ue = spieler.id ? ueberschreibungen[spieler.id] : undefined;
  if (ue && istStoff(ue.stoff)) {
    return ue.farben && ue.farben.length ? { stoff: ue.stoff, quelle: "figur", farben: [...ue.farben] } : { stoff: ue.stoff, quelle: "figur" };
  }
  const unter = spieler.subclasses || [];
  for (const [klasse, stoff] of STOFF_JE_UNTERKLASSE) {
    if (unter.includes(klasse)) return { stoff, quelle: "unterklasse" };
  }
  const rasse = spieler.race ? STOFF_JE_RASSE[spieler.race] : undefined;
  if (rasse) return { stoff: rasse, quelle: "rasse" };
  return { stoff: STOFF_STANDARD, quelle: "standard" };
}

// ---------------------------------------------------------------------------------------------------------------
// EINGEBACKENES BLUT (QS-Runde 07.12., `docs/design/blut-qs-07-12.md`). Die QS schreibt
// `data/generated/figuren-eingebackenes-blut.json`. Format (beide Schreibweisen gelten):
//   { "eintraege": [ { "slug": "kaelthra", "animation": "treffer", "richtung": "east", "status": "erlaubt" } ] }
//   [ { "slug": "kaelthra", "art": "treffer", "richtung": "east", "status": "erlaubt" } ]
// Status (Blut-QS, PR #2021):
//   „offen“      Blut noch in der Animation (soll repariert werden),
//   „erlaubt“    eigenes Rot bewusst behalten (z. B. Tod mit viel eigenem Rot, „damit das Effektsystem dort nicht
//                doppelt blutet“),
//   „belassen“   Rot ist kein Blut (Funken, Lava, Blutmagie) und bleibt,
//   „repariert“  Blut entfernt.
// „offen“, „erlaubt“ und „belassen“ sperren für genau diese Figur und dieses Ereignis (Treffer -> `treffer…`,
// Tod -> `tod…`, also auch `tod2`) das zusätzliche NASSE Blut; Trockenes (Funken, Splitter, Glut …) bleibt.
// „repariert“ und unbekannte Status sperren nicht. Fehlt die Datei oder ist sie leer, gilt: nirgends eingebacken.

/** Status der QS-Datei, bei denen der Effekt kein zusätzliches Blut setzt. */
export const BLUT_SPERR_STATUS: readonly string[] = ["offen", "erlaubt", "belassen"];

export type BlutAnimation = "treffer" | "tod";

export interface EingebackenesBlutEintrag {
  slug: string;
  animation: string;
  richtung?: string;
  status: string;
}

/** Liest beide Schreibweisen der QS-Datei in eine flache Liste; Unbrauchbares fällt still heraus. */
export function eingebackenesBlutEintraege(roh: unknown): EingebackenesBlutEintrag[] {
  const liste = Array.isArray(roh)
    ? roh
    : roh && typeof roh === "object" && Array.isArray((roh as { eintraege?: unknown }).eintraege)
      ? (roh as { eintraege: unknown[] }).eintraege
      : [];
  const aus: EingebackenesBlutEintrag[] = [];
  for (const e of liste) {
    if (!e || typeof e !== "object") continue;
    const o = e as Record<string, unknown>;
    const animation = typeof o.animation === "string" ? o.animation : typeof o.art === "string" ? o.art : null;
    if (typeof o.slug !== "string" || !animation || typeof o.status !== "string") continue;
    aus.push({ slug: o.slug, animation, richtung: typeof o.richtung === "string" ? o.richtung : undefined, status: o.status });
  }
  return aus;
}

/**
 * Je Slug die Ereignisse, für die der Effekt kein Blut setzen darf: Kürzel „t“ (Treffer) und/oder „d“ (Tod).
 * Eine Animation gilt als eingebacken, sobald EINE ihrer Richtungen gesperrt ist (vorsichtig: die Arena zeigt je nach
 * Blickrichtung Ost oder Süd). Zweitfassungen (`tod2`, `treffer2`) zählen zu ihrem Ereignis.
 */
export function blutSperreJeSlug(roh: unknown): Record<string, string> {
  const je: Record<string, Set<string>> = {};
  for (const e of eingebackenesBlutEintraege(roh)) {
    if (!BLUT_SPERR_STATUS.includes(e.status)) continue;
    const k = /^treffer\d*$/.test(e.animation) ? "t" : /^tod\d*$/.test(e.animation) ? "d" : null;
    if (!k) continue;
    (je[e.slug] ||= new Set()).add(k);
  }
  const aus: Record<string, string> = {};
  for (const slug of Object.keys(je).sort()) aus[slug] = ["t", "d"].filter((k) => je[slug].has(k)).join("");
  return aus;
}

// ---------------------------------------------------------------------------------------------------------------
// EREIGNIS -> MENGE (Konzept Abschnitt 2). Dieselbe Abbildung steht im Motor (`blutMenge()` in
// arena-engine/70-01-ui-effekte-zeit-livestand.js); `tests/blut-effekte.test.ts` hält beide gleich.

export type BlutEreignis = "unverwundbar" | "schild" | "daneben" | "ausweichen" | "treffer" | "grosserTreffer" | "tod";
export type BlutStufe = "nichts" | "wenig" | "viel" | "tod";
export type Blutmenge = "aus" | "wenig" | "voll";

export const BLUTMENGEN: readonly Blutmenge[] = ["aus", "wenig", "voll"];
export const BLUTMENGE_STANDARD: Blutmenge = "voll";

/** Grundstufe eines Ereignisses, ohne Schalter. */
export function stufeFuerEreignis(e: BlutEreignis): BlutStufe {
  if (e === "tod") return "tod";
  if (e === "grosserTreffer") return "viel";
  if (e === "treffer") return "wenig";
  return "nichts";
}

/** Was der Zuschauer bei seiner Blutmenge sieht: „wenig“ macht aus viel ein wenig, „aus“ lässt nur Trockenes. */
export function stufeNachSchalter(stufe: BlutStufe, menge: Blutmenge, stoff: Stoff): { stufe: BlutStufe; nass: boolean; klein: boolean } {
  const nass = STOFF_ART[stoff].nass;
  if (stufe === "nichts") return { stufe, nass: false, klein: false };
  if (menge === "aus") return STOFF_ART[stoff].trocken ? { stufe, nass: false, klein: true } : { stufe: "nichts", nass: false, klein: true };
  if (menge === "wenig" && stufe === "viel") return { stufe: "wenig", nass, klein: false };
  return { stufe, nass, klein: false };
}

/** Der Schalterwert aus dem Speicher des Browsers; alles Unbekannte ist „voll“. */
export function blutmengeAus(wert: unknown): Blutmenge {
  return typeof wert === "string" && (BLUTMENGEN as readonly string[]).includes(wert) ? (wert as Blutmenge) : BLUTMENGE_STANDARD;
}
