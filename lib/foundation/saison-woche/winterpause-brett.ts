/**
 * DIE WINTERPAUSE ALS BRETT (27.12., Gesamtkonzept Etappe 1, Paket P5). Rein, läuft im Browser und auf dem Server.
 *
 * Drei Wochen, bis zu vier Bahnen je Team: Anfragen für eigene Spieler („verkauf“), eigene Gebote samt Merkliste („kauf“) und
 * auslaufende Verträge („vertrag“). Der Stand jeder Bahn kommt aus dem Spielstand (Angebote, Vorverträge, Kader), nie aus einer
 * zweiten Buchführung. Gemerkt wird nur, welche Bahnen es gibt und was in früheren Wochen darin stand
 * (`seasonState.winterpause`), damit eine erledigte Bahn nicht verschwindet.
 */
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { pruefeInSaisonVerlaengerung } from "@/lib/contracts/verlaengerung-in-saison";
import type { AngebotVorgangRecord, GameState, Player, RosterEntry, WinterpauseBahnArt, WinterpauseZeile } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { angebotBestaetigungFehlt, gespraechOffen, menschEntscheidet, offeneBestaetigungenFuer } from "@/lib/market/abschluss-bestaetigung";
import { angeboteDerSaison, angebotGrundText, angebotLebt } from "@/lib/market/angebot-lesen";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { nurNochAbloesefrei, vorvertragOffeneAngebote, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { istGelistet } from "@/lib/market/transferliste";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { leseMerkliste } from "@/lib/merkliste/merkliste-service";
import { pronomen } from "@/lib/text/pronomen";

export type WinterWoche = 1 | 2 | 3;
export type WinterArt = WinterpauseBahnArt;

export const WINTER_BAHNEN = 4;

export type WinterStand =
  /** Verkauf: offene Angebote warten auf meine Antwort (höchstes zuerst). */
  | { typ: "anfrage"; angebote: AngebotVorgangRecord[] }
  /** Kauf: der Verein will mehr. */
  | { typ: "gegenforderung"; angebot: AngebotVorgangRecord }
  /** Kauf: Merkliste, noch nicht geboten. */
  | { typ: "gebot" }
  /** Ich habe geantwortet, die andere Seite antwortet am Ende der Woche. */
  | { typ: "wartet"; text: string }
  | { typ: "bestaetigen"; angebot: AngebotVorgangRecord }
  | { typ: "gespraech"; angebot: AngebotVorgangRecord }
  | { typ: "vertrag"; gehalt: number; rivalen: string[] }
  /** Von mir zurückgestellt („Abwarten“, „Lieber nicht“); lässt sich zurückholen. */
  | { typ: "ruht"; text: string }
  | { typ: "erledigt"; ton: "gut" | "aus"; titel: string; text: string };

export type WinterBahn = {
  playerId: string;
  art: WinterArt;
  /** Zeile unter dem Namen. */
  kopf: "Verkauf" | "Kauf" | "Vertrag endet";
  stand: WinterStand;
  /** Vereine der Karte (Käufer, Verkäufer, Werber oder mein eigener). */
  klubIds: string[];
  /** Überschrift der Karte in der laufenden Woche. */
  satz: string;
  /** Text je Woche, wenn sie nicht die laufende ist. */
  wochen: Record<WinterWoche, string>;
};

export type WinterBrett = {
  bahnen: WinterBahn[];
  /** Laufende Anfragen für eigene Spieler, auch die ohne Bahn. */
  anfragen: number;
  /** Kleine Anfragen, die die Assistentin am Wochenende absagt (bis dahin zurückholbar). */
  abgesagt: Array<{ angebotId: string; playerId: string; klubId: string; betrag: number }>;
  /** Auslaufende Verträge (nur eigenes Wissen; angekündigte Karriereenden fehlen). */
  vertragsEnden: string[];
};

const c = (wert: number) => formatTransfermarktCurrency(wert);

export const klubName = (gameState: GameState, teamId: string): string =>
  gameState.teams.find((t) => t.teamId === teamId)?.name ?? vereinsName(gameState, teamId) ?? teamId;

const kaderEintrag = (gameState: GameState, teamId: string, playerId: string): RosterEntry | null =>
  gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId) ?? null;

