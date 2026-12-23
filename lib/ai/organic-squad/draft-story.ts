/**
 * DRAFT-GESCHICHTE (18.12., Stempel `seasonState.kiDraftStory`, Rückweg `OLY_KI_DRAFT_STORY=alt`): weiche Gern-/Meiden-Signale
 * für den Draft der KI-Teams aus Eigenschaften, Unterklassen, Größe, Spitzenwert und (wenn vorhanden) Bildbeschreibung.
 *
 * ANLASS: Der Vergleich Lauf A (heutiger Code) zeigte Fehlgriffe wie Sarah (ängstlich) bei den Vikings, Chyros (schüchtern) bei den
 * Kreuzrittern, Lord Zedd (Meuterer) bei den Lehrern, Tentacle (Größe 1) bei den Riesen. Die Bewertung der KI sieht heute nur
 * Rasse/Klasse/Unterklasse über die Team-Fit-Matrix (`computeThemeFit`); die Listen in `team-strategy-profiles.ts` (gern/ungern
 * gepickte Rassen, Klassen, Eigenschaften) lesen Draft und Blocklauf gar nicht.
 *
 * WIE ES WIRKT: `storyDelta` ist eine Zahl in Einheiten von `themeFit` (ein Punkt = 12 Nutzenpunkte in `buyUtility`, die Top 10
 * eines Picks liegen meist nur etwa 6 auseinander). Ein Hinweis verschiebt also eine Reihenfolge, er verbietet nie etwas.
 * Gedeckelt auf [-2,5; +1,2]. Ohne Stempel (alt) oder ohne Draft-Saat (Merkliste, Chefscout) ist der Zusatz 0.
 *
 * EIN SIGNAL JE QUELLE:
 *  1. Eigenschaften und Größe: Tabelle `TEAM_STORY` (von Hand aus der Team-Geschichte) plus die Listen des Strategieprofils.
 *  2. Bildbeschreibung (`data/generated/spieler-optik.json`, optional): Stichwörter je Team; fehlt die Datei oder der Spieler,
 *     ist das Signal 0.
 *  3. Teams ohne Rassenliste (Project Suicide, Terrible Teachers, Undercover Agents, Cash Creators, Vigilante Wranglers, Black
 *     Panthers, Zero Heroes) haben in `TEAM_STORY` Merkmals-Regeln aus Eigenschaften und Unterklassen statt aus Rassen.
 *  4. `storyVerstoss`: die strenge Prüfung „Nicht gepickt“ (gleiche Quellen wie das Signal), für den Bericht als Warnsignal.
 *  5. Füller: wer in keiner Disziplin einsetzbar ist (beste Disziplin unter `EINSETZBAR_MIN`), wird für ALLE Teams abgewertet.
 *
 * Reine Funktionen, keine Wertung außerhalb des Drafts; nichts hier verändert Spielerwerte.
 */
import { gemerkt, merkerAktiv } from "@/lib/foundation/rechen-merker";
import fs from "node:fs";
import path from "node:path";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { ermittleSpielerHoehe } from "@/lib/player-generator/provisional-height";
import { kiDraftLoreFuer } from "@/lib/resolve/ki-draft-lore";
import { kiDraftStoryFuer } from "@/lib/resolve/ki-draft-story";
import { kiLoreMarktFuer } from "@/lib/resolve/ki-lore-markt";
import { kiDraftTabelleFuer } from "@/lib/resolve/ki-draft-tabelle";
import { mischeRegel, TEAM_LORE_TABELLE, TEAM_STORY_TABELLE } from "./draft-story-tabelle";

/** Beste Disziplin, ab der ein Spieler als einsetzbar gilt (etwa das untere 2,5 %-Perzentil des Pools, 18.12.). */
export const EINSETZBAR_MIN = 42;
/** Unterhalb davon ist der Füller-Malus voll (Orakelpfropf 22, Nula 25, Myrth 26). */
export const FUELLER_VOLL = 30;
const FUELLER_MALUS = -2.5;

const DECKEL_MIN = -2.5;
const DECKEL_MAX = 1.2;

// Gewichte in themeFit-Einheiten (siehe Kopf). Meiden wiegt klar mehr als Gern: der Fehlgriff soll auffallen, der Treffer
// kommt schon aus der Matrix.
const W = {
  gernRasse: 0.3,
  gernKlasse: 0.25,
  gernUnter: 0.25,
  gernUnterMax: 0.5,
  gernEigen: 0.25,
  gernEigenMax: 0.5,
  meidenRasse: -0.8,
  meidenKlasse: -0.5,
  meidenUnter: -0.5,
  meidenUnterMax: -0.8,
  meidenEigen: -0.5,
  meidenEigenMax: -1.0,
  gernGesinnung: 0.3,
  meidenGesinnung: -0.5,
  hoeheGern: 0.3,
  hoeheMeiden: -0.6,
  spitze: -0.8,
  optikGern: 0.3,
  optikMeiden: -0.5,
  optikMax: 0.6,
} as const;

/**
 * LORE (Stempel `kiDraftLore`, 20.12.): gelernt aus dem Vergleich mit Claude-Drafts (`scripts/lernmass-draft-claude.ts`). Claude gewichtet
 * Gern-Treffer (Eigenschaft, Unterklasse, Rasse, Bild) etwa doppelt so stark wie der Code, Meiden dagegen ungefähr wie bisher. Daten statt
 * Faktor (Chris 19.12.): die Zahlen stehen hier, Teams überschreiben einzeln in `TEAM_STORY[...].gewichte`.
 */
const W_LORE_UEBER: Partial<StoryGewichte> = {
  gernRasse: 0.6,
  gernKlasse: 0.35,
  gernUnter: 0.6,
  gernUnterMax: 1.2,
  gernEigen: 0.6,
  gernEigenMax: 1.2,
  optikGern: 0.6,
  optikMax: 1.2,
  // Meiden mitziehen, sonst überstimmt das doppelte Gern die Verstöße (Lauf A: 0,40 -> 0,53 je Team, Claude 0,07)
  meidenRasse: -1.2,
  meidenKlasse: -0.75,
  meidenUnter: -0.75,
  meidenUnterMax: -1.2,
  meidenEigen: -0.75,
  meidenEigenMax: -1.5,
  meidenGesinnung: -0.75,
  optikMeiden: -0.75,
};
const DECKEL_MAX_LORE = 2.4;
const DECKEL_MIN_LORE = -3.5;
/** Gewichte der Look-Merkmale aus der Bildbeschreibung (Wesen, Waffe, Geschlecht); nur mit Stempel `kiDraftLore`. */
const W_LOOK = { gernWesen: 0.5, meidenWesen: -0.8, gernWaffe: 0.5, gernWaffeMax: 1.0, meidenWaffe: -0.5, gernGeschlecht: 0.4, meidenGeschlecht: -1.0 } as const;
export type LookGewichte = { -readonly [K in keyof typeof W_LOOK]: number };

/** Gewichte einer Regel: die Standardwerte `W`, einzeln je Team in `TEAM_STORY.gewichte` überschreibbar (Daten statt Faktor, Chris 19.12.). */
export type StoryGewichte = { -readonly [K in keyof typeof W]: number };
/** Wert eines Ausschluss-Postens: so tief, dass `themeFit` (Grenze -4) am Boden landet; der Spieler kommt nur noch zum Zug, wenn sonst niemand übrig ist. */
export const AUSSCHLUSS_WERT = -9;

