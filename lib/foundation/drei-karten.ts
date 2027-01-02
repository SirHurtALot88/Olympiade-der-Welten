/**
 * DREI KARTEN (26.12., Gesamtkonzept Etappe 1, Paket P7; Regel in docs/regeln/saison-kalender.md). Reine Auswahl, kein Bildschirm.
 *
 * Aus den offenen Briefen, Angeboten, Wünschen und Truhen eines Teams werden höchstens drei Karten: eine für den Markt, eine für die
 * Mannschaft, eine für Verein und Welt. Alles andere liegt unverändert im Postfach (`still`), nichts wird gebucht oder gelesen.
 *
 * Pflicht-Briefe und alles, was den Spieltag aufhält (Verletzung, Sperre, ungelesene Zusage), sind nie Karten: sie melden sich wie bisher.
 * Aufstellung, Training, Formkarten und andere Routine sind auch keine Karten.
 *
 * Eine Karte trägt nur den Verweis auf ihre Meldung, nie Antworten oder Folgen. Wer sie anzeigt (P8), zeigt vor der Wahl nur Taten
 * (`lib/ereignisse/vor-der-wahl.ts`, Regel 23.12.).
 *
 * „Höchstens drei je Spieltag“ gilt auch nach einer Antwort: der Aufrufer hebt `merker` je Team auf und gibt ihn beim nächsten Aufruf
 * zurück. Ein Platz, der in dieser Kalenderwoche schon eine Karte hatte, bekommt keine zweite.
 *
 * Nichts kommt dauernd wieder (P8): was einmal Karte war, merkt `merker.gezeigt` mit seinem Stand. In späteren Wochen wird es nur
 * wieder Karte, wenn sich der Stand ändert (neue Forderung, neue Truhe) oder die Frist jetzt abläuft. Liegen gelassen heißt: Postfach.
 *
 * Nur mit Saisonkalender (neue Spiele), sonst `null`.
 */
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { ausruestungRegelFuer, naechsterOffenerSpieltag } from "@/lib/ausruestung/ausruestung-regel";
import type { GameInboxItem, GameState, KartenMerker, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { aktuellerSpieltag, ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { EREIGNIS_QUELLE } from "@/lib/ereignisse/meldungen";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { KI_KREDIT_ANFRAGE_QUELLE } from "@/lib/finance/ki-kredit-anfrage-lesen";
import { ABSCHLUSS_QUELLE } from "@/lib/foundation/inbox-abschluss";
import { antwortAusMarken } from "@/lib/foundation/inbox-antwort";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { haeltSpieltagAuf, istVonKiUebernommen, meldungGehoertZuTeam } from "@/lib/foundation/inbox-postfach";
import { SELBST_ANGEBOT_QUELLE } from "@/lib/foundation/inbox-selbstangebote";
import { SPONSOR_TERMIN_QUELLE } from "@/lib/foundation/inbox-sponsor-termin";
import { VORVERTRAG_QUELLE } from "@/lib/foundation/inbox-vorvertraege";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { ANGEBOT_QUELLE } from "@/lib/market/angebot-lesen";
import { MARKETING_AKTION_QUELLE } from "@/lib/marketing/marketing-aktionen-meldung";
import { AUSLANDS_ANGEBOT_QUELLE } from "@/lib/schatten/auslands-lesen";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { derbyGegnerAm } from "@/lib/rivalries/derby";
import { kalenderFuer, type Saisonkalender } from "@/lib/season/saison-kalender";

export const KARTEN_BEREICHE = ["markt", "mannschaft", "verein"] as const;
export type KartenBereich = (typeof KARTEN_BEREICHE)[number];
export type KartenArt = "brief" | "angebot" | "wunsch" | "truhe" | "anfrage" | "derby";

export type Karte = {
  bereich: KartenBereich;
  art: KartenArt;
  /** Bleibt gleich, solange es um dieselbe Sache geht (die Meldungs-Kennung eines Angebots wechselt mit seinem Stand). */
  schluessel: string;
  /** Die Meldungen im Postfach dahinter; leer bei der Truhe (sie steht auf der Seite „Ausrüstung“). */
  itemIds: string[];
  playerId: string | null;
  /** Die Frist läuft mit diesem Spieltag ab. */
  verfaelltJetzt: boolean;
};

export type { KartenMerker };

export type DreiKarten = {
  /** Höchstens eine je Bereich, in der Reihenfolge Markt, Mannschaft, Verein/Welt. */
  karten: Karte[];
  /** Die übrigen offenen Anliegen: liegen still im Postfach. */
  still: Karte[];
  /** Aufheben (je Team) und beim nächsten Aufruf zurückgeben. */
  merker: KartenMerker;
};

/** `rang`: kleiner ist wichtiger. `wert`: bei gleichem Rang das größere Geschäft zuerst. */
type Kandidat = Karte & { rang: number; wert: number; stand?: string };

/**
 * WICHTIGKEIT je Bereich (Vorschlag, ungemessen). Vor dem Rang zählt nur, ob eine Frist jetzt abläuft.
 * Markt: Zusage, die auf Bestätigung wartet, vor Angebot, Ausland, Vorvertrag, Selbstangebot.
 * Mannschaft: Spieler-Anliegen vor Team-Brief vor Trainingswunsch.
 * Verein/Welt: offene Truhe, Vorstand und Sponsor, übrige Briefe, Kreditanfrage, Marketing, ungeöffnete Belohnungstruhe.
 */
const RANG = {
  zusage: 1,
  angebot: 2,
  ausland: 3,
  vorvertrag: 4,
  selbstAngebot: 5,
  spielerBrief: 1,
  aufloesung: 2,
  teamBrief: 3,
  trainingsWunsch: 4,
  offeneTruhe: 1,
  derby: 2,
  vorstand: 2,
  vereinsBrief: 3,
  kredit: 4,
  marketing: 5,
  truhe: 6,
} as const;

const zahl = (wert: unknown) => (typeof wert === "number" && Number.isFinite(wert) ? wert : 0);

function briefKandidat(item: GameInboxItem, eintrag: EreignisEintrag, heute: number): Kandidat {
  const mannschaft = eintrag.absender === "kabine";
  const rang = mannschaft ? (eintrag.ebene === "spieler" ? RANG.spielerBrief : RANG.teamBrief) : eintrag.absender === "vorstand" ? RANG.vorstand : RANG.vereinsBrief;
  return {
    bereich: mannschaft ? "mannschaft" : "verein",
    art: "brief",
    schluessel: `ereignis:${eintrag.id}`,
    itemIds: [item.itemId],
    playerId: item.playerId ?? null,
    verfaelltJetzt: eintrag.fristSpieltage != null && heute >= eintrag.spieltag + eintrag.fristSpieltage - 1,
    rang,
    wert: 0,
  };
}

/** Was aus einer Meldung wird; `null` = keine Karte (Info, Routine oder ein delegierter Bereich). */
function ausMeldung(item: GameInboxItem, eintraege: Map<string, EreignisEintrag>, heute: number, settings: TeamControlSettings | null | undefined): Kandidat | null {
  if (item.source === EREIGNIS_QUELLE) {
    const eintrag = eintraege.get(String(item.targetParams.eintragId));
    // Nur Briefe mit Wahl: Berichte verlangen nichts, Pflicht-Briefe laufen außerhalb.
    if (!eintrag || eintrag.art !== "brief" || eintrag.pflicht || !istOffen(eintrag) || isBereichDelegiert(settings, "ereignisse")) return null;
    return briefKandidat(item, eintrag, heute);
  }

  const karte = (bereich: KartenBereich, art: KartenArt, rang: number, schluessel: string = item.itemId): Kandidat => ({
    bereich,
    art,
    schluessel,
    itemIds: [item.itemId],
    playerId: item.playerId ?? null,
    verfaelltJetzt: item.targetParams.fristJetzt === true,
    rang,
    wert: zahl(item.targetParams.betrag),
  });
  const transfers = isBereichDelegiert(settings, "transfers");

  if (item.source.startsWith("sponsor_event:")) {
    return isBereichDelegiert(settings, "sponsor") ? null : karte("verein", "anfrage", RANG.vorstand);
  }
  if (item.source === SPONSOR_TERMIN_QUELLE) {
    if (isBereichDelegiert(settings, "sponsor")) return null;
    // Ein Termin bleibt eine Sache, auch wenn die Meldung zur letzten Gelegenheit neu kommt; dann geht er vor (Frist laeuft ab).
    const termin = karte("verein", "anfrage", RANG.vorstand, `sponsor_termin:${String(item.targetParams.sponsorTerminId)}`);
    return { ...termin, verfaelltJetzt: item.targetParams.letzteGelegenheit === true };
  }
  switch (item.source) {
    case ABSCHLUSS_QUELLE:
      return transfers ? null : karte("markt", "angebot", RANG.zusage);
    case ANGEBOT_QUELLE:
      return transfers ? null : karte("markt", "angebot", RANG.angebot, `angebot:${String(item.targetParams.angebotId)}`);
    case AUSLANDS_ANGEBOT_QUELLE:
      return transfers ? null : karte("markt", "angebot", RANG.ausland);
    case VORVERTRAG_QUELLE:
      return transfers ? null : karte("markt", "angebot", RANG.vorvertrag, `vorvertrag:${item.playerId}`);
    case SELBST_ANGEBOT_QUELLE:
      return transfers ? null : karte("markt", "angebot", RANG.selbstAngebot);
    case "contract_dissolution_offer":
      return transfers ? null : karte("mannschaft", "wunsch", RANG.aufloesung);
    case "player_training_wish":
      // Wie im Postfach stehen alle Trainingswünsche eines Teams zusammen.
      return karte("mannschaft", "wunsch", RANG.trainingsWunsch, `wunsch:${item.teamId}`);
    case KI_KREDIT_ANFRAGE_QUELLE:
      return karte("verein", "anfrage", RANG.kredit);
    case MARKETING_AKTION_QUELLE:
      return karte("verein", "anfrage", RANG.marketing);
    default:
      return null;
  }
}

/** Die Truhe steht nicht im Postfach: offene Kiste (ein Fund wartet auf die Wahl) oder eine geschenkte, noch nicht geöffnete Truhe. */
function truhenKandidat(gameState: GameState, teamId: string, settings: TeamControlSettings | null | undefined): Kandidat | null {
  if (isBereichDelegiert(settings, "ausruestung")) return null;
  if (!ausruestungRegelFuer(gameState, naechsterOffenerSpieltag(gameState)).besitz) return null;
  const team = leseTeam(gameState, teamId);
  const geschenkt = Object.values(team.gutscheine).some((anzahl) => anzahl > 0);
  if (!team.offeneKiste && !geschenkt) return null;
  return {
    bereich: "verein",
    art: "truhe",
    schluessel: `truhe:${teamId}`,
    itemIds: [],
    playerId: null,
    verfaelltJetzt: false,
    rang: team.offeneKiste ? RANG.offeneTruhe : RANG.truhe,
    wert: 0,
    // Eine neue Kiste oder ein neuer Gutschein ist ein neuer Stand, die liegengelassene alte nicht.
    stand: `${team.offeneKiste ? 1 : 0}:${Object.values(team.gutscheine).reduce((s, n) => s + n, 0)}`,
  };
}

/** Eine Woche vor dem Derby (Bauplan M4): der nächste Spieltag nach dem laufenden. Ohne Meldung, sie kündigt nur an. */
function derbyKandidat(gameState: GameState, teamId: string, kalender: Saisonkalender): Kandidat | null {
  const spieltag = kalender.aktuell.spieltag;
  if (spieltag == null || !menschenTeilAktiv(gameState, "derby")) return null;
  const naechster = kalender.wochen.find((w) => w.spieltag === spieltag + 1);
  if (!naechster?.matchdayId || !derbyGegnerAm(gameState, teamId, naechster.matchdayId)) return null;
  return {
    bereich: "verein",
    art: "derby",
    schluessel: `derby:${naechster.matchdayId}`,
    itemIds: [],
    playerId: null,
    verfaelltJetzt: false,
    rang: RANG.derby,
    wert: 0,
  };
}

/** Die Meldungen, aus denen Karten werden (rote Briefe eingeschlossen). */
function kandidatenAusMeldungen(gameState: GameState, teamId: string, items: readonly GameInboxItem[], settings: TeamControlSettings | null | undefined): Kandidat[] {
  const heute = aktuellerSpieltag(gameState);
  const eintraege = new Map(ereignisEintraege(gameState).map((e) => [e.id, e] as const));
  const marken = gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, teamId));
  const kandidaten: Kandidat[] = [];
  for (const item of items) {
    if (item.status !== "open" || !meldungGehoertZuTeam(item, teamId)) continue;
    // Ein roter Brief haelt mit abgelaufener Frist zwar auf, bleibt aber Karte: sonst verschwaende er aus „Das braucht dich“.
    if ((haeltSpieltagAuf(item) && item.targetParams.rot !== true) || istVonKiUebernommen(item, settings)) continue;
    // Ein abgelehnter Trainingswunsch bleibt als Meldung offen, ist aber beantwortet: keine neue Karte daraus.
    if (antwortAusMarken(marken, item)) continue;
    const kandidat = ausMeldung(item, eintraege, heute, settings);
    if (kandidat) kandidaten.push(kandidat);
  }
  return kandidaten;
}

