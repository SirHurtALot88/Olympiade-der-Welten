/**
 * KLUB-HANDEL BEWERTEN (KM5): was eine Zeile auf dem Tisch dem angerufenen Klub bringt und was sie ihn kostet. Rein.
 * Jede Zeile zählt nur, wenn sie im Spiel wirklich etwas tut. Alle Zahlen sind ungemessene Startwerte (`KLUB_HANDEL_ZAHLEN`).
 */
import type { GameState, GespraechPosten } from "@/lib/data/olyDataTypes";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { gedaechtnisSumme, istKiTeam, klubWert, KLUB_GEDAECHTNIS_ZAHLEN } from "@/lib/klub/klub-beziehung";
import { gegnerSpitze } from "@/lib/klub/klub-wille";
import { geldText, gespraechsWoche, hatWortGebrochen, interesseStufe, klubHandelVon, laufendeAbmachungen, saisonNr } from "@/lib/klub/klub-handel-lesen";
import { getLendableCash } from "@/lib/finance/loan-service";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutKraftBekannte } from "@/lib/scouting/scout-kraft";
import { befreundet, listenGebuehr } from "@/lib/leihe/leihe";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";

export const KLUB_HANDEL_ZAHLEN = {
  gewicht: {
    ruhig: { geld: 1.3, gefallen: 0.7, bericht: 0.4 },
    taktiker: { geld: 1, gefallen: 1.3, bericht: 1.2 },
    draufgaenger: { geld: 1.1, gefallen: 0.8, bericht: 0.8 },
    hitzkopf: { geld: 1, gefallen: 1, bericht: 0.8 },
  } satisfies Record<ManagerCharakter, { geld: number; gefallen: number; bericht: number }>,
  gefallenWert: { klein: 1.5, gross: 4 },
  /** Mit Regel `klubPaket` (Skizze 02.01.): 1 Punkt klein, 3 Punkte groß. */
  gefallenWertPaket: { klein: 1, gross: 3 },
  /** Ein Bericht zählt erst, wenn er so viel Wissen (Prozentpunkte) dazubringt. */
  berichtAb: 15,
  punkte: 5,
  /** Darunter redet ein Klub gar nicht über Abmachungen. */
  keineChanceAb: -4,
  /** „Nicht abwerben“ und „Nicht bieten“: so viele laufende Zusagen dieser Art verträgt ein Klub gleichzeitig. */
  zusagenMax: 2,
  nichtAbwerben: {
    /** Grundpreis (C): ein Wort für eine ganze Saison ist nie fast umsonst. */
    grund: 2.5,
    /** Je Spieler von mir, den sie wollen: fester Teil und Anteil am Marktwert, nach Interesse-Stufe (2 interessiert, 3 Wunschziel). */
    interessiert: { fest: 1.5, anteil: 0.08 },
    wunschziel: { fest: 3, anteil: 0.15 },
    /** Wie stark mein Kader für sie ist: Anteil am Marktwert über ihrem Kaderschnitt, die fünf Besten. */
    kaderAnteil: 0.1,
  },
  /** Unter Menschen: höchstens so viel über dem Wert der Zeilen der Gegenseite darf Geld fließen. */
  menschenGeldFaktor: 1.35,
  /** Geldbremse: je so viel schon erhaltenes Gesprächsgeld der Saison zählt ein weiteres C für Ware nur noch halb (C). */
  geldBremseWeite: 2.5,
} as const;

const Z = KLUB_HANDEL_ZAHLEN;
const r1 = (w: number) => Math.round(w * 10) / 10;

export function gefallenWert(gameState: GameState): Record<"klein" | "gross", number> {
  return klubPaketAktivFuer(gameState) ? Z.gefallenWertPaket : Z.gefallenWert;
}

export function klubGewichte(gameState: GameState, teamId: string) {
  return Z.gewicht[managerCharakterFuer(gameState, teamId)];
}

