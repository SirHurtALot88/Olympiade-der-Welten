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
import fs from "node:fs";
import path from "node:path";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { ermittleSpielerHoehe } from "@/lib/player-generator/provisional-height";
import { kiDraftStoryFuer } from "@/lib/resolve/ki-draft-story";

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
  hoeheGern: 0.3,
  hoeheMeiden: -0.6,
  spitze: -0.8,
  optikGern: 0.3,
  optikMeiden: -0.5,
  optikMax: 0.6,
} as const;

export type StoryRegel = {
  gernRassen?: string[];
  meidenRassen?: string[];
  gernKlassen?: string[];
  meidenKlassen?: string[];
  gernUnter?: string[];
  meidenUnter?: string[];
  gernEigen?: string[];
  meidenEigen?: string[];
  /** Größe 1 bis 10 (`ermittleSpielerHoehe`): gernAb = groß gern, meidenBis = klein ungern, meidenAb = groß ungern. */
  hoehe?: { gernAb?: number; meidenAb?: number; meidenBis?: number };
  /** Elite-Teams: beste Disziplin unter diesem Wert ist ein Meiden-Signal („flache Tiefe“). */
  spitzeMin?: number;
  optikGern?: string[];
  optikMeiden?: string[];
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
    grund: "Angeschlagen, melancholisch, gibt nie auf: düstere und verbissene Typen, keine Strahlemänner, keine Angsthasen.",
    gernEigen: ["Obsessive", "Paranoid", "Disciplined", "Fearless", "Vindictive"],
    meidenEigen: ["Timid", "FaintHearted", "Lazy", "FanFavorite", "Relaxed", "Sexy", "Healthy"],
    gernUnter: ["Isolated", "Maniac", "Wraith", "Apparition"],
    meidenUnter: ["Angel", "God", "Royalty", "Ambassador", "Knight", "Cleric"],
    optikGern: ["düster", "traurig", "narben", "verletzt", "bandage", "verbunden", "melanchol", "gebrochen", "müde", "kaputt"],
    optikMeiden: ["strahlend", "golden", "fröhlich", "lachend", "sonnig", "freundlich", "niedlich", "zuckerwatte"],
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
    meidenRassen: ["Aqua", "Fish", "Plant"],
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
    grund: "Sukkubi: elegant, gefährlich, manipulativ; Frömmler und plumpe Rassen passen nicht.",
    meidenRassen: ["Orc", "Goblin", "Gnom", "Dwarf", "Tauren"],
    gernUnter: ["Succubus", "Whore", "Vampire", "Ambassador"],
    gernEigen: ["Sexy", "Manipulative", "Devious", "Eloquent"],
    meidenUnter: ["Angel", "Cleric", "Monk", "God"],
    optikGern: ["sukkub", "dämonin", "hörner", "verführ", "sexy", "elegant"],
    optikMeiden: ["strohhut", "orkin", "bauer", "moos"],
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
  hoehe: number;
  spitze: number;
};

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
  hoehe: NonNullable<StoryRegel["hoehe"]>;
  spitzeMin: number;
  optikGern: string[];
  optikMeiden: string[];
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
  const regel = TEAM_STORY[teamId] ?? {};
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
    hoehe: regel.hoehe ?? {},
    spitzeMin: regel.spitzeMin ?? 0,
    optikGern: (regel.optikGern ?? []).map(lc),
    optikMeiden: (regel.optikMeiden ?? []).map(lc),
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
export function ladeSpielerOptik(pfad = path.join(process.cwd(), "data/generated/spieler-optik.json")): Map<string, string> | null {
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

export type StoryPosten = { art: "gern" | "meiden" | "fueller"; quelle: string; wert: number };

function sammle(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null): StoryPosten[] {
  const m = merkmale(spieler);
  const posten: StoryPosten[] = [];
  const treffer = (liste_: string[], menge_: Set<string>) => liste_.filter((x) => menge_.has(x));

  if (kontext.gernRassen.has(m.rasse)) posten.push({ art: "gern", quelle: `Rasse ${m.rasse}`, wert: W.gernRasse });
  if (kontext.gernKlassen.has(m.klasse)) posten.push({ art: "gern", quelle: `Klasse ${m.klasse}`, wert: W.gernKlasse });
  const gu = treffer(m.unter, kontext.gernUnter);
  if (gu.length) posten.push({ art: "gern", quelle: `Unterklasse ${gu.join("/")}`, wert: Math.min(W.gernUnterMax, W.gernUnter * gu.length) });
  const ge = treffer(m.eigen, kontext.gernEigen);
  if (ge.length) posten.push({ art: "gern", quelle: `Eigenschaft ${ge.join("/")}`, wert: Math.min(W.gernEigenMax, W.gernEigen * ge.length) });

  if (kontext.meidenRassen.has(m.rasse)) posten.push({ art: "meiden", quelle: `Rasse ${m.rasse}`, wert: W.meidenRasse });
  if (kontext.meidenKlassen.has(m.klasse)) posten.push({ art: "meiden", quelle: `Klasse ${m.klasse}`, wert: W.meidenKlasse });
  const mu = treffer(m.unter, kontext.meidenUnter);
  if (mu.length) posten.push({ art: "meiden", quelle: `Unterklasse ${mu.join("/")}`, wert: Math.max(W.meidenUnterMax, W.meidenUnter * mu.length) });
  const me = treffer(m.eigen, kontext.meidenEigen);
  if (me.length) posten.push({ art: "meiden", quelle: `Eigenschaft ${me.join("/")}`, wert: Math.max(W.meidenEigenMax, W.meidenEigen * me.length) });

  const h = kontext.hoehe;
  if (h.gernAb != null && m.hoehe >= h.gernAb) posten.push({ art: "gern", quelle: `Größe ${m.hoehe}`, wert: W.hoeheGern });
  if (h.meidenBis != null && m.hoehe <= h.meidenBis) posten.push({ art: "meiden", quelle: `Größe ${m.hoehe}`, wert: W.hoeheMeiden });
  if (h.meidenAb != null && m.hoehe >= h.meidenAb) posten.push({ art: "meiden", quelle: `Größe ${m.hoehe}`, wert: W.hoeheMeiden });

  if (kontext.spitzeMin > 0 && m.spitze < kontext.spitzeMin) {
    const anteil = Math.min(1, (kontext.spitzeMin - m.spitze) / 15);
    posten.push({ art: "meiden", quelle: `flache Spitze ${Math.round(m.spitze)}`, wert: W.spitze * anteil });
  }

  const text = optik?.get(spieler.id);
  if (text) {
    const og = kontext.optikGern.filter((k) => text.includes(k));
    const om = kontext.optikMeiden.filter((k) => text.includes(k));
    if (og.length) posten.push({ art: "gern", quelle: `Bild ${og.slice(0, 2).join("/")}`, wert: Math.min(W.optikMax, W.optikGern * og.length) });
    if (om.length) posten.push({ art: "meiden", quelle: `Bild ${om.slice(0, 2).join("/")}`, wert: Math.max(-W.optikMax, W.optikMeiden * om.length) });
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
  const roh = posten.reduce((s, p) => s + p.wert, 0);
  return { posten, summe: Math.round(Math.min(DECKEL_MAX, Math.max(DECKEL_MIN, roh)) * 100) / 100 };
}

/** Der Zusatz zu `themeFit` für diesen Spieler bei diesem Team (0 = kein Hinweis). */
export function storyDelta(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null = null): number {
  return storyPosten(kontext, spieler, optik).summe;
}

/** Strenge Prüfung „Nicht gepickt“: gibt es mindestens einen Meiden-Posten (Eigenschaft, Unterklasse, Rasse, Klasse, Größe, Bild)? */
export function storyVerstoss(kontext: StoryKontext, spieler: Player, optik: Map<string, string> | null = null): { verstoss: boolean; gruende: string[] } {
  const gruende = storyPosten(kontext, spieler, optik).posten.filter((p) => p.art === "meiden").map((p) => p.quelle);
  return { verstoss: gruende.length > 0, gruende };
}

/**
 * Ist der Zusatz für diesen Aufruf an? Nur im Draft (Draft-Saat gesetzt; Merkliste und Chefscout bauen den Rahmen ohne Saat) und
 * nur mit Stempel `neu`.
 */
export function storyAktiv(gameState: GameState, draftSeed: string | null | undefined): boolean {
  return draftSeed != null && kiDraftStoryFuer(gameState) === "neu";
}