export type StoryRegel = {
  gernRassen?: string[];
  meidenRassen?: string[];
  gernKlassen?: string[];
  meidenKlassen?: string[];
  gernUnter?: string[];
  meidenUnter?: string[];
  gernEigen?: string[];
  meidenEigen?: string[];
  /**
   * Gesinnung des Spielers (`alignment`, z. B. `C-B` = chaotisch-böse, `R-G` = rechtschaffen-gut). Ein Eintrag ist ein Code wie `C-B`
   * oder ein Platzhalter-Muster: `*-B` (jede Ordnung, böse), `R-*` (rechtschaffen, jede Moral). Ohne Moral-Teil (`N`, `Neutral`) gilt `N-N`.
   */
  gernGesinnung?: string[];
  meidenGesinnung?: string[];
  /**
   * Eigene Gewichte dieses Teams (überschreiben die Standardwerte `W`), z. B. stärkere Meiden-Abzüge. Death Peaches und Project Suicide
   * (Chris 19.12.): Werte direkt in den Daten, kein Faktor.
   */
  gewichte?: Partial<StoryGewichte>;
  /** Eigene Summen-Grenzen (Standard `DECKEL_MIN`/`DECKEL_MAX`). */
  deckelMin?: number;
  deckelMax?: number;
  /**
   * HARTER AUSSCHLUSS für klare Fehlgriffe: wer hier trifft, bekommt `AUSSCHLUSS_WERT` (kein Gern kann ihn mehr heben); im Draft landet er am
   * `themeFit`-Boden und im Auftrag an Claude fällt er aus der Favoritenliste. Eigenschaften zählen wie sonst nur bei voll gescouteten Spielern
   * (Nebel liegt bei der Aufrufstelle). Gesinnung wie bei `gernGesinnung`.
   */
  ausschluss?: { unter?: string[]; eigen?: string[]; rassen?: string[]; klassen?: string[]; gesinnung?: string[] };
  /** Größe 1 bis 10 (`ermittleSpielerHoehe`): gernAb = groß gern, meidenBis = klein ungern, meidenAb = groß ungern. */
  hoehe?: { gernAb?: number; meidenAb?: number; meidenBis?: number };
  /** Elite-Teams: beste Disziplin unter diesem Wert ist ein Meiden-Signal („flache Tiefe“). */
  spitzeMin?: number;
  optikGern?: string[];
  optikMeiden?: string[];
  /** Look aus der Bildbeschreibung (nur mit Stempel `kiDraftLore`, Tabelle `TEAM_LORE`): Wesen, Waffenart, Geschlecht. */
  gernWesen?: string[];
  meidenWesen?: string[];
  gernWaffe?: string[];
  meidenWaffe?: string[];
  gernGeschlecht?: string[];
  meidenGeschlecht?: string[];
  /** Eigene Look-Gewichte dieses Teams. */
  lookGewichte?: Partial<LookGewichte>;
  /**
   * Abstufung einzelner Einträge (Stempel `kiDraftTabelle`, `draft-story-tabelle.ts`): Name klein geschrieben (Rasse, Klasse, Unterklasse, Eigenschaft
   * oder Wesen) -> Faktor auf das Gewicht der Kategorie. Fehlt ein Name, gilt 1.
   */
  faktor?: Record<string, number>;
  /** Ein Satz, woher die Regel kommt (für Bericht und Tests). */
  grund?: string;
};

/**
 * Merkmals-Regeln je Team. Eigenschaften sind die englischen Marken der Spielerdaten (`FiredUp`, `FaintHearted` …), Unterklassen
 * wie im Bestand (`Viking`, `Fallen Angel`). Alles in Kleinbuchstaben verglichen. Teams, die fehlen, laufen nur über das
 * Strategieprofil und die Füller-Regel.
 */
