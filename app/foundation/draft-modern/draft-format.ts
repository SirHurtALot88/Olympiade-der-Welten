/**
 * Format- und Sitz-Helfer der Draft-Seite (18.11.). Reine Anzeige: nichts hier rechnet Picks, Preise oder Budgets
 * (gezeigt = gebucht, alles kommt aus `/api/draft`).
 */
import { budgetJeSpieler } from "@/lib/market/budget-je-spieler";
import { FRANKY_OWNER_ID, RAMONA_OWNER_ID, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";

export function de(wert: number, nachkomma = 1): string {
  // Dieselbe Rundung wie die Geld-Tafel (`transfermarkt-geld-freigabe.ts`: Math.round): `toFixed` rundet x,x5 wegen
  // Gleitkomma einmal auf, einmal ab, und dieselbe Abloese stand dann mit zwei Werten da (Sichtung 20.12.).
  const f = 10 ** nachkomma;
  return (Math.round(wert * f) / f).toFixed(nachkomma).replace(".", ",");
}

export function betragC(wert: number | null | undefined, nachkomma = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  return `${wert < 0 ? "−" : ""}${de(Math.abs(wert), nachkomma)} C`;
}

/** Sitzfarbe wie im Mockup: Chris/eigener Benutzer = Heim-Orange, Franky = Gast-Blau, Ramona = Violett. */
export type SitzKlasse = "ich" | "fr" | "ra";

export function sitzKlasse(ownerId: string | null | undefined): SitzKlasse {
  if (ownerId === FRANKY_OWNER_ID) return "fr";
  if (ownerId === RAMONA_OWNER_ID) return "ra";
  return "ich";
}

export function sitzName(ownerId: string | null | undefined): string {
  return resolveOwnerDisplayLabel(ownerId) ?? "Mensch";
}

/** Kurzzeichen im Warte-Kreis („F“ für Franky). */
export function sitzBuchstabe(ownerId: string | null | undefined): string {
  return sitzName(ownerId).slice(0, 1).toUpperCase();
}

/**
 * Der Server hat nicht regulär geantwortet: Netz weg oder der Dienst startet gerade neu (Ausrollen; der Proxy antwortet dann 502
 * ohne JSON). Am 24.12. fiel Chris' „Draft spielen“ in so einen Neustart und zeigte nur `draft_aktion_fehlgeschlagen`.
 */
export const SERVER_WEG = "server_nicht_erreichbar";

/** Der Grund einer gescheiterten `/api/draft`-Antwort: der Code des Servers, sonst was der HTTP-Status hergibt. */
export function draftAntwortFehler(status: number, code: string | null | undefined): string {
  if (code) return code;
  return status === 502 || status === 503 || status === 504 ? SERVER_WEG : `server_fehler_${status}`;
}

/** Pausen zwischen den Versuchen, zusammen gut eine Minute: so lange braucht ein Neustart höchstens. */
export const SERVER_WEG_PAUSEN_MS: readonly number[] = [2000, 3000, 5000, 5000, 5000, 10000, 10000, 10000, 15000, 15000];

/**
 * Sendet erneut, solange der Server nicht erreichbar ist. NUR für Aktionen, die beim zweiten Mal nichts Neues anrichten
 * (Startwahl, Merkliste, Auto-Pick, Hintergrundlauf): der erste Versuch kann gebucht sein, bevor die Antwort verloren ging.
 */
export async function wiederholeWennServerWeg<T extends { success?: boolean; error?: string | null }>(
  senden: () => Promise<T>,
  optionen: { pausen?: readonly number[]; warte?: (ms: number) => Promise<void>; beimWarten?: () => void } = {},
): Promise<T> {
  const warte = optionen.warte ?? ((ms: number) => new Promise<void>((fertig) => setTimeout(fertig, ms)));
  let antwort = await senden();
  for (const pause of optionen.pausen ?? SERVER_WEG_PAUSEN_MS) {
    if (antwort.success || antwort.error !== SERVER_WEG) break;
    optionen.beimWarten?.();
    await warte(pause);
    antwort = await senden();
  }
  return antwort;
}

export const FEHLER_TEXTE: Record<string, string> = {
  [SERVER_WEG]: "Der Server war kurz nicht erreichbar (meist ein Neustart nach einem Update). Bitte in einer Minute noch einmal.",
  nicht_am_zug: "Du bist gerade nicht am Zug.",
  auto_pick_ist_an: "Auto-Pick ist an — dein GM pickt für dich.",
  team_ist_ki: "Dieses Team wird von der KI geführt.",
  team_nicht_im_draft: "Dieses Team ist nicht im Draft.",
  kader_voll: "Dein Kader ist voll (Höchstzahl erreicht).",
  kader_unter_minimum: "Du brauchst mindestens den Mindestkader.",
  spieler_vergeben: "Der Spieler ist schon weg.",
  spieler_unbekannt: "Den Spieler gibt es nicht mehr.",
  reserve_fuer_pflichtplaetze: "Das lässt zu wenig Geld für die Pflichtplätze.",
  spieler_abgesagt: "Die Verhandlung ist geplatzt. Erst bei deinem nächsten Pick wieder ansprechbar.",
  draft_nur_mit_verhandlung: "Im Draft wird jetzt verhandelt. Bitte lade die Seite neu.",
  nachzug_erst_nach_dem_draft: "Der Nachzug beginnt, sobald die KI fertig gepickt hat.",
  draft_laeuft_nicht: "Der Draft läuft gerade nicht.",
  team_nicht_aktiv: "Dein Team pickt nicht mehr.",
  draft_stand_veraltet: "Der Stand hat sich geändert — ich lade neu.",
  liga_draft_fehlt: "Für diese Saison gibt es keinen Draft.",
  liga_draft_modus_aus: "Der Liga-Draft ist auf diesem Server nicht eingeschaltet.",
  erwarteteNr_fehlt: "Der Stand ist noch nicht geladen — ich lade neu.",
  auslassen_unter_mindestkader: "Auslassen geht nicht mehr: die restlichen Runden reichen sonst nicht bis zum Mindestkader.",
  draft_schon_fertig: "Der Draft dieser Saison ist schon abgeschlossen.",
  nur_saison_1: "Der Draft gibt es nur im Aufbau von Saison 1.",
  saison_laeuft_schon: "Die Saison läuft schon — ein Draft ist jetzt nicht mehr möglich.",
  nur_im_saisonaufbau: "Der Draft ist nur im Saisonaufbau möglich.",
  liga_draft_laeuft: "Der Liga-Draft läuft — die KI pickt dort weiter.",
  nur_host: "Das darf nur der Gastgeber.",
  budget_vereinbarung_fehlt: "Erst das Budget mit dem Vorstand unterschreiben (Office → Budget) — danach startet der Draft.",
  sponsor_wahl_fehlt: "Erst den Sponsor wählen (Office → Sponsoren) — danach startet der Draft.",
};

/** Stand-Konflikte lädt die Seite still neu und zeigt die Sicht erneut — keine Fehlermeldung an den Spieler. */
// `draft_laeuft_nicht`: im Raum kann der zweite Mensch den Draft zu Ende getaktet haben. Ohne Neuladen blieb diese Seite auf „läuft“ und
// fragte im Takt (bei 3x alle paar Millisekunden) vergeblich weiter.
export const STILL_NEU_LADEN = new Set(["draft_stand_veraltet", "erwarteteNr_fehlt", "draft_laeuft_nicht"]);

export function istStandKonflikt(code: string | null | undefined): boolean {
  return Boolean(code && STILL_NEU_LADEN.has(code));
}

/**
 * Wann muss die Shell den Spielstand nachladen, damit ihr Kopf (Kasse, Status) zum Draft passt? Wenn sich der EIGENE Kader oder
 * die eigene Kasse aendert oder der Draft endet — nicht bei jedem fremden Pick (Abnahme 19.11., Fehler F4).
 */
export function draftKopfSchluessel(ansicht: { status: string; wartetAufStart?: boolean; mein: { kader: number; kasse: number } | null }): string {
  // Nach der Startwahl läuft der Scout-Lauf vor dem Draft: der Spielstand muss neu geholt werden, sonst zeigt das Profil den Stand davor.
  const start = ansicht.wartetAufStart ? "|start" : "";
  return `${ansicht.status === "fertig" ? "fertig" : "offen"}|${ansicht.mein?.kader ?? "-"}|${ansicht.mein?.kasse ?? "-"}${start}`;
}

/**
 * Hinkt der Spielstand im Browser dem Brett hinterher (eigener Kader oder eigene Kasse)? Dann zeigt die Kopfzeile alte Zahlen
 * für Kaderwert, Gehälter und Cash und die Seite muss ihn noch einmal laden (23.12.: blieb bis zum Neuladen stehen).
 */
export function draftKopfHinkt(
  mein: { teamId: string; kader: number; kasse: number } | null | undefined,
  stand: { rosters: ReadonlyArray<{ teamId: string }>; teams: ReadonlyArray<{ teamId: string; cash?: number | null }> },
): boolean {
  if (!mein) return false;
  const kader = stand.rosters.reduce((summe, eintrag) => summe + (eintrag.teamId === mein.teamId ? 1 : 0), 0);
  const kasse = stand.teams.find((team) => team.teamId === mein.teamId)?.cash;
  return kader !== mein.kader || (typeof kasse === "number" && Math.abs(kasse - mein.kasse) > 0.02);
}

/** Wie oft eine standunabhaengige Aktion nach einem Stand-Konflikt erneut gesendet wird. */
export const STANDFEST_VERSUCHE = 4;

/**
 * Sendet eine Aktion, die nicht an einen bestimmten Spieler gebunden ist (Ueberspringen, Auto-Pick, Fertig), nach einem
 * Stand-Konflikt erneut — `senden` liest den frischen Stand selbst (die Seite laedt nach einem Konflikt still neu).
 * Abnahme 19.11., Fehler F2 (docs/design/abnahme-saison-19-11.md): vorher scheiterte „Ueberspringen“ still, sobald die KI
 * zwischen Anzeige und Klick weiterpickte.
 */
export async function wiederholeBeiStandKonflikt<T extends { success?: boolean; error?: string | null }>(
  senden: () => Promise<T>,
  versuche = STANDFEST_VERSUCHE,
): Promise<T> {
  let antwort = await senden();
  for (let versuch = 1; versuch < versuche && !antwort.success && istStandKonflikt(antwort.error); versuch += 1) {
    antwort = await senden();
  }
  return antwort;
}

/** Warum ein Knopf gesperrt ist — Tooltip. Die Sperre selbst kommt NUR aus `darfAuslassen`/`darfFertig` der Sicht. */
export function auslassenSperrGrund(mein: { darfAuslassen: boolean; autoPick: boolean; amZug: boolean; status: string }): string | null {
  if (mein.darfAuslassen) return null;
  if (mein.autoPick) return "Auto-Pick ist an — dein GM pickt für dich.";
  if (mein.status === "nachzug") return "Im Nachzug gibt es keine Reihenfolge, die man auslassen könnte.";
  if (!mein.amZug) return "Du kannst nur am eigenen Zug auslassen.";
  return "Die restlichen Runden würden nicht mehr bis zum Mindestkader reichen.";
}

export function fertigSperrGrund(mein: { darfFertig: boolean; kader: number }, minKader: number): string | null {
  if (mein.darfFertig) return null;
  return `Fertig melden geht ab ${minKader} Spielern (du hast ${mein.kader}) — oder wenn nichts mehr leistbar ist.`;
}

/** Fertig-Grund eines Teams für die Anzeige. */
export const FERTIG_GRUND_TEXT: Record<string, string> = {
  abgebrochen: "Draft abgebrochen",
  mensch_fertig: "fertig gemeldet",
  max_picks: "Kader voll",
  draft_ende: "Draft zu Ende",
  nichts_leistbar: "nichts mehr leistbar",
  kader_voll: "Kader voll",
};

export function fertigGrundText(grund: string | null | undefined): string | null {
  if (!grund) return null;
  return FERTIG_GRUND_TEXT[grund] ?? grund;
}

/** Kurze Erklärung zum Sonderregel-Pick (Start-Fenster, Ticker, Pick-Liste): wer Nula ist und warum die Spielerin schon vergeben ist. */
export const MASKOTTCHEN_ERKLAERUNG = "Nula ist das Maskottchen von Project Suicide: Der Klub kauft die Spielerin immer selbst, noch vor dem ersten Pick.";

/** Herkunftszeile eines Picks (Pick-Tafel/Ticker). */
export function pickHerkunft(e: { quelle: string; grund?: string | null }): string {
  if (e.quelle === "sonderregel") return "Maskottchen · Sonderregel";
  // Der Grund `notkauf_mindestkader` bleibt im Kern, die Seite zeigt ihn neutral als normalen Pick (Chris: keine Notkaeufe).
  if (e.grund === "wunschliste") return "Wunschliste";
  return e.quelle === "mensch" || e.quelle === "nachzug" ? "Mensch" : e.quelle === "auto" ? "Auto-Pick" : "KI";
}

/** Höchste Runde mit einem Pick: so viele Runden hatte ein fertiger Draft. */
export function gespielteRunden(verlauf: ReadonlyArray<{ art: string; runde: number }>): number {
  return verlauf.reduce((hoechste, e) => (e.art === "pick" ? Math.max(hoechste, e.runde) : hoechste), 0);
}

/** Alle Picks in Reihenfolge der Anzeige: der Sonderregel-Pick (Nula, #1) zuerst, dann der gespeicherte Verlauf. */
export function picksMitSonder<T extends { art: string }>(a: { sonderPick: T | null; verlauf: T[] }): T[] {
  const picks = a.verlauf.filter((e) => e.art === "pick");
  return a.sonderPick ? [a.sonderPick, ...picks] : picks;
}

/**
 * Pick als „R1-P17“ (Runde 1, Pick 17 in der Runde) statt einer laufenden Gesamtnummer (Chris 07.12.: „Pick 117“ sagt nichts).
 * Rechnet aus Runde und Platz der Sicht, nie aus Nummer ÷ Teams. Mit Nula-Sonderpick (`versatz` 1) hat Runde 1 einen Pick mehr:
 * Nula ist R1-P1, alle regulären Plätze der Runde 1 rücken um eins nach hinten. Nachzug-Picks (ohne Reihenfolge) heißen „Nachzug“.
 */
export function rundePick(e: { runde: number; platz: number | null; quelle?: string | null }, versatz: 0 | 1 = 0): string {
  if (e.quelle === "nachzug") return "Nachzug";
  if (e.quelle === "sonderregel") return "R1-P1";
  if (e.platz == null) return `R${e.runde}`;
  return `R${e.runde}-P${e.platz + (e.runde === 1 ? versatz : 0)}`;
}

/** Der Pick, der gerade ansteht (erster Eintrag der Zugfolge), als „R1-P17“; ohne Zugfolge „–“. */
export function naechsterPickText(a: { naechste?: ReadonlyArray<{ runde: number; platz: number }>; anzeigeVersatz: 0 | 1 }): string {
  const z = a.naechste?.[0];
  return z ? rundePick(z, a.anzeigeVersatz) : "–";
}

/**
 * Der eigene erste Pick in Worten, vor der Startwahl. „Der Draft steht bei R1-P2“ las sich wie der eigene Zug; der Mensch zieht oft
 * erst am Ende der Runde (schwächstes Team zuerst, bei leeren Kadern entscheidet die Kasse). `null`, wenn kein Zug bekannt ist.
 */
export function ersterEigenerPickText(a: {
  anzeigeVersatz: 0 | 1;
  mein?: { naechsterZug?: { runde: number; platz: number } | null; picksBisZug?: number | null } | null;
}): string | null {
  const zug = a.mein?.naechsterZug;
  const vorher = a.mein?.picksBisZug;
  if (!zug || vorher == null) return null;
  const stelle = zug.platz + (zug.runde === 1 ? a.anzeigeVersatz : 0);
  if (vorher === 0) return `Du ziehst als Erstes (Runde ${zug.runde}, Pick ${stelle})`;
  return `Dein erster Pick ist Pick ${stelle} in Runde ${zug.runde}`;
}

/** Saison 1: der Draft wartet, bis alle Menschen, die selbst verhandeln, ihr Budget mit dem Vorstand unterschrieben haben. */
export function budgetWartetText(wartetAufTeamIds: string[]): string {
  if (wartetAufTeamIds.length === 0) return FEHLER_TEXTE.budget_vereinbarung_fehlt;
  return `Der Draft startet, sobald alle ihr Budget mit dem Vorstand unterschrieben haben. Es fehlt noch: ${wartetAufTeamIds.join(", ")}.`;
}

export function fehlerText(code: string | null | undefined): string {
  if (!code) return "Das hat nicht geklappt.";
  return FEHLER_TEXTE[code] ?? `Das hat nicht geklappt (${code}).`;
}

export const GRUND_TEXT: Record<string, string> = {
  star: "Star",
  bedarf: "Bedarf",
  preis_leistung: "Preis-Leistung",
  kadertiefe: "Kadertiefe",
};

export const GRUND_TAG: Record<string, string> = { star: "go", bedarf: "g", preis_leistung: "a", kadertiefe: "" };

/**
 * Warum ein Pick scheitern wuerde: an der Ablöse (Kasse samt Reserve bzw. Freigabe) oder am Gehaltsbudget des Vorstands, sonst `null`.
 * Dieselben Grenzen wie der Kaufweg (`pruefeKaufGegenRahmen`, `mindestkaderAusnahmeGilt`): ein Draft-Vertrag laeuft 1 Saison, es zaehlt nur das Jahresgehalt.
 */
export function draftSperre(
  mein: { maxAbloese: number; freigabeGehalt: number | null; gehaltAusnahmeBisMw: number | null; kasse: number },
  preis: number,
  gehalt: number,
  /** Stempel `draftVerhandlung`: das Gehalt steht erst nach der Verhandlung fest, vorab sperrt nur die Ablöse (der Vorstand prüft am Tisch). */
  ohneGehalt = false,
): "abloese" | "gehalt" | null {
  if (preis > mein.maxAbloese + 1e-9) return "abloese";
  if (ohneGehalt || mein.freigabeGehalt == null || gehalt <= mein.freigabeGehalt + 0.005) return null;
  const ausnahme = mein.gehaltAusnahmeBisMw != null && preis <= mein.gehaltAusnahmeBisMw && mein.kasse - preis - gehalt >= 0;
  return ausnahme ? null : "gehalt";
}

/**
 * Geld-Kachel der Draft-Kopfzeile (22.12.): dieselbe Zahl und derselbe Name wie „Transfer“ oben im Cash-Feld. Bis zum
 * Pflichtkader stoppt der Vorstand keinen Pick, dann steht klein, was dieser Pick hoechstens kosten darf (`maxAbloese`).
 */
export function draftGeldKachel(mein: {
  kasse: number;
  kader: number;
  transferFrei: number | null;
  maxAbloese: number;
  pflichtKader: number;
  kaderOpt?: number | null;
}): { label: string; gross: string; klein: string; titel: string } {
  // BUDGET JE SPIELER (Chris 23.12.): steht klein direkt an der Zahl, die durch die fehlenden Spieler geteilt wird.
  const je = budgetJeSpieler({ frei: mein.transferFrei ?? mein.kasse, kader: mein.kader, wunsch: mein.kaderOpt });
  // Die Kachel ist schmal (bei 1920 etwa 28 Zeichen). „max. 364,9“ neben „360,0 frei“ las sich wie ein Widerspruch (Prüfrun 30.12.):
  // die Grenze gilt fuer DIESEN Pick und heisst deshalb so.
  const jeKurz = !je ? "" : je.art === "erreicht" ? "Wunschgröße erreicht" : `je Spieler ${de(je.jeSpieler)}`;
  const jeTitel = !je ? "" : je.art === "erreicht" ? ` Deine Wunschgröße von ${je.wunsch} Spielern ist erreicht.` : ` Je Spieler: ${betragC(je.frei)} geteilt durch die ${je.fehlen}, die bis zur Wunschgröße ${je.wunsch} deines GM fehlen.`;
  if (mein.transferFrei == null) {
    return { label: "Kasse", gross: de(mein.kasse), klein: jeKurz ? `${jeKurz}${je?.art === "offen" ? " C" : ""}` : "C · kein Deckel", titel: `Der Vorstand setzt keinen Deckel: der Draft prüft nur die Kasse und die Reserve für die Pflichtplätze.${jeTitel}` };
  }
  if (mein.kader < mein.pflichtKader) {
    return {
      label: "Transfer frei",
      gross: de(mein.transferFrei),
      klein: je?.art === "offen" ? `Pick bis ${de(mein.maxAbloese)} · je Sp. ${de(je.jeSpieler)}` : jeKurz ? `Pick bis ${de(mein.maxAbloese)} · ${jeKurz}` : `Pick bis ${betragC(mein.maxAbloese)}`,
      titel: `Dein Topf für Ablösen aus der Vereinbarung mit dem Vorstand. Solange du keine ${mein.pflichtKader} Spieler hast, stoppt er aber keinen Pick: dieser darf bis ${betragC(mein.maxAbloese)} kosten (Kasse ${betragC(mein.kasse)} minus Reserve für die übrigen Pflichtplätze). Was du darüber hinaus ausgibst, zählt trotzdem gegen den Topf. Sobald du ${mein.pflichtKader} Spieler hast, ist beim Topf Schluss.${jeTitel}`,
    };
  }
  return {
    label: "Transfer frei",
    gross: de(mein.transferFrei),
    klein: jeKurz ? `${jeKurz}${je?.art === "offen" ? " C" : ""}` : "C für Ablöse",
    titel: `So viel Ablöse darfst du laut Vorstand noch ausgeben. Der Rest deiner Kasse bleibt als Rücklage und Puffer liegen.${jeTitel}`,
  };
}

/** Sortier- und Rangwert einer Gehaltssumme: bei einer Spanne (fremdes Team) ihre Mitte, also nur aus den gezeigten Rändern. */
export function gehaltMitte(team: { gehaltSumme: number; gehaltSpanne?: { von: number; bis: number } | null }): number {
  return team.gehaltSpanne ? (team.gehaltSpanne.von + team.gehaltSpanne.bis) / 2 : team.gehaltSumme;
}

/** Hover bei „Pflichtplätze“ (Chris, 02.01.): keine eigene Zeile mehr. */
export const VEREINSLOS_HINWEIS = "Du musst nicht jeden Platz füllen: nach dem Draft gibt es Vereinslose ohne Ablöse, gegen ein Handgeld.";