/** `scoutKraftBekannte` rechnet die ganze Mappe; ein Gespräch fragt sie je Spieler. Je Spielstand einmal. */
const BEKANNTE = new WeakMap<GameState, Map<string, Map<string, number>>>();
function bekannte(gameState: GameState, teamId: string): Map<string, number> {
  let jeTeam = BEKANNTE.get(gameState);
  if (!jeTeam) BEKANNTE.set(gameState, (jeTeam = new Map()));
  let karte = jeTeam.get(teamId);
  if (!karte) jeTeam.set(teamId, (karte = scoutKraftBekannte(gameState, teamId)));
  return karte;
}

const EIGENE = new WeakMap<object, Set<string>>();
function hatImKader(gameState: GameState, teamId: string, playerId: string): boolean {
  let menge = EIGENE.get(gameState.rosters);
  if (!menge) EIGENE.set(gameState.rosters, (menge = new Set(gameState.rosters.map((r) => `${r.teamId}|${r.playerId}`))));
  return menge.has(`${teamId}|${playerId}`);
}

/** Wie gut kennt dieser Klub den Spieler, 0 bis 100. */
export function wissenProzent(gameState: GameState, teamId: string, playerId: string): number {
  if (hatImKader(gameState, teamId, playerId)) return 100;
  if (scoutKraftAktivFuer(gameState)) return Math.round(bekannte(gameState, teamId).get(playerId) ?? 0);
  return Math.max(0, ...(gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? []).filter((e) => e.playerId === playerId).map((e) => e.certainty ?? 0));
}

/** Was ein Bericht von `geber` dem `nehmer` bringt (in C); 0, wenn er nichts Neues sagt. */
export function berichtWert(gameState: GameState, geber: string, nehmer: string, playerId: string): number {
  const dazu = wissenProzent(gameState, geber, playerId) - wissenProzent(gameState, nehmer, playerId);
  if (dazu < Z.berichtAb) return 0;
  const interesse = [0.7, 1, 1.5, 2][interesseStufe(gameState, nehmer, playerId)]!;
  return r1(Math.max(0.3, marktwertFuerId(gameState, playerId) * 0.08 * (dazu / 100) * interesse));
}

export function berichtSchluessel(gameState: GameState, geber: string, nehmer: string, playerId: string): string {
  return `${geber}>${nehmer}:${playerId}:${gameState.season.id}`;
}

export function berichtSchonGegeben(gameState: GameState, geber: string, nehmer: string, playerId: string): boolean {
  return klubHandelVon(gameState).berichte.includes(berichtSchluessel(gameState, geber, nehmer, playerId));
}

/**
 * Was ein Bericht dem Nehmer nützt. KI-Klub (Chris, 02.01.): nur wirklich Gewolltes zählt, Wunschziel 3, interessiert 2, sonst nichts
 * (scouten kann er selbst); dazu 1 für eine Spitze seines nächsten Gegners. Ein Mensch schätzt selbst, dort bleibt der Wissenswert.
 */
export function berichtNutzen(gameState: GameState, geber: string, nehmer: string, playerId: string): number {
  const wert = berichtWert(gameState, geber, nehmer, playerId);
  if (!istKiTeam(gameState, nehmer)) return wert * klubGewichte(gameState, nehmer).bericht;
  if (wert <= 0) return 0;
  const stufe = interesseStufe(gameState, nehmer, playerId);
  return stufe >= 2 ? stufe : gegnerSpitze(gameState, nehmer, playerId) ? 1 : 0;
}

/** Spieler eines Klubs, die der andere im Visier hat (KI: Merkliste ab „interessiert“, Mensch: Wunschliste oder gut gescoutet). */
export function visierte(gameState: GameState, vonTeamId: string, beiTeamId: string): string[] {
  const merk = new Set((gameState.seasonState.transferWishlist ?? []).filter((z) => z.teamId === vonTeamId && (!z.ki || z.ki.stufe >= 2)).map((z) => z.playerId));
  return gameState.rosters.filter((r) => r.teamId === beiTeamId && merk.has(r.playerId)).map((r) => r.playerId);
}