const marktwertVon = (gameState: GameState, playerId: string): number => {
  const spieler = gameState.players.find((p) => p.id === playerId);
  return spieler ? marktwertFuer(gameState, spieler) : 0;
};

const saisonAngebote = (gameState: GameState, seite: "verkaeuferTeamId" | "kaeuferTeamId", teamId: string, playerId?: string) =>
  angeboteDerSaison(gameState).filter((a) => a[seite] === teamId && (playerId == null || a.playerId === playerId));

/** Unter diesem Anteil des Marktwerts ist eine Anfrage klein. */
export const WINTER_KLEIN_ANTEIL = 0.85;

const geholt = (gameState: GameState, teamId: string): readonly string[] => {
  const merker = gameState.seasonState.winterpause;
  return merker && merker.seasonId === gameState.season.id ? (merker.geholt?.[teamId] ?? []) : [];
};

/** Eine erste Anfrage weit unter Marktwert für einen Spieler, den ich nicht selbst ausgeschrieben habe: die sagt die Assistentin ab. */
export function istKleineAnfrage(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  if (angebot.status !== "offen" || angebot.anbieterart !== "ki" || (angebot.runde ?? 1) > 1) return false;
  const teamId = angebot.verkaeuferTeamId;
  if (geholt(gameState, teamId).includes(angebot.id)) return false;
  const eintrag = kaderEintrag(gameState, teamId, angebot.playerId);
  if (!eintrag || istGelistet(gameState, teamId, eintrag.id)) return false;
  const mw = marktwertVon(gameState, angebot.playerId);
  // Wer der Assistentin eine eigene Grenze gesetzt hat, für den gilt die.
  const eigene = gameState.seasonState.assistent?.[teamId]?.vorgaben.anfragenAbProzent ?? 0;
  return mw > 0 && angebot.betrag < mw * (eigene > 0 ? eigene / 100 : WINTER_KLEIN_ANTEIL);
}

const kleine = (gameState: GameState, teamId: string): AngebotVorgangRecord[] =>
  saisonAngebote(gameState, "verkaeuferTeamId", teamId).filter((a) => istKleineAnfrage(gameState, a));

/** „Zurückholen“: die Anfrage zählt wieder wie jede andere. */
export function holeWinterAnfrage(gameState: GameState, teamId: string, angebotId: string): GameState {
  const merker = gameState.seasonState.winterpause;
  const basis = merker && merker.seasonId === gameState.season.id ? merker : { seasonId: gameState.season.id, teams: {} };
  const liste = basis.geholt?.[teamId] ?? [];
  if (liste.includes(angebotId)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, winterpause: { ...basis, geholt: { ...basis.geholt, [teamId]: [...liste, angebotId] } } } };
}

/** Beim Wochenende: die Assistentin sagt ab, was klein ist und niemand zurückgeholt hat. */
export function sageKleineAnfragenAb(gameState: GameState): GameState {
  const ab = new Set(gameState.teams.filter((t) => menschEntscheidet(gameState, t.teamId)).flatMap((t) => kleine(gameState, t.teamId).map((a) => a.id)));
  if (ab.size === 0) return gameState;
  const angebote = (gameState.seasonState.angebote ?? []).map((a) =>
    ab.has(a.id) ? { ...a, status: "abgelehnt" as const, grund: "klein_abgesagt", reserviert: 0, aktualisiertAm: gameState.matchdayState.matchdayId } : a,
  );
  return { ...gameState, seasonState: { ...gameState.seasonState, angebote } };
}