export const TEAM_STORY: Record<string, StoryRegel> = {
  // --- Teams ohne Rassenliste: Regeln aus Eigenschaften und Unterklassen ---------------------------------------------------
  "P-S": {
    grund: "Angeschlagen, melancholisch, gibt nie auf: verbissene, vernarbte Außenseiter; keine Strahlemänner, kein Adel, keine Aufgeber.",
    // Chris 19.12.: Gewichte direkt in den Daten. Meiden deutlich schwerer als im Standard, Gern etwas höher, Summe weiter nach unten offen.
    gewichte: {
      gernRasse: 0.4, gernUnter: 0.35, gernUnterMax: 0.7, gernEigen: 0.35, gernEigenMax: 0.7, gernGesinnung: 0.4, optikGern: 0.4, optikMax: 0.9,
      meidenRasse: -1.2, meidenKlasse: -0.8, meidenUnter: -0.9, meidenUnterMax: -1.5, meidenEigen: -0.9, meidenEigenMax: -1.6, meidenGesinnung: -1.0, optikMeiden: -0.8,
    },
    deckelMax: 1.8,
    deckelMin: -4,
    ausschluss: {
      unter: ["Royalty", "Lord", "Angel", "Knight", "Cleric", "Healer"],
      eigen: ["FanFavorite"],
      gesinnung: ["r-g"],
    },
    gernEigen: ["Obsessive", "Paranoid", "Disciplined", "Fearless", "Vindictive", "ColdBlooded"],
    meidenEigen: ["Timid", "FaintHearted", "Lazy", "Relaxed", "Sexy", "Healthy", "Diva", "Egomaniac"],
    gernUnter: ["Isolated", "Maniac", "Wraith", "Apparition", "Undead", "Destroyer", "Executioner"],
    meidenUnter: ["God", "Ambassador"],
    gernGesinnung: ["c-b", "n-b"],
    meidenGesinnung: ["c-g", "n-g"],
    optikGern: ["düster", "traurig", "narben", "verletzt", "bandage", "verbunden", "melanchol", "gebrochen", "müde", "kaputt"],
    optikMeiden: ["strahlend", "golden", "fröhlich", "lachend", "sonnig", "freundlich", "niedlich", "zuckerwatte", "krone"],
  },
  "T-T": {
    grund: "Lehrer und Anführer als Kern; Meuterer und Skandalnudeln sind verboten.",
    gernEigen: ["Disciplined", "Loyal", "Diligent", "Eloquent", "Fair"],
    meidenEigen: ["Renegade", "Scandalous", "Vindictive", "Egomaniac", "Cheater", "Feisty"],
    gernUnter: ["Strategist", "Ambassador", "Guardian", "Lord"],
    meidenUnter: ["Rebel", "Maniac", "Trickster"],
    gernKlassen: ["Overseer", "Tactician", "Warlord"],
    optikGern: ["lehrer", "weise", "bart", "stab", "brille", "mentor", "buch", "tafel"],
    optikMeiden: ["meuterer", "rebell", "punk", "flammenschwert"],
  },
  "U-A": {
    grund: "Agenten und Spec-Ops: diszipliniert, unsichtbar, befehlstreu; Showmen und Rampensäue passen nicht.",
    gernEigen: ["Disciplined", "Cool", "Loyal", "Flexible", "Diligent"],
    meidenEigen: ["FanFavorite", "Egomaniac", "Diva", "Scandalous", "Renegade", "Feisty"],
    gernUnter: ["Agent", "Spec Ops", "Scout", "Assassin", "Engineer"],
    meidenUnter: ["Royalty", "Behemoth", "Creature", "Maniac"],
    optikGern: ["agent", "anzug", "sonnenbrille", "uniform", "tarn", "gewehr", "kapuze", "cyborg"],
    optikMeiden: ["gitarre", "kneipe", "bühne", "lachend", "märchen"],
  },
  "C-C": {
    grund: "Die Bank: Botschafter und Verhandler mit klarer Preis-Leistung; Verschwender und Egos sind No-Gos.",
    gernEigen: ["Eloquent", "Resourceful", "Diligent", "Flexible", "Cool"],
    meidenEigen: ["Gambler", "Lazy", "Egomaniac", "Diva", "Scandalous"],
    gernUnter: ["Ambassador", "Controller", "Strategist", "Engineer"],
    meidenUnter: ["Behemoth", "Creature", "Maniac", "Beast"],
    optikGern: ["anzug", "botschafter", "robe", "gold", "münze", "diplomat", "krawatte"],
    optikMeiden: ["dornen", "stachel", "monster", "titan", "bestie"],
  },
  "V-W": {
    grund: "Maskenhelden und Selbstjustiz: mutig und fair; Angsthasen und Betrüger sind keine Jäger.",
    gernEigen: ["Fearless", "Fair", "Altruistic", "Disciplined", "Motivated"],
    meidenEigen: ["Timid", "FaintHearted", "Cheater", "Cruel", "Scandalous"],
    gernUnter: ["Vigilante", "Hunter", "Agent", "Guardian", "Spec Ops", "Rebel"],
    meidenUnter: ["Servant", "Apparition", "Royalty"],
    optikGern: ["maske", "cape", "nacht", "stadt", "held", "gepanzert", "helm", "cyborg", "jäger"],
    optikMeiden: ["puppe", "spielzeug", "niedlich", "märchen", "blumen"],
  },
  "B-P": {
    grund: "Kleine Elite mit vielseitigem Top-End; flache Mittelklasse (beste Disziplin schwach) und Zauderer werden gemieden.",
    gernEigen: ["Ambitious", "Fearless", "Motivated", "FiredUp"],
    meidenEigen: ["Lazy", "FaintHearted", "Timid"],
    spitzeMin: 55,
    gernUnter: ["Assassin", "Warrior", "Spec Ops"],
    optikGern: ["elite", "koloss", "krieger", "panther", "schwarz", "gepanzert"],
  },
  "Z-H": {
    grund: "Underground-Opportunisten mit Risikoappetit: Echsen, Trickser, Ehrgeizige; der sichere Mittelmäßige ist verboten.",
    gernRassen: ["Lizard"],
    gernEigen: ["Ambitious", "Devious", "Gambler", "Renegade", "Manipulative", "Cool"],
    meidenEigen: ["Lazy", "FaintHearted", "Timid", "Relaxed"],
    spitzeMin: 55,
    gernUnter: ["Assassin", "Agent", "Trickster", "Rebel", "Scout"],
    optikGern: ["echse", "leder", "neon", "untergrund", "gasse", "mantel", "schwarz"],
    optikMeiden: ["niedlich", "märchen", "sanft", "blumen"],
  },
  // --- Teams mit Rassenliste: Eigenschaften, Größe und Optik oben drauf ----------------------------------------------------
  "V-V": {
    grund: "Wikinger mit rauer Frontmentalität; ängstliche Frontkämpfer sind das ausdrückliche No-Go.",
    gernEigen: ["Fearless", "Loyal", "Motivated", "FiredUp", "Healthy"],
    meidenEigen: ["Timid", "FaintHearted"],
    gernUnter: ["Viking", "Warrior", "Guardian", "Hunter"],
    optikGern: ["wikinger", "axt", "bart", "nordisch", "fell", "helm", "taverne"],
    optikMeiden: ["verängstigt", "erschrocken", "ängstlich", "zitternd"],
  },
  "S-C": {
    grund: "Brutale Kreuzritter: Feigheit unter Druck ist das No-Go; Wasser- und Pflanzenwesen passen nicht.",
    gernEigen: ["Fearless", "Disciplined", "Loyal", "Motivated", "FiredUp"],
    meidenEigen: ["Timid", "FaintHearted", "Cheater"],
    meidenRassen: ["Aqua", "Plant"],
    gernUnter: ["Knight", "Warrior", "Cleric", "Guardian"],
    gernKlassen: ["Templar", "Warlord", "Hero"],
    optikGern: ["kreuz", "ritter", "rüstung", "schild", "schwert", "fanatisch", "blut"],
    optikMeiden: ["krebs", "unterwasser", "niedlich", "schüchtern"],
  },
  "T-G": {
    grund: "Größe und rohe Power; klein, filigran und weich ist selten Priorität.",
    hoehe: { gernAb: 7, meidenBis: 3 },
    gernUnter: ["Behemoth", "Destroyer", "Beast", "Creature"],
    meidenEigen: ["Timid", "FaintHearted"],
    optikGern: ["riesig", "gigant", "koloss", "titan", "hünenhaft", "massiv"],
    optikMeiden: ["winzig", "klein", "zart", "filigran"],
  },
  "L-K": {
    grund: "Agile Untote und Nachtjäger; riesige Knochenkolosse sind nicht agil.",
    hoehe: { meidenAb: 8 },
    gernUnter: ["Undead", "Vampire", "Wraith", "Assassin", "Hunter"],
    gernKlassen: ["Rogue", "Sprinter"],
    meidenUnter: ["Angel", "Cleric", "Healer", "Monk", "Behemoth"],
    optikGern: ["skelett", "untot", "vampir", "geist", "nacht", "schnell"],
    optikMeiden: ["engel", "sonnig", "blumen"],
  },
  "L-R": {
    grund: "Untote, Vampire und Lichs: Stärke plus finstere Intelligenz.",
    gernUnter: ["Undead", "Vampire", "Wraith", "Warlock", "Drainer", "Apparition"],
    gernEigen: ["ColdBlooded", "Cruel", "Manipulative", "Obsessive"],
    meidenUnter: ["Angel", "Cleric", "Healer", "Monk"],
    meidenEigen: ["Altruistic", "FanFavorite"],
    optikGern: ["skelett", "untot", "vampir", "lich", "knochen", "geist", "grab"],
    optikMeiden: ["engel", "sonnig", "blumen", "niedlich"],
  },
  "G-G": {
    grund: "Engel, Paladine, rechtschaffene Ordnung; gefallene Engel, Untote und Dämonen passen nicht.",
    gernUnter: ["Angel", "Guardian", "Knight", "Cleric", "Healer", "God"],
    gernEigen: ["Fair", "Altruistic", "Disciplined", "Loyal", "Caring"],
    meidenUnter: ["Fallen Angel", "Prime Evil", "Undead", "Succubus", "Vampire", "Whore", "Wraith"],
    meidenEigen: ["Cruel", "Cheater", "Scandalous", "Vindictive", "Manipulative"],
    optikGern: ["engel", "heilig", "licht", "golden", "paladin", "flügel", "rüstung"],
    optikMeiden: ["friedhof", "dämon", "untot", "skelett", "vampir"],
  },
  "T-C": {
    grund: "Kirche des Friedens: Glaube, Harmonie, Heiler; Raubtiere, Skandalnudeln und Finsterlinge passen nicht.",
    gernUnter: ["Cleric", "Healer", "Angel", "Monk", "Guardian"],
    gernEigen: ["Altruistic", "Caring", "Fair", "Relaxed", "Loyal"],
    meidenUnter: ["Prime Evil", "Succubus", "Whore", "Maniac", "Destroyer", "Fallen Angel"],
    meidenEigen: ["Cruel", "Scandalous", "Vindictive", "Feisty", "Diva", "Cheater", "ColdBlooded"],
    optikGern: ["engel", "sanft", "friedlich", "kirche", "licht", "wolken", "heilig"],
    optikMeiden: ["finster", "friedhof", "blut", "dämon", "zerstört", "traurig"],
  },
  "D-P": {
    grund: "Death Peaches sind Bad Bitches: verführerisch, elegant, manipulativ, gefährlich; Heilerinnen, Fürsorgliche und gute Gesinnungen passen nicht.",
    // Chris 19.12.: Gewichte direkt in den Daten (kein Faktor), klare Fehlgriffe sind ausgeschlossen.
    gewichte: {
      gernRasse: 0.4, gernUnter: 0.35, gernUnterMax: 0.7, gernEigen: 0.35, gernEigenMax: 0.7, gernGesinnung: 0.4, optikGern: 0.4, optikMax: 0.9,
      meidenRasse: -1.2, meidenKlasse: -0.8, meidenUnter: -0.9, meidenUnterMax: -1.5, meidenEigen: -0.9, meidenEigenMax: -1.6, meidenGesinnung: -1.0, optikMeiden: -0.8,
    },
    deckelMax: 1.8,
    deckelMin: -4,
    ausschluss: {
      unter: ["Healer", "Cleric", "Angel", "Monk"],
      eigen: ["Caring", "Altruistic"],
    },
    meidenRassen: ["Orc", "Goblin", "Gnom", "Dwarf", "Tauren", "Construct", "Divine"],
    gernUnter: ["Succubus", "Whore", "Vampire", "Fallen Angel", "Prime Evil", "Assassin", "Warlock", "Trickster", "Ninja", "Drainer", "Ambassador"],
    gernEigen: ["Sexy", "Manipulative", "Devious", "Vindictive", "Cruel", "Diva"],
    meidenUnter: ["God", "Knight", "Guardian"],
    meidenEigen: ["Fair", "Timid", "FaintHearted", "Relaxed"],
    gernGesinnung: ["*-b"],
    meidenGesinnung: ["*-g"],
    optikGern: ["sukkub", "dämonin", "hörner", "verführ", "sexy", "elegant", "vamp", "leder", "dolch", "peitsche", "schwarz"],
    optikMeiden: ["strohhut", "orkin", "bauer", "moos", "heilig", "priester", "sanft", "niedlich", "freundlich"],
  },
  "H-R": {
    grund: "Dämonen aus der Hölle: brutal, stark, schnell; heilige Maskottchen passen nicht.",
    gernUnter: ["Prime Evil", "Destroyer", "Maniac", "Fallen Angel"],
    gernEigen: ["Cruel", "Feisty", "Vindictive", "ColdBlooded", "FiredUp"],
    meidenUnter: ["Angel", "Cleric", "Healer", "Monk", "God"],
    meidenEigen: ["Altruistic", "Caring", "Fair"],
    optikGern: ["dämon", "lava", "flammen", "hölle", "hörner", "teufel"],
    optikMeiden: ["engel", "niedlich", "freundlich"],
  },
  "B-B": {
    grund: "Wilde Power-/Speed-Monster; scheue und zahme Typen passen nicht.",
    gernUnter: ["Beast", "Behemoth", "Hunter", "Maniac"],
    gernEigen: ["Feisty", "Fearless", "FiredUp"],
    meidenEigen: ["Timid", "FaintHearted", "Relaxed", "Lazy"],
    optikGern: ["wolf", "fell", "klauen", "bestie", "wild", "reißzähne"],
    optikMeiden: ["blume", "niedlich", "freundlich"],
  },
  "R-L": {
    grund: "Chaotische Bestien (Werwölfe, Charger); Bürokraten und zahme Typen sind ungern gesehen.",
    gernUnter: ["Beast", "Behemoth", "Maniac", "Hunter"],
    gernEigen: ["Feisty", "Cruel", "FiredUp", "Fearless"],
    meidenEigen: ["Timid", "FaintHearted", "Relaxed", "Diligent"],
    meidenUnter: ["Servant", "Ambassador", "Agent", "Bot", "Engineer"],
    optikGern: ["werwolf", "bestie", "wild", "fell", "chaos", "klauen", "gehörnt"],
    optikMeiden: ["blumentopf", "blumen", "niedlich", "büro", "freundlich"],
  },
  "N-W": {
    grund: "Naturgewalten und Waldwesen; Konstrukte und Zerstörer sind ausdrückliches No-Go.",
    gernUnter: ["Druid", "Shaman", "Jungle", "Beast", "Hunter", "Pet Master"],
    gernEigen: ["Relaxed", "Caring", "Healthy", "Altruistic"],
    meidenRassen: ["Construct"],
    meidenUnter: ["Bot", "Augmented", "Engineer", "Destroyer"],
    optikGern: ["wald", "natur", "pflanze", "blätter", "moos", "baum", "tier"],
    optikMeiden: ["roboter", "metall", "fabrik", "maschine"],
  },
  "S-S": {
    grund: "Bots, Augmented und Constructs: Technik und Stahl; Wald- und Dschungelgolems sind der Identitätsbruch.",
    gernUnter: ["Bot", "Augmented", "Engineer"],
    gernEigen: ["Disciplined", "Diligent", "Cool"],
    meidenRassen: ["Plant"],
    meidenUnter: ["Jungle", "Druid", "Shaman"],
    meidenEigen: ["Feisty", "Gambler"],
    optikGern: ["roboter", "metall", "mechanisch", "cyborg", "stahl", "kugel"],
    optikMeiden: ["moos", "wald", "dschungel", "grün leuchtend", "blätter", "pflanze", "ranken"],
  },
  "P-C": {
    grund: "Reine Piratencrew; Landratten (Amtsstuben, Wald) nur als extreme Ausnahme.",
    gernUnter: ["Pirate", "Swashbuckler", "Wayfarer"],
    gernEigen: ["Fearless", "Feisty", "Gambler", "Resourceful"],
    meidenEigen: ["Timid", "FaintHearted"],
    meidenUnter: ["Agent", "Royalty", "Servant"],
    optikGern: ["pirat", "säbel", "schiff", "dreispitz", "segel", "augenklappe"],
    optikMeiden: ["bibliothek", "büro", "wald", "alter mann"],
  },
  "N-N": {
    grund: "Ninjas und Assassinen: Tempo, Stealth, Disziplin; Showmen und freundliche Windmagier passen nicht.",
    gernUnter: ["Ninja", "Assassin", "Scout", "Agent"],
    gernKlassen: ["Rogue", "Sprinter"],
    gernEigen: ["Cool", "Disciplined", "Fearless", "Flexible"],
    meidenEigen: ["Egomaniac", "Diva", "FanFavorite", "Lazy"],
    meidenUnter: ["Mage", "Cleric", "Healer", "Royalty"],
    optikGern: ["ninja", "schatten", "maske", "schwarz", "wurfmesser", "klinge"],
    optikMeiden: ["blumen", "fröhlich", "wehendes haar", "freundlich"],
  },
  "A-A": {
    grund: "Endzeit-Kader: isoliert, skeptisch, abgehärtet; Diven und Utopisten sind No-Gos.",
    gernUnter: ["Isolated", "Wayfarer", "Hunter", "Rebel"],
    gernEigen: ["Paranoid", "Resourceful", "Cool"],
    meidenEigen: ["Diva", "FanFavorite", "Altruistic", "Caring"],
    optikGern: ["ödland", "endzeit", "ruine", "wüste", "gasmaske", "verwüstet", "rost", "narben"],
    optikMeiden: ["tee", "freundlich", "bunt", "blumen", "märchen"],
  },
  "M-S": {
    grund: "Harmonie mit dunkler Verführung; Chaosquellen und unsoziale Brecher passen nicht.",
    gernUnter: ["Succubus", "Vampire", "Whore", "Ambassador"],
    gernEigen: ["Sexy", "Eloquent", "Caring", "Fair"],
    meidenEigen: ["Feisty", "Vindictive", "Renegade", "Cruel", "Egomaniac", "Paranoid"],
    meidenUnter: ["Behemoth", "Bot", "Creature"],
    optikGern: ["verführ", "sexy", "vampir", "samt", "elegant", "charm"],
    optikMeiden: ["moos", "alge", "sumpf", "roboter", "streng"],
  },
  "C-S": {
    grund: "Ehrenhafte, präzise Nahkämpfer; Metzger und Chaoten sind das No-Go.",
    gernUnter: ["Knight", "Warrior", "Swashbuckler", "Guardian"],
    gernEigen: ["Disciplined", "Fair", "Loyal", "Diligent", "Cool"],
    meidenEigen: ["Cruel", "Cheater", "Scandalous", "Egomaniac", "Devious", "Diva"],
    meidenUnter: ["Destroyer", "Maniac", "Behemoth", "Prime Evil"],
    optikGern: ["schwert", "klinge", "ritter", "samurai", "katana", "rüstung"],
    optikMeiden: ["koch", "metzger", "ohne waffe"],
  },
  "R-C": {
    grund: "Royaler Status-Kader: Würde und Haltung; öffentliche Peinlichkeiten sind das No-Go.",
    gernUnter: ["Royalty", "Lord", "Knight", "Guardian", "Ambassador"],
    gernEigen: ["Eloquent", "Fair", "Disciplined", "Loyal"],
    meidenEigen: ["Scandalous", "Cheater", "Feisty"],
    meidenUnter: ["Maniac", "Rebel", "Beast", "Creature", "Trickster"],
    optikGern: ["krone", "adel", "samt", "stickerei", "könig", "prinz", "thron", "edel"],
    optikMeiden: ["bettler", "zerlumpt", "schmutzig", "monster"],
  },
  "R-R": {
    grund: "Fisch- und Alien-Kern; Wasser, Tentakel, Tiefsee.",
    gernUnter: ["Aquatic", "Creature"],
    optikGern: ["wasser", "fisch", "meer", "tentakel", "unterwasser", "flosse", "koralle"],
    optikMeiden: ["wüste", "lava"],
  },
  "W-W": {
    grund: "Magier und Golems: Mental zuerst, dann Arcane-Fit.",
    gernUnter: ["Mage", "Warlock", "Alchemist", "Strategist"],
    gernEigen: ["Eloquent", "Diligent", "Resourceful"],
    optikGern: ["magier", "zauber", "stab", "robe", "buch", "hexe", "arkan"],
    optikMeiden: ["unterwäsche", "unterhose", "büro"],
  },
  "D-L": {
    grund: "Düstere Human-only-Fraktion; scheue Außenseiter und kindliche Typen passen nicht.",
    meidenEigen: ["Timid", "FaintHearted", "Lazy"],
    gernEigen: ["Disciplined", "Loyal", "ColdBlooded"],
    optikMeiden: ["kind", "lachend", "märchen"],
  },
  "V-D": {
    grund: "Amazonen und Pets: Jägerinnen, Elfen, Waldwesen; schwere Brecher passen nicht.",
    gernUnter: ["Amazoness", "Hunter", "Warrior", "Druid"],
    gernEigen: ["Fearless", "Fair"],
    optikGern: ["amazone", "jägerin", "elfe", "bogen", "speer", "wald", "blätter"],
    optikMeiden: ["schwere rüstung", "bart"],
  },
  "W-L": {
    grund: "Söldner: Identität über Kampf und Vertrag; niedliche Gesellen passen nicht.",
    gernEigen: ["Mercenary"],
    gernUnter: ["Warrior", "Spec Ops", "Guardian"],
    meidenEigen: ["Lazy", "Altruistic"],
    optikGern: ["söldner", "waffe", "panzer", "uniform", "kampf"],
    optikMeiden: ["niedlich", "herzen", "kugelauge", "schwebend"],
  },
  "M-M": {
    grund: "Multi-Champion-Topteam: Ehrgeiz und Spitze; Füller ohne Ehrgeiz sind verboten.",
    gernEigen: ["Ambitious", "FiredUp", "Motivated", "Fearless"],
    meidenEigen: ["Lazy", "Relaxed"],
    spitzeMin: 55,
  },
  // --- Die acht neuen Teams (40-Teams-Format, 18.12.): Rassen, Klassen und Eigenschaften kommen schon aus ihrem Strategieprofil
  // (`team-strategy-profiles.ts`); hier stehen die TYPEN (Unterklassen) aus den Profilen von Chris (Skala +4 und mehr bzw. -4 und
  // weniger, `/mnt/project-files/creator/team-profile-vorschlag.json`). Nur weiche Signale, nie ein Verbot.
  "L-D": {
    grund: "Das Haus gewinnt: Trickser, Glücksritter und Piraten sitzen am Tisch; Ritter, Mönche und Heiler passen nicht.",
    gernUnter: ["Trickster", "Swashbuckler", "Pirate"],
    meidenUnter: ["Knight", "Cleric", "Monk", "Angel", "Druid", "Vigilante", "Beast"],
  },
  "C-K": {
    grund: "Könige ohne Krone: Adel, Lords, Götter und Drachen; Diener, Wächter und Heiler ordnen sich nicht unter.",
    gernUnter: ["Royalty", "Lord", "Prime Evil", "God", "Vampire", "Dragon"],
    meidenUnter: ["Servant", "Guardian", "Agent", "Ninja", "Cleric", "Healer", "Bot", "Monk"],
  },
  "C-D": {
    grund: "Die entlaufene Speisekarte: Tiere, Späher und Wegläufer; Jäger, Henker und Untote sind die Küche.",
    gernUnter: ["Beast", "Jungle", "Wayfarer", "Scout", "Rebel"],
    meidenUnter: ["Hunter", "Executioner", "Assassin", "Drainer", "Prime Evil", "Undead", "Vampire", "Bot"],
  },
  "L-B": {
    grund: "Spätzünder: ruhige Hüter, Heiler und Naturwesen, die Zeit zum Wachsen bekommen; Kämpfer und Zerstörer passen nicht.",
    gernUnter: ["Druid", "Healer", "Guardian"],
    meidenUnter: ["Viking", "Pirate", "Warlock", "Assassin", "Executioner", "Drainer", "Maniac", "Destroyer", "Rebel", "Bot"],
  },
  "H-T": {
    grund: "Feindliche Übernahme: kalte Planer, Zerstörer und Spezialeinheiten; Heiler, Ritter und Mönche passen nicht.",
    gernUnter: ["Destroyer", "Controller", "Drainer", "Wraith", "Spec Ops", "Augmented", "Strategist"],
    meidenUnter: ["Monk", "Knight", "Healer", "Druid", "Cleric", "Guardian", "Vigilante", "God", "Angel", "Rebel"],
  },
  "P-I": {
    grund: "Platzstürmer: treue Fans, Wächter und Wikinger von der Straße; Adel, Götter und kalte Taktiker sind fremd.",
    gernUnter: ["Guardian", "Servant", "Rebel", "Viking"],
    meidenUnter: ["Lord", "Prime Evil", "Bot", "Agent", "Controller", "Royalty", "God", "Drainer", "Isolated"],
  },
  "W-D": {
    grund: "Gut durch: Jäger, Henker und Alchemisten in der Küche; Heiler, Mönche und Tierfreunde sind die Gegenseite.",
    gernUnter: ["Hunter", "Executioner", "Alchemist", "Controller"],
    meidenUnter: ["Healer", "Monk", "Undead", "Jungle", "Druid", "Pet Master", "Beast"],
  },
  "S-E": {
    grund: "Nebenwirkungen: Alchemisten, Ingenieure und Verrückte mit Erfindergeist; Ritter, Engel und Mönche passen nicht.",
    gernUnter: ["Alchemist", "Augmented", "Engineer", "Maniac"],
    meidenUnter: ["Knight", "Angel", "Cleric", "Monk", "Druid"],
  },
};