/**
 * Alle Anliegen eines menschlichen Teams, unabhaengig vom Saisonkalender: Meldungs-Kennung mit „Frist endet mit diesem Spieltag“.
 * Daraus werden die roten Briefe (`inbox-rot.ts`). Delegierte Bereiche und KI-Teams bekommen nichts.
 */
export function anliegenMitFrist(gameState: GameState, teamId: string, items: readonly GameInboxItem[]): Map<string, boolean> {
  const settings = gameState.seasonState.teamControlSettings?.[teamId];
  const controlMode = settings?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  const ergebnis = new Map<string, boolean>();
  if (controlMode !== "manual") return ergebnis;
  for (const k of kandidatenAusMeldungen(gameState, teamId, items, settings)) {
    for (const id of k.itemIds) ergebnis.set(id, k.verfaelltJetzt);
  }
  return ergebnis;
}

function wichtigerZuerst(a: Kandidat, b: Kandidat): number {
  return Number(b.verfaelltJetzt) - Number(a.verfaelltJetzt) || a.rang - b.rang || b.wert - a.wert || a.schluessel.localeCompare(b.schluessel);
}

/** Meldungen mit demselben Schlüssel sind ein Anliegen. */
function buendle(kandidaten: Kandidat[]): Kandidat[] {
  const jeSchluessel = new Map<string, Kandidat>();
  for (const k of [...kandidaten].sort(wichtigerZuerst)) {
    const da = jeSchluessel.get(k.schluessel);
    if (!da) jeSchluessel.set(k.schluessel, { ...k });
    else {
      da.itemIds = [...da.itemIds, ...k.itemIds];
      if (da.playerId !== k.playerId) da.playerId = null;
    }
  }
  return [...jeSchluessel.values()].sort(wichtigerZuerst);
}