/** Auslaufende eigene Verträge, über die in dieser Pause etwas zu sagen ist: die mit Werbern zuerst, dann nach Marktwert. */
function auslaufende(gameState: GameState, teamId: string): RosterEntry[] {
  return gameState.rosters
    .filter((r) => r.teamId === teamId && r.contractLength === 1 && !istLetzteSaison(gameState, r.playerId, teamId))
    .map((r) => ({ r, rivalen: vorvertragOffeneAngebote(gameState, r.playerId).length, mw: marktwertVon(gameState, r.playerId) }))
    .sort((a, b) => Number(b.rivalen > 0) - Number(a.rivalen > 0) || b.mw - a.mw)
    .map((x) => x.r);
}

/** Verlängern kann der Mensch hier nur, was auch der Vertragsdienst zulässt (mindestens zwei Saisons, kein Draft-Vertrag in Saison 1). */
function verlaengerbar(gameState: GameState, eintrag: RosterEntry): boolean {
  const gruende = pruefeInSaisonVerlaengerung(gameState, eintrag, 2);
  if (vorvertragOffeneAngebote(gameState, eintrag.playerId).length > 0) return gruende.filter((g) => g !== "in_season_renewal_draft_s1").length === 0;
  return gruende.length === 0;
}

function merklisteKandidaten(gameState: GameState, teamId: string): string[] {
  const ownerId = getTeamControlSettings(gameState, teamId)?.ownerId ?? null;
  const geboten = new Set(saisonAngebote(gameState, "kaeuferTeamId", teamId).map((a) => a.playerId));
  return leseMerkliste(gameState, ownerId)
    .filter((e) => e.art === "spieler" && !geboten.has(e.id))
    .map((e) => e.id)
    .filter((playerId) => {
      const roster = gameState.rosters.find((r) => r.playerId === playerId);
      return !!roster && roster.teamId !== teamId && (roster.contractLength ?? 0) > 0 && !nurNochAbloesefrei(gameState, roster);
    });
}

/** In diesem Spieltag (also dieser Pause) gekauft und in meinem Kader. */
function frischGeholt(gameState: GameState, teamId: string, playerId: string): boolean {
  return (
    Boolean(kaderEintrag(gameState, teamId, playerId)) &&
    saisonAngebote(gameState, "kaeuferTeamId", teamId, playerId).some((a) => a.status === "ausgefuehrt" && a.aktualisiertAm === gameState.matchdayState.matchdayId)
  );
}

/** Die Bahnen, die es gerade geben sollte (ohne die gemerkten). */
function lebendeZeilen(gameState: GameState, teamId: string, woche: WinterWoche): Array<Pick<WinterpauseZeile, "playerId" | "art">> {
  // In dieser Pause gebucht (auch über „Zu haben“, ohne Umweg über eine Bahn): bleibt als „Geholt“ stehen.
  const geholtJetzt = saisonAngebote(gameState, "kaeuferTeamId", teamId)
    .filter((a) => frischGeholt(gameState, teamId, a.playerId))
    .map((a) => a.playerId);
  const lebende = (liste: AngebotVorgangRecord[]) => {
    const beste = new Map<string, number>();
    for (const a of liste) if (angebotLebt(a)) beste.set(a.playerId, Math.max(beste.get(a.playerId) ?? 0, a.betrag));
    return [...beste.entries()].sort((a, b) => b[1] - a[1]).map(([playerId]) => playerId);
  };
  const verkauf = lebende(saisonAngebote(gameState, "verkaeuferTeamId", teamId).filter((a) => !istKleineAnfrage(gameState, a)));
  const kauf = [
    ...geholtJetzt,
    ...lebende(saisonAngebote(gameState, "kaeuferTeamId", teamId)),
    // Nach Woche 2 kommt keine Antwort mehr rechtzeitig: neue Gebote aus der Merkliste nur vorher.
    ...(woche < 3 ? merklisteKandidaten(gameState, teamId) : []),
  ];
  const vertrag = auslaufende(gameState, teamId)
    .filter((r) => verlaengerbar(gameState, r) && !verkauf.includes(r.playerId))
    .map((r) => r.playerId);
  const zeile = (art: WinterArt) => (playerId: string) => ({ playerId, art });
  const [v, k, t] = [verkauf.map(zeile("verkauf")), kauf.map(zeile("kauf")), vertrag.map(zeile("vertrag"))];
  // Von allem etwas: zwei Anfragen, ein Gebot, ein Vertrag; danach füllt der Rest in dieser Reihenfolge auf.
  return [...v.slice(0, 2), ...k.slice(0, 1), ...t.slice(0, 1), ...v.slice(2), ...k.slice(1), ...t.slice(1)];
}