/**
 * Look-Regeln je Team (Stempel `kiDraftLore`, 20.12.): was man dem Spieler auf dem Bild ansieht (Wesen, Waffe, Geschlecht). Anlass (Chris
 * 20.12.): „bei Cold Steel sind ehrenhafte Schwertkämpfer, bei den Peaches Succubi, bei Silver Soldiers eine Bot-Armee“; der Code sah Waffen
 * und Wesen bisher gar nicht. Von Hand aus den Team-Geschichten; Werte sind die Wörter der Bildbeschreibung (`wesen`) und die Waffenarten
 * von `waffenArten`: klinge, dolch, wucht, stange, bogen, schuss, magie, schild.
 */
export const TEAM_LORE: Record<string, StoryRegel> = {
  "C-S": { grund: "Ehrenhafte Schwertkämpfer, Samurai und Duellanten; Schusswaffen passen nicht zum Kodex.", gernWaffe: ["klinge"], meidenWaffe: ["schuss"], lookGewichte: { gernWaffe: 0.7, gernWaffeMax: 1.4 } },
  "N-N": { grund: "Ninjas und Assassinen: Klingen und Dolche, keine schwere Wucht.", gernWaffe: ["dolch", "klinge"], meidenWaffe: ["wucht"] },
  "P-C": { grund: "Piraten: Säbel, Degen und Pistolen.", gernWaffe: ["klinge", "schuss"] },
  "V-V": { grund: "Wikinger: Äxte, Speere und Schwerter.", gernWaffe: ["wucht", "stange", "klinge"] },
  "S-C": { grund: "Kreuzritter: Schwert, Hammer und Schild.", gernWaffe: ["klinge", "wucht", "schild"] },
  "G-G": { grund: "Gladiatoren: Schwert, Dreizack, Speer und Schild.", gernWaffe: ["klinge", "stange", "schild"] },
  "W-W": { grund: "Zauberwirker: Stab, Buch und Magie.", gernWaffe: ["magie"] },
  "S-S": { grund: "Bot-Armee aus Stahl und Technik: Konstrukte und Roboter, keine Pflanzen und Tiere.", gernWesen: ["roboter_konstrukt"], meidenWesen: ["pflanze", "tier"], lookGewichte: { gernWesen: 0.7 } },
  "D-P": { grund: "Succubi und dunkle Verführerinnen: Dämoninnen, keine Engel, keine Männer.", gernWesen: ["daemon"], meidenWesen: ["engel"], meidenGeschlecht: ["maennlich"], deckelMax: 3.4 },
  "V-D": { grund: "Amazonen und Pets: keine männlichen Charaktere (Chris).", meidenGeschlecht: ["maennlich"], lookGewichte: { meidenGeschlecht: -1.5 } },
  "H-T": { grund: "Die Invasion: Voidborn und Aliens führen; Engel und Himmlische sind ein No-Go.", gernWesen: ["voidborn", "alien"], meidenWesen: ["engel"], lookGewichte: { meidenWesen: -1.2 } },
  "H-R": { grund: "Dämonen aus der Hölle; Engel passen nicht.", gernWesen: ["daemon"], meidenWesen: ["engel"] },
  "R-L": { grund: "Wilde Bestien und Werwölfe.", gernWesen: ["tier", "monster"] },
  "T-C": { grund: "Kirche des Friedens: Engel und Gläubige.", gernWesen: ["engel"] },
  "C-D": { grund: "Entlaufene Speisekarte: Wasserwesen, Tiere und Echsen.", gernWesen: ["fisch_wasser", "tier", "echse"] },
  "D-L": { grund: "Düstere Human-only-Fraktion.", gernWesen: ["mensch"] },
};