/** Was der Klub `gegen` aufgibt, wenn er diese Saison bei mir nicht zugreifen darf. */
export function nichtAbwerbenPreis(gameState: GameState, ich: string, gegen: string): number {
  const n = Z.nichtAbwerben;
  const mw = (teamId: string) => gameState.rosters.filter((r) => r.teamId === teamId).map((r) => ({ id: r.playerId, wert: marktwertFuerId(gameState, r.playerId) }));
  const ihre = mw(gegen);
  const schnitt = ihre.length ? ihre.reduce((s, p) => s + p.wert, 0) / ihre.length : 0;
  const meine = mw(ich);
  const interesse = meine.reduce((s, p) => {
    const stufe = interesseStufe(gameState, gegen, p.id);
    const satz = stufe === 3 ? n.wunschziel : stufe === 2 ? n.interessiert : null;
    return satz ? s + satz.fest + p.wert * satz.anteil : s;
  }, 0);
  const staerke = meine.map((p) => Math.max(0, p.wert - schnitt)).sort((a, b) => b - a).slice(0, 5).reduce((s, w) => s + w, 0);
  return r1(n.grund + interesse + staerke * n.kaderAnteil);
}

export type PostenWert = { nutzen: number; kosten: number };

/** `spalte` aus Sicht von `ich`: `gebe` = ich lege es hin, `bekomme` = der Klub `gegen` legt es hin. Werte aus Sicht von `gegen`. */
export function postenWert(gameState: GameState, ich: string, gegen: string, posten: GespraechPosten, spalte: "gebe" | "bekomme"): PostenWert {
  const g = klubGewichte(gameState, gegen);
  const mw = (id: string) => marktwertFuerId(gameState, id);
  switch (posten.art) {
    case "geld":
      return spalte === "gebe" ? { nutzen: posten.betrag * g.geld, kosten: 0 } : { nutzen: 0, kosten: posten.betrag * g.geld };
    case "bericht":
      return spalte === "gebe"
        ? { nutzen: berichtNutzen(gameState, ich, gegen, posten.playerId), kosten: 0 }
        : { nutzen: 0, kosten: 0.2 + berichtWert(gameState, gegen, ich, posten.playerId) * 0.8 };
    case "nicht_abwerben":
      // Gilt für beide: sie gewinnen Schutz vor mir und geben ihre eigenen Ziele bei mir auf.
      return { nutzen: 0.5 + Math.min(4, visierte(gameState, ich, gegen).length) * 0.9, kosten: nichtAbwerbenPreis(gameState, ich, gegen) };
    case "vorkaufsrecht": {
      const stufe = interesseStufe(gameState, gegen, posten.playerId);
      return spalte === "gebe"
        ? { nutzen: mw(posten.playerId) * [0.02, 0.04, 0.07, 0.1][stufe]! * 0.5 ** vorkaufsrechteBeiAnderen(gameState, ich, gegen, posten.playerId), kosten: 0 }
        : { nutzen: 0, kosten: 0.5 + mw(posten.playerId) * 0.1 };
    }
    case "nicht_bieten": {
      const stufe = interesseStufe(gameState, gegen, posten.playerId);
      return spalte === "gebe" ? { nutzen: mw(posten.playerId) * [0, 0.03, 0.06, 0.1][stufe]!, kosten: 0 } : { nutzen: 0, kosten: 1 + mw(posten.playerId) * [0.02, 0.06, 0.18, 0.3][stufe]! };
    }
    case "gefallen":
      return spalte === "gebe" ? { nutzen: gefallenWert(gameState)[posten.groesse] * g.gefallen, kosten: 0 } : { nutzen: 0, kosten: gefallenWert(gameState)[posten.groesse] * g.gefallen };
    case "schuetzenhilfe":
      return spalte === "gebe" ? { nutzen: gefallenWert(gameState).gross * g.gefallen, kosten: 0 } : { nutzen: 0, kosten: gefallenWert(gameState).gross * g.gefallen };
    case "stundung":
      // Am Tisch nur mit Regel `klubPaket`; so viel wert wie ein großer Gefallen.
      return spalte === "bekomme" && klubPaketAktivFuer(gameState) ? { nutzen: 0, kosten: gefallenWert(gameState).gross * g.gefallen } : { nutzen: 0, kosten: 0 };
    case "leihe": {
      // Im Paket (ohne Bargebühr) zählt die Gebühr als Wert: was der Verleiher mindestens will bzw. der Ausleiher zahlen würde.
      if (!klubPaketAktivFuer(gameState)) return { nutzen: 0, kosten: 0 };
      const liste = listenGebuehr(gameState, posten.playerId, posten.dauer);
      return spalte === "gebe" ? { nutzen: liste * g.geld, kosten: 0 } : { nutzen: 0, kosten: liste * (befreundet(gameState, ich, gegen) ? 0.7 : 0.9) * g.geld };
    }
    // Kredit und Stundung rechnet `klub-kredit.ts` (Zins und Raten), nicht die Waage.
    case "kredit":
    // Das Freundschaftsspiel entscheidet nicht die Waage (`klub-spiel.ts`).
    case "freundschaftsspiel":
    case "einloesen":
      return { nutzen: 0, kosten: 0 };
  }
}