const gemerkteZeilen = (gameState: GameState, teamId: string): WinterpauseZeile[] => {
  const merker = gameState.seasonState.winterpause;
  return merker && merker.seasonId === gameState.season.id ? (merker.teams[teamId] ?? []) : [];
};

/** Wartet in dieser Zeile ein fremder Klub auf mich (Angebot, Gegenforderung, Einigung, Werben um meinen Spieler)? */
function fremderKlubWartet(gameState: GameState, teamId: string, z: Pick<WinterpauseZeile, "playerId" | "art">): boolean {
  if (z.art === "vertrag") return Boolean(kaderEintrag(gameState, teamId, z.playerId)) && vorvertragOffeneAngebote(gameState, z.playerId).length > 0;
  const stand = z.art === "verkauf" ? standVerkauf(gameState, teamId, z.playerId).stand : standKauf(gameState, teamId, z.playerId, "").stand;
  return stand.typ === "anfrage" || stand.typ === "gegenforderung" || stand.typ === "bestaetigen" || stand.typ === "gespraech";
}

/** Alle Zeilen des Teams, die es zu merken gibt: die gemerkten, was noch auf freie Bahnen passt und jedes wartende Angebot. */
function alleWinterZeilen(gameState: GameState, teamId: string, woche: WinterWoche): WinterpauseZeile[] {
  // Fragt ein Klub nach jemandem, dessen Bahn bisher nur den Vertrag zeigt, wird daraus die Anfrage: sonst läge sie verdeckt dahinter.
  const zeilen = gemerkteZeilen(gameState, teamId).map((z): WinterpauseZeile => {
    if (z.art !== "vertrag") return z;
    const typ = standVerkauf(gameState, teamId, z.playerId).stand.typ;
    return typ === "anfrage" || typ === "bestaetigen" ? { ...z, art: "verkauf", ruht: false } : z;
  });
  const da = new Set(zeilen.map((z) => z.playerId));
  for (const neu of lebendeZeilen(gameState, teamId, woche)) {
    if (da.has(neu.playerId)) continue;
    if (zeilen.length >= WINTER_BAHNEN && !fremderKlubWartet(gameState, teamId, neu) && !frischGeholt(gameState, teamId, neu.playerId)) continue;
    da.add(neu.playerId);
    zeilen.push({ ...neu, wochen: {} });
  }
  return zeilen;
}

/**
 * Die bis zu vier sichtbaren Bahnen. Zuerst, wo ein fremder Klub wartet (sein Angebot verfällt), dann der Rest, zuletzt was ich
 * selbst zurückgestellt habe. Verdrängte Zeilen bleiben gemerkt.
 */