/** Waffenarten eines Spielers aus der Bildbeschreibung (`waffen[].art`): klinge, dolch, wucht, stange, bogen, schuss, magie, schild. */
export function waffenArten(waffen: unknown): Set<string> {
  const arten = new Set<string>();
  if (!Array.isArray(waffen)) return arten;
  for (const w of waffen) {
    const t = lc(typeof w === "string" ? w : (w as { art?: unknown } | null)?.art);
    if (!t) continue;
    if (/zauber|magie|buch|orb|kristall|flammenstab|stab\b/.test(t)) arten.add("magie");
    else if (/dolch|messer|kunai|stilett/.test(t)) arten.add("dolch");
    else if (/schwert|katana|säbel|rapier|degen|florett|klinge/.test(t)) arten.add("klinge");
    else if (/axt|hammer|keule|streitkolben|flegel|morgenstern/.test(t)) arten.add("wucht");
    else if (/speer|lanze|dreizack|sense|hellebarde|pike/.test(t)) arten.add("stange");
    else if (/bogen|armbrust/.test(t)) arten.add("bogen");
    else if (/gewehr|pistole|revolver|kanone|blaster|flinte|muskete|schrot/.test(t)) arten.add("schuss");
    else if (/schild/.test(t)) arten.add("schild");
    if (/schwert|katana|säbel|rapier|degen|klinge/.test(t) && /schild/.test(t)) arten.add("schild");
  }
  return arten;
}

export type SpielerLook = { wesen: string; geschlecht: string; waffen: Set<string> };
let lookCache: Map<string, SpielerLook> | null | undefined;