/** Jedes schon laufende Vorkaufsrecht auf denselben Spieler bei einem anderen Klub halbiert, was das nächste wert ist. */
function vorkaufsrechteBeiAnderen(gameState: GameState, geber: string, nehmer: string, playerId: string): number {
  return laufendeAbmachungen(gameState, geber).filter((a) => a.art === "vorkaufsrecht" && a.geberTeamId === geber && a.playerId === playerId && a.nehmerTeamId !== nehmer).length;
}

export const gespraechsGeldSchluessel = (gameState: GameState, teamId: string) => `${saisonNr(gameState)}:${teamId}`;

/** So viel Bargeld hat dieser Klub in dieser Saison schon über Gespräche bekommen. */
export function gespraechsGeldBisher(gameState: GameState, teamId: string): number {
  return klubHandelVon(gameState).gespraechsGeld?.[gespraechsGeldSchluessel(gameState, teamId)] ?? 0;
}

/**
 * GELDBREMSE: was Ware im Wert von `wert` C noch an Geld bringt, nach `bisher` C in dieser Saison. Jedes weitere C zählt 0,5^(bisher/X);
 * die Formel summiert das geschlossen, Aufteilen in viele kleine Geschäfte bringt deshalb nichts.
 */
export function gedaempftesGeld(wert: number, bisher: number): number {
  const x = Z.geldBremseWeite;
  return x * Math.log2(2 ** (bisher / x) + (Math.max(0, wert) * Math.LN2) / x) - bisher;
}

/** Stimmung des angerufenen Klubs: Beziehung plus halbes Gedächtnis seines Managers. */
export function stimmungGegen(gameState: GameState, gegen: string, ich: string): number {
  const gm = getTeamGeneralManager(gameState, gegen);
  return klubWert(gameState, gegen, ich) + (gm ? KLUB_GEDAECHTNIS_ZAHLEN.gedaechtnisAnteil * gedaechtnisSumme(gameState, gm.assignment.gmId, ich) : 0);
}

type AntwortArt = "einverstanden" | "fehlt" | "keine_chance" | "nichts" | "stimmung";