export function winterZeilen(gameState: GameState, teamId: string, woche: WinterWoche): WinterpauseZeile[] {
  const dringlich = (z: WinterpauseZeile) => (z.ruht ? 2 : fremderKlubWartet(gameState, teamId, z) ? 0 : frischGeholt(gameState, teamId, z.playerId) ? 0.5 : 1);
  const rang: Record<WinterArt, number> = { verkauf: 0, kauf: 1, vertrag: 2 };
  return alleWinterZeilen(gameState, teamId, woche)
    .map((z) => ({ z, d: dringlich(z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, WINTER_BAHNEN)
    .map((x) => x.z)
    .sort((a, b) => rang[a.art] - rang[b.art]);
}

function standVerkauf(gameState: GameState, teamId: string, playerId: string): { stand: WinterStand; klubIds: string[] } {
  const liste = saisonAngebote(gameState, "verkaeuferTeamId", teamId, playerId).filter((a) => !istKleineAnfrage(gameState, a));
  const nachBetrag = (status: AngebotVorgangRecord["status"]) => liste.filter((a) => a.status === status).sort((a, b) => b.betrag - a.betrag);
  const [verkauft] = nachBetrag("ausgefuehrt");
  if (verkauft) {
    return { klubIds: [verkauft.kaeuferTeamId], stand: { typ: "erledigt", ton: "gut", titel: "Verkauft", text: `${c(verkauft.preis ?? verkauft.betrag)} von ${klubName(gameState, verkauft.kaeuferTeamId)}` } };
  }
  const [einig] = nachBetrag("angenommen");
  if (einig) {
    const klubIds = [einig.kaeuferTeamId];
    if (angebotBestaetigungFehlt(gameState, einig).includes(teamId)) return { klubIds, stand: { typ: "bestaetigen", angebot: einig } };
    return { klubIds, stand: { typ: "erledigt", ton: "gut", titel: "Handschlag", text: `${c(einig.betrag)} von ${klubName(gameState, einig.kaeuferTeamId)}` } };
  }
  const offen = nachBetrag("offen");
  if (offen.length > 0) return { klubIds: offen.slice(0, 2).map((a) => a.kaeuferTeamId), stand: { typ: "anfrage", angebote: offen } };
  const gegen = nachBetrag("gegenforderung");
  if (gegen.length > 0) {
    const genannt = Math.max(...gegen.map((a) => a.gegenBetrag ?? 0));
    return { klubIds: gegen.slice(0, 2).map((a) => a.kaeuferTeamId), stand: { typ: "wartet", text: `Du hast ${c(genannt)} genannt.` } };
  }
  const letztes = liste.at(-1);
  // Steigt der Käufer aus, sagt die Karte es und warum; sonst habe ich selbst abgesagt.
  const grund = letztes?.grund ? angebotGrundText(letztes.grund) : "";
  const titel = letztes && grund && letztes.grund !== "klein_abgesagt" ? `${klubName(gameState, letztes.kaeuferTeamId)} steigt aus` : "Kein Verkauf";
  const text = letztes?.grund === "ki_zu_teuer" ? "Dein Preis ist ihnen viel zu hoch." : grund ? `${grund}.` : "Bleibt bei dir.";
  return { klubIds: letztes ? [letztes.kaeuferTeamId] : [], stand: { typ: "erledigt", ton: "aus", titel, text } };
}

function standKauf(gameState: GameState, teamId: string, playerId: string, name: string): { stand: WinterStand; klubIds: string[] } {
  const angebot = saisonAngebote(gameState, "kaeuferTeamId", teamId, playerId).at(-1) ?? null;
  const roster = gameState.rosters.find((r) => r.playerId === playerId);
  // Schon in meinem Kader (gekauft, egal auf welchem Weg): nie „Vom Tisch“.
  if (roster?.teamId === teamId) {
    return { klubIds: [teamId], stand: { typ: "erledigt", ton: "gut", titel: "Geholt", text: "Gehört jetzt dir." } };
  }
  if (!angebot) {
    if (!roster) return { klubIds: [], stand: { typ: "erledigt", ton: "aus", titel: "Vom Tisch", text: "Nicht mehr zu haben." } };
    return { klubIds: [roster.teamId], stand: { typ: "gebot" } };
  }
  const klubIds = [angebot.verkaeuferTeamId];
  const klub = klubName(gameState, angebot.verkaeuferTeamId);
  if (angebot.status === "offen") return { klubIds, stand: { typ: "wartet", text: `Du hast ${c(angebot.betrag)} geboten.` } };
  if (angebot.status === "gegenforderung") return { klubIds, stand: { typ: "gegenforderung", angebot } };
  if (angebot.status === "angenommen") {
    if (gespraechOffen(gameState, angebot)) return { klubIds, stand: { typ: "gespraech", angebot } };
    if (angebotBestaetigungFehlt(gameState, angebot).includes(teamId)) return { klubIds, stand: { typ: "bestaetigen", angebot } };
    return { klubIds, stand: { typ: "erledigt", ton: "gut", titel: "Handschlag", text: `${c(angebot.betrag)} an ${klub}` } };
  }
  if (angebot.status === "ausgefuehrt") return { klubIds, stand: { typ: "erledigt", ton: "gut", titel: `${name} ist da`, text: `${c(angebot.preis ?? angebot.betrag)} an ${klub}` } };
  const grund = angebot.grund ? angebotGrundText(angebot.grund) : "";
  return { klubIds, stand: { typ: "erledigt", ton: "aus", titel: "Kein Deal", text: grund || "Nichts geworden." } };
}

function standVertrag(gameState: GameState, teamId: string, playerId: string): { stand: WinterStand; klubIds: string[] } {
  const eintrag = kaderEintrag(gameState, teamId, playerId);
  if (!eintrag) return { klubIds: [teamId], stand: { typ: "erledigt", ton: "aus", titel: "Nicht mehr im Kader", text: "Über diesen Vertrag ist nichts mehr zu sagen." } };
  const zugesagt = vorvertragZugesagt(gameState, playerId);
  if (zugesagt && zugesagt.zielTeamId !== teamId) {
    return { klubIds: [zugesagt.zielTeamId], stand: { typ: "erledigt", ton: "aus", titel: "Geht im Sommer", text: `Zugesagt an ${klubName(gameState, zugesagt.zielTeamId)}.` } };
  }
  if ((eintrag.contractLength ?? 0) > 1) {
    return { klubIds: [teamId], stand: { typ: "erledigt", ton: "gut", titel: "Verlängert", text: `${c(eintrag.salary ?? 0)} je Saison, noch ${eintrag.contractLength} Saisons` } };
  }
  const rivalen = vorvertragOffeneAngebote(gameState, playerId).map((v) => v.zielTeamId);
  return { klubIds: rivalen.length ? rivalen.slice(0, 2) : [teamId], stand: { typ: "vertrag", gehalt: eintrag.salary ?? 0, rivalen } };
}

/** Was in den noch kommenden Wochen in der Bahn passiert. */
function ausblick(art: WinterArt, woche: 2 | 3, klubs: string[], spieler: Player | undefined): string {
  const pr = pronomen(spieler);
  if (art === "verkauf") {
    if (woche === 3) return "Letztes Wort. Was offen bleibt, verfällt.";
    return klubs.length > 1 ? "Beide antworten. Du suchst dir den besseren aus." : `${klubs[0] ?? "Der Verein"}: ja, nein oder ein Gegenangebot.`;
  }
  // Wer „es“ ist, heißt beim Namen: „kommt es sofort“ liest sich falsch.
  const wer = pr.er === "es" ? (spieler?.name ?? "der Neue") : pr.er;
  const Wer = wer === pr.er ? pr.Er : wer;
  if (art === "kauf") return woche === 2 ? `${klubs[0] ?? "Der Verein"} sagt zu oder nennt einen anderen Preis.` : `Seid ihr euch einig, kommt ${wer} sofort.`;
  return woche === 2 ? `${Wer} sagt ja oder hört sich bei anderen um.` : `Ohne Zusage geht ${wer} im Sommer ohne Ablöse.`;
}

function satzFuer(gameState: GameState, art: WinterArt, stand: WinterStand, klubs: string[], woche: WinterWoche, spieler: Player | undefined): string {
  const pr = pronomen(spieler);
  if (stand.typ === "anfrage") {
    if (woche === 1) return klubs.length > 1 ? `Zwei Klubs fragen nach ${pr.ihm}` : `${klubs[0]}: Anfrage für ${pr.ihn}`;
    return stand.angebote.slice(0, 2).map((a) => `${klubName(gameState, a.kaeuferTeamId)}${(a.runde ?? 1) > 1 ? (a.grund === "ki_bleibt" ? " bleibt bei" : " bietet jetzt") : ""} ${c(a.betrag)}`).join(", ");
  }
  if (stand.typ === "gegenforderung") {
    const betrag = c(stand.angebot.gegenBetrag ?? stand.angebot.betrag);
    return stand.angebot.letztes ? `Letztes Wort von ${klubs[0]}: ${betrag}` : `${klubs[0]} will ${betrag}`;
  }
  if (stand.typ === "gebot") return `Steht auf deiner Merkliste, spielt bei ${klubs[0]}`;
  if (stand.typ === "wartet") return art === "verkauf" ? `${klubs.join(" und ")} überlegt` : `${klubs[0]} überlegt`;
  if (stand.typ === "bestaetigen") return `Einig mit ${klubs[0]}: ${c(stand.angebot.betrag)}. Fehlt nur dein Ja.`;
  if (stand.typ === "gespraech") return `${klubs[0]} ist einig. Jetzt ${pr.er} selbst.`;
  if (stand.typ === "vertrag") {
    if (stand.rivalen.length > 0) return `${klubs.join(" und ")} ${stand.rivalen.length > 1 ? "werben" : "wirbt"} um ${pr.ihn}`;
    return `${pr.Sein()} Vertrag endet im Sommer`;
  }
  if (stand.typ === "ruht") return art === "kauf" ? "Du bietest nicht" : `${pr.Sein()} Vertrag bleibt offen`;
  return stand.titel;
}

/** Kurz, was in einer abgeschlossenen Woche in der Bahn stand (wird beim Wochenende gemerkt). */
export function wochenNotiz(bahn: WinterBahn): string {
  const s = bahn.stand;
  if (s.typ === "anfrage") return s.angebote.length > 1 ? "Zwei Klubs haben angefragt." : "Eine Anfrage, noch ohne Antwort.";
  if (s.typ === "gegenforderung") return bahn.satz + ".";
  if (s.typ === "gebot") return "Du hast nichts geboten.";
  if (s.typ === "wartet" || s.typ === "ruht") return s.text;
  if (s.typ === "bestaetigen") return `Einig über ${c(s.angebot.betrag)}.`;
  if (s.typ === "gespraech") return "Die Klubs waren einig.";
  if (s.typ === "vertrag") return s.rivalen.length > 0 ? "Andere Klubs haben geworben." : "Vertrag offen.";
  return `${s.titel}: ${s.text}`;
}

export function winterpauseBrett(gameState: GameState, teamId: string, woche: WinterWoche): WinterBrett {
  const zeilen = winterZeilen(gameState, teamId, woche);
  const bahnen: WinterBahn[] = zeilen.map((zeile) => {
    const spieler = gameState.players.find((p) => p.id === zeile.playerId);
    const gelesen =
      zeile.art === "verkauf"
        ? standVerkauf(gameState, teamId, zeile.playerId)
        : zeile.art === "kauf"
          ? standKauf(gameState, teamId, zeile.playerId, spieler?.name ?? "Der Neue")
          : standVertrag(gameState, teamId, zeile.playerId);
    const ruht = zeile.ruht && (gelesen.stand.typ === "gebot" || gelesen.stand.typ === "vertrag");
    const stand: WinterStand = ruht ? { typ: "ruht", text: zeile.art === "kauf" ? "Lieber nicht." : "Du wartest ab." } : gelesen.stand;
    const klubNamen = gelesen.klubIds.map((id) => klubName(gameState, id));
    const text = (w: WinterWoche) =>
      w < woche ? (zeile.wochen[w] ?? "Noch nichts los.") : w > woche && stand.typ !== "erledigt" ? ausblick(zeile.art, w as 2 | 3, klubNamen, spieler) : "";
    return {
      playerId: zeile.playerId,
      art: zeile.art,
      kopf: zeile.art === "verkauf" ? "Verkauf" : zeile.art === "kauf" ? "Kauf" : "Vertrag endet",
      stand,
      klubIds: gelesen.klubIds,
      satz: satzFuer(gameState, zeile.art, stand, klubNamen, woche, spieler),
      wochen: { 1: text(1), 2: text(2), 3: text(3) },
    };
  });

  const anfragen = new Set(
    saisonAngebote(gameState, "verkaeuferTeamId", teamId)
      .filter((a) => (a.status === "offen" || a.status === "gegenforderung") && !istKleineAnfrage(gameState, a))
      .map((a) => a.playerId),
  );
  return {
    bahnen,
    anfragen: anfragen.size,
    abgesagt: kleine(gameState, teamId).map((a) => ({ angebotId: a.id, playerId: a.playerId, klubId: a.kaeuferTeamId, betrag: a.betrag })),
    vertragsEnden: auslaufende(gameState, teamId).map((r) => r.playerId),
  };
}

/** Was ohne einen eigenen Klick nicht zustande kommt: erst mit dem Spieler reden, oder ein letztes Ja. Auch, was auf keiner Bahn steht. */
export type WinterSchritt = { playerId: string; art: "gespraech" | "bestaetigen"; seite: "kauf" | "verkauf" };

export function winterNaechsteSchritte(gameState: GameState, teamId: string): WinterSchritt[] {
  const gespraeche = saisonAngebote(gameState, "kaeuferTeamId", teamId)
    .filter((a) => a.status === "angenommen" && gespraechOffen(gameState, a))
    .map((a): WinterSchritt => ({ playerId: a.playerId, art: "gespraech", seite: "kauf" }));
  const bestaetigungen = offeneBestaetigungenFuer(gameState, teamId).map(
    (e): WinterSchritt => ({ playerId: e.playerId, art: "bestaetigen", seite: e.rolle === "verkaeufer" ? "verkauf" : "kauf" }),
  );
  return [...gespraeche, ...bestaetigungen];
}

/* ------------------------------------------------------------------ Merken */

function mitZeilen(gameState: GameState, teamId: string, zeilen: WinterpauseZeile[]): GameState {
  const merker = gameState.seasonState.winterpause;
  const basis = merker && merker.seasonId === gameState.season.id ? merker : { seasonId: gameState.season.id, teams: {} };
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, winterpause: { ...basis, teams: { ...basis.teams, [teamId]: zeilen } } },
  };
}

/** Hält die heutigen Bahnen fest, bevor gehandelt wird: eine beantwortete Anfrage oder ein verlängerter Vertrag bleibt stehen. */
export function merkeWinterZeilen(gameState: GameState, teamId: string, woche: WinterWoche): GameState {
  return mitZeilen(gameState, teamId, alleWinterZeilen(gameState, teamId, woche));
}

/** „Abwarten“ / „Lieber nicht“ (und zurück). */
export function setzeWinterRuht(gameState: GameState, teamId: string, playerId: string, ruht: boolean, woche: WinterWoche): GameState {
  return mitZeilen(
    gameState,
    teamId,
    alleWinterZeilen(gameState, teamId, woche).map((z) => (z.playerId === playerId ? { ...z, ruht } : z)),
  );
}

/** Beim Ende einer Woche, VOR dem Durchgang der Klubs: je Menschen-Team festhalten, was in jeder Bahn stand. */
export function notiereWinterWoche(gameState: GameState, woche: WinterWoche): GameState {
  let stand = gameState;
  for (const team of gameState.teams) {
    if (!menschEntscheidet(gameState, team.teamId)) continue;
    const bahnen = winterpauseBrett(stand, team.teamId, woche).bahnen;
    const zeilen = alleWinterZeilen(stand, team.teamId, woche).map((z) => {
      const bahn = bahnen.find((b) => b.playerId === z.playerId);
      return bahn ? { ...z, wochen: { ...z.wochen, [woche]: wochenNotiz(bahn) } } : z;
    });
    stand = mitZeilen(stand, team.teamId, zeilen);
  }
  return stand;
}