/** Strukturierte Merkmale aus `data/generated/spieler-optik.json` (Wesen, Geschlecht, Waffenarten); fehlt die Datei: `null`. */
export function ladeSpielerLook(angabe?: string): Map<string, SpielerLook> | null {
  // Der Standardpfad wird erst bei Bedarf gebaut: `path.join(process.cwd(), …)` je Aufruf war ein Hauptposten (wird je Spieler gefragt).
  if (angabe === undefined && lookCache !== undefined) return lookCache;
  const pfad = angabe ?? path.join(process.cwd(), "data/generated/spieler-optik.json");
  if (lookCache !== undefined && pfad.endsWith("spieler-optik.json")) return lookCache;
  let karte: Map<string, SpielerLook> | null = null;
  try {
    if (fs.existsSync(pfad)) {
      const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as Record<string, Record<string, unknown>>;
      const neu = new Map<string, SpielerLook>();
      if (roh && typeof roh === "object" && !Array.isArray(roh)) {
        for (const [id, o] of Object.entries(roh)) {
          if (!o || typeof o !== "object") continue;
          neu.set(id, { wesen: lc(o.wesen), geschlecht: lc(o.geschlecht), waffen: waffenArten(o.waffen) });
        }
      }
      karte = neu.size > 0 ? neu : null;
    }
  } catch {
    karte = null;
  }
  if (pfad.endsWith("spieler-optik.json")) lookCache = karte;
  return karte;
}

/** Nur für Tests: Zwischenspeicher der Look-Merkmale leeren. */
export function leereLookCache(): void {
  lookCache = undefined;
}

// ------------------------------------------------------------------------------------------------------------------
// Hilfen
// ------------------------------------------------------------------------------------------------------------------

const lc = (s: unknown) => String(s ?? "").trim().toLowerCase();
const liste = (a: unknown): string[] => (Array.isArray(a) ? a.map(lc).filter(Boolean) : []);
const menge = (a?: readonly string[]) => new Set((a ?? []).map(lc));
/** Namen des Strategieprofils, die im Bestand anders heißen. */
const PROFIL_ALIAS: Record<string, string> = { aquatic: "aqua", beast: "animal", android: "construct", synthetic: "construct", nature: "plant" };
const alias = (s: string) => PROFIL_ALIAS[s] ?? s;

type Merkmale = {
  rasse: string;
  klasse: string;
  unter: string[];
  eigen: string[];
  /** Gesinnung als `ordnung-moral` in Kleinbuchstaben (`c-b`); ohne Angabe `n-n`. */
  gesinnung: string;
  hoehe: number;
  spitze: number;
};

/** `C-B` -> `c-b`, `N`/`Neutral`/leer -> `n-n`. */
export function gesinnungsCode(alignment: unknown): string {
  const t = lc(alignment);
  const m = /^([rnc])-([gnb])$/.exec(t);
  return m ? `${m[1]}-${m[2]}` : "n-n";
}

/** Passt ein Gesinnungs-Code auf ein Muster (`c-b`, `*-b`, `r-*`)? */
export function gesinnungPasst(code: string, muster: ReadonlySet<string>): boolean {
  if (muster.size === 0) return false;
  const [o, m] = code.split("-");
  return muster.has(code) || muster.has(`*-${m}`) || muster.has(`${o}-*`);
}

const MERKMALE_CACHE = new WeakMap<Player, Merkmale>();
function merkmale(spieler: Player): Merkmale {
  const gemerkt = MERKMALE_CACHE.get(spieler);
  if (gemerkt) return gemerkt;
  const werte = Object.values(spieler.disciplineRatings ?? {}).filter((w): w is number => typeof w === "number" && Number.isFinite(w));
  const m: Merkmale = {
    rasse: lc(spieler.race),
    klasse: lc(spieler.className),
    unter: liste(spieler.subclasses),
    eigen: [...liste(spieler.traitsPositive), ...liste(spieler.traitsNegative)],
    gesinnung: gesinnungsCode(spieler.alignment),
    hoehe: ermittleSpielerHoehe(spieler.attributeSheetStats?.height, spieler.race, spieler.subclasses ?? []),
    spitze: werte.length ? Math.max(...werte) : 0,
  };
  MERKMALE_CACHE.set(spieler, m);
  return m;
}

/** Das zusammengeführte Regelwerk eines Teams (Tabelle plus Strategieprofil), einmal je Team gebaut. */
export type StoryKontext = {
  teamId: string;
  gernRassen: Set<string>;
  meidenRassen: Set<string>;
  gernKlassen: Set<string>;
  meidenKlassen: Set<string>;
  gernUnter: Set<string>;
  meidenUnter: Set<string>;
  gernEigen: Set<string>;
  meidenEigen: Set<string>;
  gernGesinnung: Set<string>;
  meidenGesinnung: Set<string>;
  w: StoryGewichte;
  deckelMin: number;
  deckelMax: number;
  ausschluss: { unter: Set<string>; eigen: Set<string>; rassen: Set<string>; klassen: Set<string>; gesinnung: Set<string> };
  hoehe: NonNullable<StoryRegel["hoehe"]>;
  spitzeMin: number;
  optikGern: string[];
  optikMeiden: string[];
  /** Look-Regeln (nur mit Stempel `kiDraftLore`, sonst leer). */
  look: { gernWesen: Set<string>; meidenWesen: Set<string>; gernWaffe: Set<string>; meidenWaffe: Set<string>; gernGeschlecht: Set<string>; meidenGeschlecht: Set<string>; w: LookGewichte };
  /** Abstufung einzelner Einträge (Stempel `kiDraftTabelle`); leer = überall 1. */
  faktor: Map<string, number>;
  /** Stempel `kiDraftTabelle` neu: Bild-Wesen „Engel“ zählt bei Dämonin/Succubus/Fallen Angel nicht als Meiden (Tyriana). */
  engelAusnahme: boolean;
  /** Hat das Team überhaupt eine Rasse in seiner Geschichte (Strategieprofil oder Tabelle)? Ohne: Merkmals-Regeln tragen. */
  hatRassenListe: boolean;
};

const KONTEXT_CACHE = new WeakMap<object, Map<string, StoryKontext>>();

/**
 * Das Regelwerk eines Teams. Die Listen des Strategieprofils zählen als Gern/Meiden für Rasse, Klasse, Unterklasse und Eigenschaft
 * zugleich (`Mercenary` ist eine Eigenschaft, `Viking` eine Unterklasse, `Mage` beides).
 */
export function baueStoryKontext(gameState: GameState, teamId: string): StoryKontext {
  let jeTeam = KONTEXT_CACHE.get(gameState.seasonState as object);
  if (!jeTeam) {
    jeTeam = new Map();
    KONTEXT_CACHE.set(gameState.seasonState as object, jeTeam);
  }
  const gemerkt = jeTeam.get(teamId);
  if (gemerkt) return gemerkt;
  const lore = kiDraftLoreFuer(gameState) === "neu";
  const tabelle = kiDraftTabelleFuer(gameState) === "neu";
  const loreBasis = lore ? TEAM_LORE[teamId] ?? {} : {};
  const loreRegel = tabelle && lore ? mischeRegel(loreBasis, TEAM_LORE_TABELLE[teamId]) : loreBasis;
  const regel = tabelle ? mischeRegel(TEAM_STORY[teamId], TEAM_STORY_TABELLE[teamId]) : TEAM_STORY[teamId] ?? {};
  const profil = getTeamStrategyProfile(gameState, teamId);
  const profilGern = [...liste(profil?.preferredRaces), ...liste(profil?.preferredClasses), ...liste(profil?.preferredTraits)].map(alias);
  const profilMeiden = [
    ...liste(profil?.avoidedRaces),
    ...liste(profil?.dislikedRaces),
    ...liste(profil?.avoidedClasses),
    ...liste(profil?.dislikedClasses),
    ...liste(profil?.dislikedTraits),
  ].map(alias);
  const kontext: StoryKontext = {
    teamId,
    gernRassen: new Set([...menge(regel.gernRassen), ...profilGern]),
    meidenRassen: new Set([...menge(regel.meidenRassen), ...profilMeiden]),
    gernKlassen: new Set([...menge(regel.gernKlassen), ...profilGern]),
    meidenKlassen: new Set([...menge(regel.meidenKlassen), ...profilMeiden]),
    gernUnter: new Set([...menge(regel.gernUnter), ...profilGern]),
    meidenUnter: new Set([...menge(regel.meidenUnter), ...profilMeiden]),
    gernEigen: new Set([...menge(regel.gernEigen), ...profilGern]),
    meidenEigen: new Set([...menge(regel.meidenEigen), ...profilMeiden]),
    gernGesinnung: menge(regel.gernGesinnung),
    meidenGesinnung: menge(regel.meidenGesinnung),
    w: { ...W, ...(lore ? W_LORE_UEBER : {}), ...(regel.gewichte ?? {}) },
    deckelMin: regel.deckelMin ?? (lore ? DECKEL_MIN_LORE : DECKEL_MIN),
    deckelMax: loreRegel.deckelMax ?? regel.deckelMax ?? (lore ? DECKEL_MAX_LORE : DECKEL_MAX),
    ausschluss: {
      unter: menge(regel.ausschluss?.unter),
      eigen: menge(regel.ausschluss?.eigen),
      rassen: menge(regel.ausschluss?.rassen),
      klassen: menge(regel.ausschluss?.klassen),
      gesinnung: menge(regel.ausschluss?.gesinnung),
    },
    hoehe: regel.hoehe ?? {},
    spitzeMin: regel.spitzeMin ?? 0,
    optikGern: (regel.optikGern ?? []).map(lc),
    optikMeiden: (regel.optikMeiden ?? []).map(lc),
    look: {
      gernWesen: menge(loreRegel.gernWesen),
      meidenWesen: menge(loreRegel.meidenWesen),
      gernWaffe: menge(loreRegel.gernWaffe),
      meidenWaffe: menge(loreRegel.meidenWaffe),
      gernGeschlecht: menge(loreRegel.gernGeschlecht),
      meidenGeschlecht: menge(loreRegel.meidenGeschlecht),
      w: { ...W_LOOK, ...(loreRegel.lookGewichte ?? {}) },
    },
    faktor: new Map(Object.entries({ ...(regel.faktor ?? {}), ...(loreRegel.faktor ?? {}) }).map(([k, v]) => [lc(k), v])),
    engelAusnahme: tabelle,
    hatRassenListe: liste(profil?.preferredRaces).length > 0 || (regel.gernRassen ?? []).length > 0,
  };
  jeTeam.set(teamId, kontext);
  return kontext;
}