export const KLUB_SAETZE: Record<ManagerCharakter, Record<AntwortArt, string[]>> = {
  ruhig: {
    einverstanden: ["Ich habe nachgerechnet. Das passt.", "Gut. So können wir beide ruhig schlafen.", "Einverstanden. Halten wir es schriftlich fest."],
    fehlt: ["Fast. Die Rechnung geht noch nicht ganz auf.", "Ich sehe, wohin du willst. Ein Stück fehlt mir noch.", "Lass uns nichts überstürzen. Leg noch etwas dazu."],
    keine_chance: ["Nein. Das rechnet sich für uns nicht.", "So weit liegen wir auseinander, da warte ich lieber.", "Dafür gebe ich das nicht her."],
    nichts: ["Davon haben wir nichts.", "Ich wüsste nicht, was uns das bringt."],
    stimmung: ["Mit euch mache ich im Moment nichts ab.", "Dafür fehlt mir das Vertrauen."],
  },
  taktiker: {
    einverstanden: ["Ein sauberer Zug. Hand drauf.", "Das nützt uns beiden. Abgemacht.", "Genau so hatte ich es mir ausgemalt."],
    fehlt: ["Interessant. Aber du hältst noch etwas zurück.", "Noch ein Zug, dann stimmt die Stellung.", "Nah dran. Zeig mir, was du noch hast."],
    keine_chance: ["Netter Versuch.", "Du glaubst nicht ernsthaft, dass ich das nehme.", "Das wäre ein schlechter Tausch, und das weißt du."],
    nichts: ["Damit kann ich nichts anfangen.", "Das ist für uns keine Karte."],
    stimmung: ["Ich merke mir, wer mir wie gegenübersteht. Nein.", "Euch gebe ich mein Wort nicht."],
  },
  draufgaenger: {
    einverstanden: ["Gekauft! Schlag ein.", "Na also, geht doch. Hand drauf!", "Mach ich. Zurückschauen ist was für andere."],
    fehlt: ["Komm schon, da geht noch was!", "Fast hast du mich. Leg nach!", "Halbe Sachen mag ich nicht. Mehr!"],
    keine_chance: ["Ha! Träum weiter.", "Dafür stehe ich nicht mal auf.", "Viel zu wenig, Freund."],
    nichts: ["Was soll ich damit?", "Langweilig. Nächstes Angebot."],
    stimmung: ["Mit euch? Ganz sicher nicht.", "Vergiss es, ihr seid bei mir unten durch."],
  },
  hitzkopf: {
    einverstanden: ["Abgemacht, aber halt ja dein Wort!", "Gut! Endlich mal ein vernünftiges Angebot.", "Schlag ein, bevor ich es mir anders überlege."],
    fehlt: ["Du knauserst doch! Leg was drauf.", "Das reicht mir noch nicht, und zwar deutlich spürbar.", "Willst du mich ärgern? Noch ein Stück, dann reden wir."],
    keine_chance: ["Willst du mich beleidigen?", "Raus damit, das ist ja lachhaft!", "Nein. Und frag nicht noch mal so."],
    nichts: ["Das bringt mir überhaupt nichts!", "Behalt den Kram."],
    stimmung: ["Nach allem, was war? Niemals!", "Mit euch bin ich fertig."],
  },
};

/** Fester, aber wechselnder Satz: gleiche Woche und gleicher Klub sagen dasselbe. */
export function satzFuer(gameState: GameState, gegen: string, art: AntwortArt): string {
  const liste = KLUB_SAETZE[managerCharakterFuer(gameState, gegen)][art];
  let h = 2166136261;
  for (const zeichen of `${gespraechsWoche(gameState)}|${gegen}|${art}`) h = Math.imul(h ^ zeichen.charCodeAt(0), 16777619) >>> 0;
  return liste[h % liste.length]!;
}

export type Antwort = { stufe: "keine_chance" | "fehlt" | "einverstanden"; satz: string; fehlt: string | null };

/** Was ein Gefallen abdeckt: klein einen Bericht, groß eine Abmachung. Nie Geld. */
export function deckt(groesse: "klein" | "gross", posten: GespraechPosten, paket = false): boolean {
  if (paket) return groesse === "klein" ? posten.art === "bericht" || posten.art === "nicht_bieten" || posten.art === "leihe" : posten.art === "schuetzenhilfe" || posten.art === "stundung";
  return groesse === "klein" ? posten.art === "bericht" : posten.art === "nicht_abwerben" || posten.art === "vorkaufsrecht" || posten.art === "nicht_bieten";
}