const alsKarte = ({ rang: _rang, wert: _wert, stand: _stand, ...karte }: Kandidat): Karte => karte;

/** Was sich an einer Karte ändern muss, damit sie nach dem Liegenlassen noch einmal kommt. */
const standVon = (k: Kandidat) => k.stand ?? [...k.itemIds].sort().join(",");

/**
 * Die Karten eines menschlichen Teams für die laufende Kalenderwoche. `items` sind die Meldungen aus `buildGameInboxItems`
 * (auch die mehrerer Teams: gefiltert wird hier). `null` ohne Saisonkalender.
 */
export function dreiKartenFuer(input: { gameState: GameState; teamId: string; items: GameInboxItem[]; merker?: KartenMerker | null }): DreiKarten | null {
  const { gameState, teamId } = input;
  const kalender = kalenderFuer(gameState);
  if (!kalender) return null;
  const woche = kalender.aktuell.nr;
  const gleicheSaison = input.merker?.seasonId === kalender.seasonId ? input.merker : null;
  const vergeben: KartenMerker["vergeben"] = { ...(gleicheSaison?.woche === woche ? gleicheSaison.vergeben : {}) };
  const gezeigt: Record<string, string> = { ...(gleicheSaison?.gezeigt ?? {}) };
  const neuerMerker = (): KartenMerker => ({ seasonId: kalender.seasonId, woche, vergeben, ...(Object.keys(gezeigt).length > 0 ? { gezeigt } : {}) });

  const settings = gameState.seasonState.teamControlSettings?.[teamId];
  const controlMode = settings?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  if (controlMode !== "manual") return { karten: [], still: [], merker: neuerMerker() };

  const kandidaten = kandidatenAusMeldungen(gameState, teamId, input.items, settings);
  const truhe = truhenKandidat(gameState, teamId, settings);
  if (truhe) kandidaten.push(truhe);
  const derby = derbyKandidat(gameState, teamId, kalender);
  if (derby) kandidaten.push(derby);

  const alle = buendle(kandidaten);
  const karten: Kandidat[] = [];
  for (const bereich of KARTEN_BEREICHE) {
    const vorher = vergeben[bereich];
    // War der Platz schon belegt, kommt nur dieselbe Sache wieder; ist sie erledigt, bleibt er leer. Sonst zählt nur Neues.
    const wahl = alle.find(
      (k) => k.bereich === bereich && (vorher != null ? k.schluessel === vorher : k.verfaelltJetzt || gezeigt[k.schluessel] !== standVon(k)),
    );
    if (!wahl) continue;
    karten.push(wahl);
    vergeben[bereich] = wahl.schluessel;
    gezeigt[wahl.schluessel] = standVon(wahl);
  }
  return {
    karten: karten.map(alsKarte),
    still: alle.filter((k) => !karten.includes(k)).map(alsKarte),
    merker: neuerMerker(),
  };
}