// ------------------------------------------------------------------------------------------------------------------
// Bildbeschreibung (optional)
// ------------------------------------------------------------------------------------------------------------------

let optikCache: Map<string, string> | null | undefined;

/** `data/generated/spieler-optik.json`: Objekt `playerId → Text` oder Liste mit `playerId`/`id`. Fehlt die Datei: `null`. */
export function ladeSpielerOptik(angabe?: string): Map<string, string> | null {
  if (angabe === undefined && optikCache !== undefined) return optikCache;
  const pfad = angabe ?? path.join(process.cwd(), "data/generated/spieler-optik.json");
  if (optikCache !== undefined && pfad.endsWith("spieler-optik.json")) return optikCache;
  let karte: Map<string, string> | null = null;
  try {
    if (fs.existsSync(pfad)) {
      const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as unknown;
      const text = (v: unknown): string => {
        if (typeof v === "string") return v;
        if (v && typeof v === "object") {
          const o = v as Record<string, unknown>;
          for (const k of ["beschreibung", "optik", "text", "description", "kurz", "zusammenfassung"]) if (typeof o[k] === "string") return o[k] as string;
          return Object.values(o).filter((x) => typeof x === "string").join(" ");
        }
        return "";
      };
      const neu = new Map<string, string>();
      if (Array.isArray(roh)) {
        for (const e of roh as Array<Record<string, unknown>>) {
          const id = String(e.playerId ?? e.id ?? "");
          if (id) neu.set(id, lc(text(e)));
        }
      } else if (roh && typeof roh === "object") {
        const o = roh as Record<string, unknown>;
        const eintraege = (o.spieler ?? o.players ?? o.eintraege ?? o) as Record<string, unknown>;
        for (const [id, v] of Object.entries(eintraege)) neu.set(id, lc(text(v)));
      }
      for (const [k, v] of neu) if (!v.trim()) neu.delete(k);
      karte = neu.size > 0 ? neu : null;
    }
  } catch {
    karte = null;
  }
  if (pfad.endsWith("spieler-optik.json")) optikCache = karte;
  return karte;
}

/** Nur für Tests: Zwischenspeicher der Bildbeschreibungen leeren. */
export function leereOptikCache(): void {
  optikCache = undefined;
}

// ------------------------------------------------------------------------------------------------------------------
// Bewertung
// ------------------------------------------------------------------------------------------------------------------

export type StoryPosten = { art: "gern" | "meiden" | "ausschluss" | "fueller"; quelle: string; wert: number };

function sammle(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null): StoryPosten[] {
  const m = merkmale(spieler);
  const posten: StoryPosten[] = [];
  const treffer = (liste_: string[], menge_: Set<string>) => liste_.filter((x) => menge_.has(x));
  /** Faktor eines Eintrags (Stempel `kiDraftTabelle`); ohne Eintrag 1. */
  const fk = (n: string) => kontext.faktor.get(n) ?? 1;
  const fkSumme = (l: string[]) => l.reduce((a, n) => a + fk(n), 0);

  if (kontext.gernRassen.has(m.rasse)) posten.push({ art: "gern", quelle: `Rasse ${m.rasse}`, wert: kontext.w.gernRasse * fk(m.rasse) });
  if (kontext.gernKlassen.has(m.klasse)) posten.push({ art: "gern", quelle: `Klasse ${m.klasse}`, wert: kontext.w.gernKlasse * fk(m.klasse) });
  const gu = treffer(m.unter, kontext.gernUnter);
  if (gu.length) posten.push({ art: "gern", quelle: `Unterklasse ${gu.join("/")}`, wert: Math.min(kontext.w.gernUnterMax, kontext.w.gernUnter * fkSumme(gu)) });
  const ge = treffer(m.eigen, kontext.gernEigen);
  if (ge.length) posten.push({ art: "gern", quelle: `Eigenschaft ${ge.join("/")}`, wert: Math.min(kontext.w.gernEigenMax, kontext.w.gernEigen * fkSumme(ge)) });

  if (kontext.meidenRassen.has(m.rasse)) posten.push({ art: "meiden", quelle: `Rasse ${m.rasse}`, wert: kontext.w.meidenRasse * fk(m.rasse) });
  if (kontext.meidenKlassen.has(m.klasse)) posten.push({ art: "meiden", quelle: `Klasse ${m.klasse}`, wert: kontext.w.meidenKlasse * fk(m.klasse) });
  const mu = treffer(m.unter, kontext.meidenUnter);
  if (mu.length) posten.push({ art: "meiden", quelle: `Unterklasse ${mu.join("/")}`, wert: Math.max(kontext.w.meidenUnterMax * Math.max(1, fkSumme(mu) / mu.length), kontext.w.meidenUnter * fkSumme(mu)) });
  const me = treffer(m.eigen, kontext.meidenEigen);
  if (me.length) posten.push({ art: "meiden", quelle: `Eigenschaft ${me.join("/")}`, wert: Math.max(kontext.w.meidenEigenMax * Math.max(1, fkSumme(me) / me.length), kontext.w.meidenEigen * fkSumme(me)) });

  if (gesinnungPasst(m.gesinnung, kontext.gernGesinnung)) posten.push({ art: "gern", quelle: `Gesinnung ${m.gesinnung}`, wert: kontext.w.gernGesinnung });
  if (gesinnungPasst(m.gesinnung, kontext.meidenGesinnung)) posten.push({ art: "meiden", quelle: `Gesinnung ${m.gesinnung}`, wert: kontext.w.meidenGesinnung });

  const aus = kontext.ausschluss;
  const au = treffer(m.unter, aus.unter);
  if (au.length) posten.push({ art: "ausschluss", quelle: `Unterklasse ${au.join("/")}`, wert: AUSSCHLUSS_WERT });
  const ae = treffer(m.eigen, aus.eigen);
  if (ae.length) posten.push({ art: "ausschluss", quelle: `Eigenschaft ${ae.join("/")}`, wert: AUSSCHLUSS_WERT });
  if (aus.rassen.has(m.rasse)) posten.push({ art: "ausschluss", quelle: `Rasse ${m.rasse}`, wert: AUSSCHLUSS_WERT });
  if (aus.klassen.has(m.klasse)) posten.push({ art: "ausschluss", quelle: `Klasse ${m.klasse}`, wert: AUSSCHLUSS_WERT });
  if (gesinnungPasst(m.gesinnung, aus.gesinnung)) posten.push({ art: "ausschluss", quelle: `Gesinnung ${m.gesinnung}`, wert: AUSSCHLUSS_WERT });

  const h = kontext.hoehe;
  if (h.gernAb != null && m.hoehe >= h.gernAb) posten.push({ art: "gern", quelle: `Größe ${m.hoehe}`, wert: kontext.w.hoeheGern });
  if (h.meidenBis != null && m.hoehe <= h.meidenBis) posten.push({ art: "meiden", quelle: `Größe ${m.hoehe}`, wert: kontext.w.hoeheMeiden });
  if (h.meidenAb != null && m.hoehe >= h.meidenAb) posten.push({ art: "meiden", quelle: `Größe ${m.hoehe}`, wert: kontext.w.hoeheMeiden });

  if (kontext.spitzeMin > 0 && m.spitze < kontext.spitzeMin) {
    const anteil = Math.min(1, (kontext.spitzeMin - m.spitze) / 15);
    posten.push({ art: "meiden", quelle: `flache Spitze ${Math.round(m.spitze)}`, wert: kontext.w.spitze * anteil });
  }

  const look = ladeSpielerLook()?.get(spieler.id);
  const lk = kontext.look;
  if (look) {
    if (lk.gernWesen.has(look.wesen)) posten.push({ art: "gern", quelle: `Wesen ${look.wesen}`, wert: lk.w.gernWesen * fk(look.wesen) });
    // Tyriana (Stempel kiDraftTabelle): das Bild „dunkler Engel“ bei Dämonin, Succubus oder Fallen Angel ist kein echter Engel
    const dunklerEngel = kontext.engelAusnahme && look.wesen === "engel" && (m.rasse === "demon" || m.unter.includes("succubus") || m.unter.includes("fallen angel"));
    if (lk.meidenWesen.has(look.wesen) && !dunklerEngel) posten.push({ art: "meiden", quelle: `Wesen ${look.wesen}`, wert: lk.w.meidenWesen * fk(look.wesen) });
    const gw = [...look.waffen].filter((a) => lk.gernWaffe.has(a));
    if (gw.length) posten.push({ art: "gern", quelle: `Waffe ${gw.join("/")}`, wert: Math.min(lk.w.gernWaffeMax, lk.w.gernWaffe * gw.length) });
    const mw = [...look.waffen].filter((a) => lk.meidenWaffe.has(a));
    if (mw.length && gw.length === 0) posten.push({ art: "meiden", quelle: `Waffe ${mw.join("/")}`, wert: lk.w.meidenWaffe });
    if (lk.gernGeschlecht.has(look.geschlecht)) posten.push({ art: "gern", quelle: `Geschlecht ${look.geschlecht}`, wert: lk.w.gernGeschlecht });
    if (lk.meidenGeschlecht.has(look.geschlecht)) posten.push({ art: "meiden", quelle: `Geschlecht ${look.geschlecht}`, wert: lk.w.meidenGeschlecht });
  }

  const text = optik?.get(spieler.id);
  if (text) {
    const og = kontext.optikGern.filter((k) => text.includes(k));
    const om = kontext.optikMeiden.filter((k) => text.includes(k));
    if (og.length) posten.push({ art: "gern", quelle: `Bild ${og.slice(0, 2).join("/")}`, wert: Math.min(kontext.w.optikMax, kontext.w.optikGern * og.length) });
    if (om.length) posten.push({ art: "meiden", quelle: `Bild ${om.slice(0, 2).join("/")}`, wert: Math.max(-kontext.w.optikMax, kontext.w.optikMeiden * om.length) });
  }
  return posten;
}