/** Die Antwort eines KI-Klubs. Der Vorschlag ist vorher schon geprüft (`pruefeVorschlag`). */
export function kiAntwort(gameState: GameState, ich: string, gegen: string, gebe: GespraechPosten[], bekomme: GespraechPosten[]): Antwort {
  const gewichte = klubGewichte(gameState, gegen);
  const gefallen = klubHandelVon(gameState).gefallen;
  const frei = new Set<number>();
  for (const p of gebe) {
    if (p.art !== "einloesen") continue;
    const groesse = gefallen.find((x) => x.id === p.gefallenId)?.groesse;
    const i = bekomme.findIndex((b, index) => !frei.has(index) && groesse != null && deckt(groesse, b, klubPaketAktivFuer(gameState)));
    if (i >= 0) frei.add(i);
  }
  let nutzen = 0;
  let kosten = 0;
  for (const p of gebe) nutzen += postenWert(gameState, ich, gegen, p, "gebe").nutzen;
  bekomme.forEach((p, index) => {
    const wert = postenWert(gameState, ich, gegen, p, "bekomme");
    nutzen += wert.nutzen;
    if (!frei.has(index)) kosten += wert.kosten;
  });
  const stimmung = stimmungGegen(gameState, gegen, ich);
  const verlangtAbmachung = bekomme.some((p, i) => !frei.has(i) && (p.art === "nicht_abwerben" || p.art === "vorkaufsrecht" || p.art === "nicht_bieten" || p.art === "gefallen" || p.art === "schuetzenhilfe"));
  if (stimmung <= Z.keineChanceAb && verlangtAbmachung) return { stufe: "keine_chance", satz: satzFuer(gameState, gegen, "stimmung"), fehlt: "Bei dieser Stimmung geben sie euch ihr Wort nicht." };
  const verlangt = Math.max(0.9, Math.min(1.3, 1 - stimmung * 0.04)) * (hatWortGebrochen(gameState, ich) ? 1.3 : 1);
  const bedarf = verlangt * kosten;
  // Wer Geld will, dem zählt die Ware gedämpft (gerechnet in C Bargeld, so wie dieser Klub Geld gewichtet).
  if (bekomme.some((p) => p.art === "geld")) {
    const jeC = verlangt * gewichte.geld;
    const bisher = gespraechsGeldBisher(gameState, ich);
    const wirksam = gedaempftesGeld(nutzen / jeC, bisher) * jeC;
    if (nutzen + 1e-9 >= bedarf && wirksam + 1e-9 < bedarf && bisher >= Z.geldBremseWeite / 2) {
      const fehlt = gebe.some((p) => p.art === "bericht")
        ? "Du verkaufst dein Wissen gerade an die halbe Liga, das ist nicht mehr viel wert."
        : "Du hast diese Saison schon reichlich an Gesprächen verdient, viel zahlt dir dafür keiner mehr.";
      const stufe = wirksam >= bedarf * 0.6 ? "fehlt" : "keine_chance";
      return { stufe, satz: `${satzFuer(gameState, gegen, stufe)} ${fehlt}`, fehlt };
    }
    nutzen = wirksam;
  }
  if (nutzen + 1e-9 >= bedarf && (nutzen > 0 || frei.size > 0)) return { stufe: "einverstanden", satz: satzFuer(gameState, gegen, "einverstanden"), fehlt: null };
  const luecke = Math.max(0.1, bedarf - nutzen);
  const geldErlaubt = !bekomme.some((p) => p.art === "geld") && !bekomme.some((p) => p.art === "gefallen");
  const fehlt =
    gewichte.gefallen > 1 && luecke <= gefallenWert(gameState).gross * gewichte.gefallen
      ? `Ein ${luecke <= gefallenWert(gameState).klein * gewichte.gefallen ? "kleiner" : "großer"} Gefallen würde reichen.`
      : geldErlaubt
        ? `Leg etwa ${geldText(Math.ceil((luecke / gewichte.geld) * 2) / 2)} dazu.`
        : "Nimm etwas von deiner Seite der Wünsche weg.";
  if (nutzen >= bedarf * 0.6) return { stufe: "fehlt", satz: satzFuer(gameState, gegen, "fehlt"), fehlt };
  return { stufe: "keine_chance", satz: satzFuer(gameState, gegen, nutzen <= 0 ? "nichts" : "keine_chance"), fehlt };
}

/** Was `gegen` an Geld überhaupt herausgeben kann: nur, was über seinem Puffer liegt. */
export function kiFreiesGeld(gameState: GameState, teamId: string): number {
  return Math.floor(getLendableCash(gameState, teamId) * 2) / 2;
}