/** Füller-Malus (gilt für alle Teams): beste Disziplin unter `EINSETZBAR_MIN`, voll ab `FUELLER_VOLL`. */
export function fuellerMalus(spieler: Player): number {
  const spitze = merkmale(spieler).spitze;
  if (spitze >= EINSETZBAR_MIN) return 0;
  const anteil = Math.min(1, (EINSETZBAR_MIN - spitze) / (EINSETZBAR_MIN - FUELLER_VOLL));
  return FUELLER_MALUS * anteil;
}

/** Aufschlüsselung eines Spielers für ein Team (Bericht, Tests): alle Posten und die gedeckelte Summe. */
export function storyPosten(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null = null): { posten: StoryPosten[]; summe: number } {
  const posten = sammle(kontext, spieler, optik);
  const fueller = fuellerMalus(spieler);
  if (fueller < 0) posten.push({ art: "fueller", quelle: "in keiner Disziplin einsetzbar", wert: fueller });
  if (posten.some((p) => p.art === "ausschluss")) return { posten, summe: AUSSCHLUSS_WERT };
  const roh = posten.reduce((s, p) => s + p.wert, 0);
  return { posten, summe: Math.round(Math.min(kontext.deckelMax, Math.max(kontext.deckelMin, roh)) * 100) / 100 };
}

/** Der Zusatz zu `themeFit` für diesen Spieler bei diesem Team (0 = kein Hinweis). */
export function storyDelta(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null = null): number {
  if (!merkerAktiv()) return storyPosten(kontext, spieler, optik).summe;
  // Im Abschluss fragen Merkliste, Gebote und Scouting dieselben Spieler für dasselbe Regelwerk: einmal je Regelwerk und Spieler rechnen.
  const summen = gemerkt(kontextSignatur(kontext), optik ?? OHNE_OPTIK, () => new WeakMap<Player, number>());
  let summe = summen.get(spieler);
  if (summe === undefined) summen.set(spieler, (summe = storyPosten(kontext, spieler, optik).summe));
  return summe;
}

const OHNE_OPTIK = {};
const KONTEXT_SIGNATUR = new WeakMap<StoryKontext, string>();

/** Alles, was das Regelwerk ausmacht (ohne Team-Kennung), als Text: gleiche Signatur heißt gleiche Zahlen. */
function kontextSignatur(kontext: StoryKontext): string {
  let signatur = KONTEXT_SIGNATUR.get(kontext);
  if (signatur === undefined) {
    const { teamId: _teamId, ...regelwerk } = kontext;
    void _teamId;
    // Einmal je Regelwerk gebaut und als Ganzes gemerkt: ein je Aufruf neu zusammengesetzter Text müsste jedes Mal neu gehasht werden.
    KONTEXT_SIGNATUR.set(kontext, (signatur = `story:${JSON.stringify(regelwerk, (_name, wert) => (wert instanceof Set || wert instanceof Map ? Array.from(wert) : wert))}`));
  }
  return signatur;
}

/** Strenge Prüfung „Nicht gepickt“: gibt es mindestens einen Meiden-Posten (Eigenschaft, Unterklasse, Rasse, Klasse, Größe, Bild)? */
export function storyVerstoss(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null = null): { verstoss: boolean; gruende: string[] } {
  const gruende = storyPosten(kontext, spieler, optik).posten.filter((p) => p.art === "meiden" || p.art === "ausschluss").map((p) => p.quelle);
  return { verstoss: gruende.length > 0, gruende };
}

/**
 * Ist der Zusatz für diesen Aufruf an? Im Draft (Draft-Saat gesetzt) mit Stempel `kiDraftStory` `neu`; Merkliste, Käufer-Gebot und Chefscout
 * bauen den Rahmen ohne Saat und bekommen ihn mit `marktModus` und Stempel `kiLoreMarkt` `neu` (ohne Jitter, reine Funktion des Spielstands).
 */
export function storyAktiv(gameState: GameState, draftSeed: string | null | undefined, marktModus = false): boolean {
  if (kiDraftStoryFuer(gameState) !== "neu") return false;
  return draftSeed != null || (marktModus && loreMarktAktiv(gameState));
}

// ------------------------------------------------------------------------------------------------------------------
// MARKT (Stempel `kiLoreMarkt`, 20.12.): dieselbe Passung beim Verkaufen, Merken und Sichten
// ------------------------------------------------------------------------------------------------------------------

/** Zahlen der Markt-Regel (Daten statt Faktor). Die Passung (`storyDelta`) wird auf +-`passungDeckel` begrenzt. */
export const LORE_MARKT = {
  passungDeckel: 3,
  /** Verkauf: Anteil des Marktwerts je Passungspunkt, der den Kosten-Nutzen-Vorteil verschiebt (höchstens 3 x 3 % = 9 % MW). */
  verkaufJePassung: 0.03,
  /** Sichtung des Chefscouts: Punkte (Disziplinwert) je Passungspunkt, nur für die Reihenfolge des Suchfelds. */
  sichtungPunkteJePassung: 1.5,
} as const;

/** Wirkt die Markt-Regel? Sie braucht die Draft-Geschichte (`kiDraftStory` neu), sonst gibt es keine Passung. */
export function loreMarktAktiv(gameState: GameState): boolean {
  return kiLoreMarktFuer(gameState) === "neu" && kiDraftStoryFuer(gameState) === "neu";
}

/** Passung eines Spielers zur Geschichte eines Teams, begrenzt auf +-`passungDeckel` (0 ohne aktive Regel). */
export function loreMarktPassung(gameState: GameState, teamId: string, spieler: Player): number {
  if (!loreMarktAktiv(gameState)) return 0;
  const delta = storyDelta(baueStoryKontext(gameState, teamId), spieler, ladeSpielerOptik());
  return Math.max(-LORE_MARKT.passungDeckel, Math.min(LORE_MARKT.passungDeckel, delta));
}

/** Verkauf: Verschiebung des Vorteils in C. Passt der Spieler, bleibt er eher (negativ), passt er nicht, geht er eher (positiv). */
export function loreVerkaufsAnpassung(passung: number, marktwert: number): number {
  return -passung * LORE_MARKT.verkaufJePassung * Math.max(0, marktwert) || 0;
}
