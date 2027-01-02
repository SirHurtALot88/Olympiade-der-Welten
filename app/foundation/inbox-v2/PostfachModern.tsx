"use client";

import { postfachWunsch, vergissPostfachWunsch } from "@/lib/foundation/postfach-wunsch";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { LeidenIcon } from "@/components/foundation/leiden";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import { LEIDEN_QUELLE } from "@/lib/leiden/leiden-meldungen";
import { punkteZahl, verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";
import { VERLETZUNGS_SCHADEN_QUELLE } from "@/lib/verletzung/verletzungs-schaden-meldungen";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import EreignisBrief, { EREIGNIS_EBENE_WORT } from "@/app/foundation/inbox-v2/EreignisBrief";
import FoundationSeitenKennzahlen, { type SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { BcMoralGesicht, NamenLink } from "@/components/foundation/broadcast";
import type { GameInboxItem, GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, halbserieVon } from "@/lib/ereignisse/buch";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { schicksalAnzeigen } from "@/lib/schicksal/schicksal-kern";
import { EREIGNIS_QUELLE } from "@/lib/ereignisse/meldungen";
import { antwortAusMarken, antwortErgebnis, antwortMarke, briefSchluessel, erfuellteWunschBriefe, type Antwort, type AntwortArt } from "@/lib/foundation/inbox-antwort";
import { meldungstextFuerAnzeige } from "@/lib/foundation/inbox-meldungstext";
import { istLesePflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import { naechsteMeldung } from "@/lib/foundation/inbox-naechste";
import SpielerNamenText from "@/app/foundation/inbox-v2/SpielerNamenText";
import { oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { ANGEBOT_QUELLE } from "@/lib/market/angebot-lesen";
import { abonnierePostfachFokus, getPostfachFokus, nimmPostfachFokus } from "@/lib/foundation/postfach-fokus-store";
import { entscheidePostfachTaste } from "@/lib/foundation/postfach-tasten";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { getInboxQuickActions } from "@/lib/foundation/inbox-quick-action-service";
import {
  KI_KREDIT_ANFRAGE_QUELLE,
  kiKreditAnfrageHover,
  kiKreditProzent,
  kiKreditZahl,
  type KiKreditAnfrageHoverDaten,
} from "@/lib/finance/ki-kredit-anfrage-lesen";
import {
  AUSLANDS_ANGEBOT_QUELLE,
  auslandsAngebotHover,
  auslandsZahl,
  type AuslandsAngebotHoverDaten,
} from "@/lib/schatten/auslands-lesen";
import {
  POSTFACH_ABSENDER,
  baueChecklisteFuerTeam,
  baueModell,
  kennungenVon,
  baueTischGaeste,
  istTrainingsModus,
  meldungGehoertZuTeam,
  meldungsZeit,
  zaehleUngelesen,
  type PostfachAbsenderId,
  type PostfachEintrag,
  passtZurKachel,
  type PostfachKachel,
  type PostfachOrdner,
  type PostfachSortierung,
} from "@/lib/foundation/inbox-postfach";
import { resolveInboxTargetLabel } from "@/lib/foundation/inbox-target-labels";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { vorstandStufenFuer, resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { sponsorWappenPfadFuer } from "@/lib/sponsor/sponsor-wappen";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { tastenBereich, tastenListe } from "@/lib/foundation/tastatur-fenster";

import { AbschlussKarteLaden, VerkaufsVorschauKarte, type AbschlussKontext } from "@/app/foundation/abschluss/AbschlussKarte";
import { ABSCHLUSS_QUELLE } from "@/lib/foundation/inbox-abschluss";
import { abschlussAktiv, type AbschlussArt } from "@/lib/market/abschluss-bestaetigung";
import { verkaufsVorschauFuer } from "@/lib/market/abschluss-profil";

import "./postfach-modern.css";
import { VerletzungsBild, verletzungsBildDaten } from "./VerletzungsBild";
import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { zusageVerkaufHinweis } from "@/lib/morale/zusage-verkauf";

export type AngebotAntwortArt = "annehmen" | "ablehnen" | "gegenfordern" | "gegen_annehmen" | "gegen_ablehnen";

/** Ergebnis eines Schreibwegs: bei `ok: false` bleibt der Brief offen. */
type Buchung = Promise<{ ok: boolean }> | void;

type PostfachModernProps = {
  gameState: GameState;
  /** Alle Meldungen, die der Manager sehen darf (eigene Teams); Postfach und Zähler filtern selbst nach Team. */
  items: GameInboxItem[];
  aktivesTeamId: string;
  onWaehleTeam: (teamId: string) => void;
  /** Gelesen-Marke setzen oder löschen; der Schreibweg läuft über `/api/inbox/gelesen`. */
  onGelesen: (teamId: string, itemIds: string[], gelesen: boolean) => void;
  /** Trainingsintensität setzen: derselbe Weg wie auf der Entwicklungsseite. `marke` hält die Antwort fest (siehe `inbox-antwort.ts`). */
  onTrainingModus: (playerId: string, modus: PlayerTrainingMode, marke?: { teamId: string; id: string }) => void;
  onStatus: (item: GameInboxItem, status: GameInboxItem["status"], marke?: { teamId: string; id: string }) => void;
  /** Ereignis-Brief beantworten (22.12.); der Schreibweg läuft über `/api/ereignisse/antwort`. */
  onEreignisAntwort?: (eintragId: string, optionId: string) => unknown;
  /** Kreditanfrage eines KI-Teams beantworten (18.12.); der Schreibweg läuft über `/api/finance/ki-kredit-anfrage`. */
  onKreditAntwort?: (anfrageId: string, antwort: "annehmen" | "ablehnen") => Buchung;
  /** Angebot eines Auslandsklubs beantworten (19.12.); der Schreibweg läuft über `/api/market/auslands-angebot`. */
  onAuslandsAntwort?: (angebotId: string, antwort: "annehmen" | "ablehnen" | "fordern", betrag?: number) => Buchung;
  /** Angebot eines anderen Teams beantworten (20.12.); der Schreibweg läuft über `/api/transfermarkt/angebote`. */
  onAngebotAntwort?: (angebotId: string, antwort: AngebotAntwortArt, betrag?: number) => Buchung;
  /** Stempel `abschlussBestaetigung`: „X hat zugestimmt“ bestätigen oder abbrechen (`/api/transfermarkt/abschluss`). */
  abschluss?: { kontext: AbschlussKontext; onFertig: () => void };
  onOeffne: (item: GameInboxItem) => void;
  /** Namen im Briefkopf (Chris 21.12.): Klick auf den Namen öffnet das Spielerprofil bzw. die Teamseite. */
  onOpenPlayer?: (playerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  /** „Fertig“, wenn nichts mehr offen oder ungelesen ist: zurück ins Spiel. */
  onFertig?: () => void;
  /** Nur ansehen (fremdes Team, Spielstand schreibgeschützt): keine Aktion schreibt. */
  schreibgeschuetzt?: boolean;
};

/* ------------------------------------------------------------------ Symbole (Pfade aus dem Mockup) */
const SYM: Record<string, ReactNode> = {
  post: (
    <>
      <path d="M3 6h18v12H3z" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  haken: <path d="M5 12l5 5 9-10" />,
  warn: <path d="M12 3l10 18H2zM12 10v5M12 18v.5" />,
  auge: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  kabine: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" />
    </>
  ),
  arzt: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  vorstand: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V4h6v3M3 13h18" />
    </>
  ),
  sponsor: <path d="M7 4h10v5a5 5 0 01-10 0zM7 5H4a3 3 0 003 4M17 5h3a3 3 0 01-3 4M12 14v3M8 20h8" />,
  markt: <path d="M4 8h14l-3-3M20 16H6l3 3" />,
  vertrag: <path d="M6 3.5h9l4 4v13H6zM14.5 3.5V8H19M9 12h6M9 15.5h4" />,
  spieltag: <path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2h-1M7 9h7M7 12.5h7M7 16h4" />,
  gebaeude: <path d="M3 21V10l9-6 9 6v11M3 21h18M9 21v-7h6v7" />,
  rechts: <path d="M9 5l7 7-7 7" />,
  schloss: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  megafon: <path d="M4 10v4h3l7 4V6l-7 4zM17 9a4 4 0 010 6M7 14l1 6h3" />,
  welt: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  uhr: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

function Sym({ name }: { name: string }) {
  return (
    <svg className="ibx-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {SYM[name] ?? null}
    </svg>
  );
}

const ABSENDER_SYMBOL: Record<PostfachAbsenderId, string> = {
  kabine: "kabine",
  teamarzt: "arzt",
  vorstand: "vorstand",
  sponsor: "sponsor",
  markt: "markt",
  vertrag: "vertrag",
  spieltag: "spieltag",
  gebaeude: "gebaeude",
  fanblock: "megafon",
  liga_zeitung: "welt",
};

const KATEGORIE_WORT: Record<string, string> = {
  task: "Aufgabe",
  warning: "Warnung",
  news: "News",
  result: "Ergebnis",
  finance: "Finanzen",
  transfer: "Transfer",
  training: "Training",
  contract: "Vertrag",
  facility: "Gebäude",
  sponsor: "Sponsor",
};

/** Meldungen des Absenders „Sponsor“ zeigen das Wappen des laufenden Vertrags des Teams, sonst das Absender-Symbol. */
function sponsorWappenDerMeldung(gameState: GameState, eintrag: PostfachEintrag): string | null {
  if (eintrag.absender !== "sponsor" || !eintrag.item.teamId) return null;
  return sponsorWappenPfadFuer(getTeamSponsorContract(gameState, eintrag.item.teamId));
}

function absenderLabel(id: PostfachAbsenderId) {
  return POSTFACH_ABSENDER.find((a) => a.id === id)?.label ?? id;
}

/* ------------------------------------------------------------------ Aktionen einer Meldung */
type FolgeMarke = { text: string; ton: "p" | "m" | "n" };
export type Aktion = {
  id: string;
  label: string;
  detail: string;
  folgen?: FolgeMarke[];
  empfohlen?: boolean;
  gilt: string;
  /** Erklärung nur beim Darüberfahren. */
  hover?: string;
  art: AntwortArt | "training-leicht" | "oeffne" | "profil" | "tisch" | "verstanden";
  /** Abweichendes Ziel für „oeffne“ (zweiter Knopf); sonst das Ziel der Meldung. */
  ziel?: GameInboxItem;
};

function kreditDaten(item: GameInboxItem): (KiKreditAnfrageHoverDaten & { anfrageId: string; laufzeit: number }) | null {
  if (item.source !== KI_KREDIT_ANFRAGE_QUELLE) return null;
  const p = item.targetParams;
  const zahl = (wert: unknown) => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);
  const betrag = zahl(p.betrag);
  const zins = zahl(p.zins);
  const zinsen = zahl(p.zinsen);
  const andererZins = zahl(p.andererZins);
  const andereZinsen = zahl(p.andereZinsen);
  const laufzeit = zahl(p.laufzeit);
  if (typeof p.anfrageId !== "string" || typeof p.kreditnehmer !== "string") return null;
  if (betrag == null || zins == null || zinsen == null || andererZins == null || andereZinsen == null || laufzeit == null) return null;
  return { anfrageId: p.anfrageId, kreditnehmer: p.kreditnehmer, betrag, zins, zinsen, andererZins, andereZinsen, laufzeit };
}

type AngebotDaten = {
  angebotId: string;
  rolle: "verkaeufer" | "kaeufer";
  status: string;
  betrag: number;
  gegenBetrag: number | null;
  /** ABLOESE-RATEN: Gebot und Gegenforderung mit Zahlweise („30 C sofort + 40 C in 3 Raten“); ohne Raten nur der Betrag. */
  gebotText: string | null;
  gegenText: string | null;
  gegenVorschlag: number;
  marktwert: number;
  kaeufer: string;
  verkaeufer: string;
  spieler: string;
};

function angebotDaten(item: GameInboxItem): AngebotDaten | null {
  if (item.source !== ANGEBOT_QUELLE) return null;
  const p = item.targetParams;
  const zahl = (wert: unknown) => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);
  const betrag = zahl(p.betrag);
  const marktwert = zahl(p.marktwert);
  const gegenVorschlag = zahl(p.gegenVorschlag);
  if (typeof p.angebotId !== "string" || (p.rolle !== "verkaeufer" && p.rolle !== "kaeufer") || typeof p.angebotStatus !== "string") return null;
  if (betrag == null || marktwert == null || gegenVorschlag == null) return null;
  return {
    angebotId: p.angebotId,
    rolle: p.rolle,
    status: p.angebotStatus,
    betrag,
    gegenBetrag: zahl(p.gegenBetrag),
    gebotText: typeof p.gebotText === "string" ? p.gebotText : null,
    gegenText: typeof p.gegenText === "string" ? p.gegenText : null,
    gegenVorschlag,
    marktwert,
    kaeufer: typeof p.kaeufer === "string" ? p.kaeufer : "",
    verkaeufer: typeof p.verkaeufer === "string" ? p.verkaeufer : "",
    spieler: typeof p.spieler === "string" ? p.spieler : "",
  };
}

/** Stempel `abschlussBestaetigung`: ein offenes Verkaufsangebot (Team, Vermittler oder Ausland) zeigt Profil und Folgen, „Annehmen“ ist dann die Bestätigung. */
function verkaufsVorschauAus(gameState: GameState, item: GameInboxItem) {
  if (item.status !== "open" || !abschlussAktiv(gameState)) return null;
  const angebot = angebotDaten(item);
  if (angebot) {
    if (angebot.rolle !== "verkaeufer" || angebot.status !== "offen") return null;
    const vorgang = gameState.seasonState.angebote?.find((a) => a.id === angebot.angebotId);
    if (!vorgang) return null;
    return verkaufsVorschauFuer(gameState, item.teamId ?? "", vorgang.playerId, {
      klubId: vorgang.kaeuferTeamId,
      betrag: vorgang.betrag,
      vermittler: vorgang.vermittler,
      raten: vorgang.raten,
      sofort: vorgang.sofort,
    });
  }
  const ausland = auslandsDaten(item);
  if (ausland && item.targetParams.angebotStatus === "offen" && item.playerId) {
    const eintrag = gameState.seasonState.auslandsAngebotListe?.find((a) => a.id === item.targetParams.angebotId);
    return verkaufsVorschauFuer(gameState, item.teamId ?? "", item.playerId, { klubName: ausland.klub, betrag: ausland.betrag, verkaufsweg: eintrag?.verkaufsweg });
  }
  return null;
}

function cZahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

function auslandsDaten(item: GameInboxItem): (AuslandsAngebotHoverDaten & { angebotId: string; kontinent: string; gegenVorschlag?: number; gefordert?: number }) | null {
  if (item.source !== AUSLANDS_ANGEBOT_QUELLE) return null;
  const p = item.targetParams;
  const zahl = (wert: unknown) => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);
  const betrag = zahl(p.betrag);
  const vk = zahl(p.vk);
  const restgehalt = zahl(p.restgehalt);
  const gehaltDort = zahl(p.gehaltDort);
  const gehaltJetzt = zahl(p.gehaltJetzt);
  const moralAblehnen = zahl(p.moralAblehnen);
  const lockung = zahl(p.lockung);
  if (typeof p.angebotId !== "string" || typeof p.klub !== "string" || typeof p.spieler !== "string") return null;
  if (betrag == null || vk == null || restgehalt == null || gehaltDort == null || gehaltJetzt == null || moralAblehnen == null || lockung == null) return null;
  return {
    angebotId: p.angebotId,
    kontinent: typeof p.kontinent === "string" ? p.kontinent : "",
    ...(zahl(p.gegenVorschlag) != null ? { gegenVorschlag: zahl(p.gegenVorschlag)! } : {}),
    ...(zahl(p.gefordert) != null ? { gefordert: zahl(p.gefordert)! } : {}),
    spieler: p.spieler,
    klub: p.klub,
    betrag,
    vk,
    restgehalt,
    ...(zahl(p.vermittlerGebuehr) != null ? { vermittlerGebuehr: zahl(p.vermittlerGebuehr)! } : {}),
    gehaltDort,
    gehaltJetzt,
    moralAblehnen,
    lockung,
    ...(zahl(p.kaderDanach) != null ? { kaderDanach: zahl(p.kaderDanach)! } : {}),
    // Sonst zeigte die Kachel bei der neuen Preisregel den Verkaufswert unter dem Namen „Marktwert“.
    ...(zahl(p.neuMw) != null ? { neuMw: zahl(p.neuMw)!, neuLuecke: zahl(p.neuLuecke) ?? 0 } : {}),
  };
}

/**
 * Welche offenen Auslandsangebote gehen heute nicht mehr? (angebotId → Satz). Die Kaeufer-Pruefung rechnet nur auf dem Server, deshalb
 * dort fragen; Liste und Brief zeigen bei einem Treffer kein „Verkaufen“ mehr.
 */
function useAuslandsHindernisse(gameState: GameState, items: GameInboxItem[]): Record<string, string> {
  const offene = items.filter((item) => item.source === AUSLANDS_ANGEBOT_QUELLE && item.status === "open" && typeof item.targetParams.angebotId === "string");
  const schluessel = offene.map((item) => `${encodeURIComponent(item.saveId)}&angebotId=${encodeURIComponent(String(item.targetParams.angebotId))}`).join(" ");
  const [befunde, setBefunde] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!schluessel) return;
    const abbruch = new AbortController();
    for (const paar of schluessel.split(" ")) {
      fetch(`/api/market/auslands-angebot?saveId=${paar}`, { signal: abbruch.signal, cache: "no-store" })
        .then((antwort) => (antwort.ok ? (antwort.json() as Promise<{ angebotId?: string; hindernis?: string | null }>) : null))
        .then((daten) => {
          if (!daten?.angebotId) return;
          const id = daten.angebotId;
          setBefunde((alt) => {
            if ((alt[id] ?? null) === (daten.hindernis ?? null)) return alt;
            const neu = { ...alt };
            if (daten.hindernis) neu[id] = daten.hindernis;
            else delete neu[id];
            return neu;
          });
        })
        // Ohne Befund bleibt alles wie bisher; der Server prüft beim Annehmen noch einmal.
        .catch(() => undefined);
    }
    return () => abbruch.abort();
  }, [gameState, schluessel]);
  return befunde;
}

const hindernisFuer = (hindernisse: Record<string, string>, item: GameInboxItem): string | null =>
  item.source === AUSLANDS_ANGEBOT_QUELLE && item.status === "open" ? (hindernisse[String(item.targetParams.angebotId)] ?? null) : null;

function wunschDaten(item: GameInboxItem): { wunsch: PlayerTrainingMode; aktuell: PlayerTrainingMode } | null {
  const wunsch = item.targetParams.wunsch;
  const aktuell = item.targetParams.aktuell;
  return istTrainingsModus(wunsch) && istTrainingsModus(aktuell) ? { wunsch, aktuell } : null;
}

function istPflichtBrief(eintrag: PostfachEintrag): boolean {
  return eintrag.item.source === EREIGNIS_QUELLE && eintrag.item.status === "open" && eintrag.item.severity === "critical" && eintrag.item.targetParams.rot !== true;
}

function portraitVon(spieler: Player | null): string | null {
  return spieler ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath) : null;
}

/** VERHANDLUNGSTISCH: öffnet den Tisch zu diesem Angebot; gebucht wird erst dort. */
function tischAktion(gegenueber: string): Aktion {
  return {
    id: "angebot-tisch",
    label: "Verhandeln",
    detail: `Du setzt dich mit ${gegenueber} an den Tisch: Runde für Runde, mit fünf Geduldspunkten.`,
    gilt: "Öffnet den Tisch",
    hover: "Du verhandelst selbst über Ablöse, Zahlweise, Klauseln und einen Tauschspieler. Jeder Schritt sagt vorher, was er Geduld kostet.",
    art: "tisch",
  };
}

/** Die Wege, über die eine Antwort gebucht wird; Postfach und Startseiten-Karten reichen dieselben herein. */
export type AntwortWege = {
  onTrainingModus: (playerId: string, modus: PlayerTrainingMode, marke?: { teamId: string; id: string }) => void;
  onStatus: (item: GameInboxItem, status: GameInboxItem["status"], marke?: { teamId: string; id: string }) => void;
  onKreditAntwort?: (anfrageId: string, antwort: "annehmen" | "ablehnen") => Buchung;
  onAuslandsAntwort?: (angebotId: string, antwort: "annehmen" | "ablehnen" | "fordern", betrag?: number) => Buchung;
  onAngebotAntwort?: (angebotId: string, antwort: "annehmen" | "ablehnen" | "gegenfordern" | "gegen_annehmen" | "gegen_ablehnen", betrag?: number) => Buchung;
};

/** Bucht eine Antwort auf eine Meldung; `null`, wenn diese Antwort zu ihr nicht passt. */
export function bucheAntwort(item: GameInboxItem, art: AntwortArt, teamId: string, wege: AntwortWege): { buchung: Buchung; marke?: { teamId: string; id: string } } | null {
  const wunsch = wunschDaten(item);
  const kredit = kreditDaten(item);
  const ausland = auslandsDaten(item);
  const angebot = angebotDaten(item);
  const id = antwortMarke(item, art);
  const marke = id ? { teamId, id } : undefined;
  let buchung: Buchung = undefined;
  if (art === "wunsch-erfuellen" && wunsch && item.playerId) wege.onTrainingModus(item.playerId, wunsch.wunsch, marke);
  else if (art === "wunsch-ablehnen") wege.onStatus(item, "done", marke);
  else if ((art === "kredit-annehmen" || art === "kredit-ablehnen") && kredit) buchung = wege.onKreditAntwort?.(kredit.anfrageId, art === "kredit-annehmen" ? "annehmen" : "ablehnen");
  else if ((art === "auslands-annehmen" || art === "auslands-ablehnen") && ausland) buchung = wege.onAuslandsAntwort?.(ausland.angebotId, art === "auslands-annehmen" ? "annehmen" : "ablehnen");
  else if (art === "auslands-fordern" && ausland?.gegenVorschlag) buchung = wege.onAuslandsAntwort?.(ausland.angebotId, "fordern", ausland.gegenVorschlag);
  else if (art === "angebot-annehmen" && angebot) buchung = wege.onAngebotAntwort?.(angebot.angebotId, "annehmen");
  else if (art === "angebot-ablehnen" && angebot) buchung = wege.onAngebotAntwort?.(angebot.angebotId, "ablehnen");
  else if (art === "angebot-gegenfordern" && angebot) buchung = wege.onAngebotAntwort?.(angebot.angebotId, "gegenfordern", angebot.gegenVorschlag);
  else if (art === "angebot-gegen-annehmen" && angebot) buchung = wege.onAngebotAntwort?.(angebot.angebotId, "gegen_annehmen");
  else if (art === "angebot-gegen-ablehnen" && angebot) buchung = wege.onAngebotAntwort?.(angebot.angebotId, "gegen_ablehnen");
  else return null;
  return { buchung, marke };
}

/** Offene Einsatz-Zusage beim Verkaufen mitsagen (nur Hinweis). */
function mitZusageHinweis(aktionen: Aktion[], item: GameInboxItem, gameState?: GameState): Aktion[] {
  if (!gameState || !item.teamId || !item.playerId) return aktionen;
  const hinweis = zusageVerkaufHinweis(gameState, item.teamId, item.playerId);
  if (!hinweis) return aktionen;
  return aktionen.map((a) => (a.art === "angebot-annehmen" || a.art === "auslands-annehmen" ? { ...a, detail: `${a.detail} ${hinweis}`, ...(a.hover ? { hover: `${a.hover} ${hinweis}` } : {}) } : a));
}

export function baueAktionen(eintrag: Pick<PostfachEintrag, "item">, gameState?: GameState): Aktion[] {
  // Ereignis-Briefe haben ihre Antworten im Brief selbst (EreignisBrief).
  if (eintrag.item.source === EREIGNIS_QUELLE) return [];
  const { item } = eintrag;
  if (item.status !== "open") return [];
  const aktionen: Aktion[] = [];
  const wunsch = item.source === "player_training_wish" ? wunschDaten(item) : null;
  // Vor der Wahl (Chris 23.12.) stehen keine Folgen an den Antworten; die kommen danach (`inbox-antwort.ts`).
  if (wunsch && item.playerId) {
    aktionen.push({
      id: "wunsch-erfuellen",
      label: `Auf ${wunsch.wunsch} stellen`,
      detail: "Wunsch erfüllt. Gilt ab diesem Spieltag, jederzeit wieder änderbar.",
      gilt: "Gilt sofort",
      art: "wunsch-erfuellen",
    });
    aktionen.push({
      id: "wunsch-ablehnen",
      label: `Bei ${wunsch.aktuell} bleiben`,
      detail: "Der Wunsch bleibt beim Spieler bestehen, die Meldung wandert nach „Erledigt“.",
      gilt: "Gilt sofort",
      art: "wunsch-ablehnen",
    });
  }
  const kredit = kreditDaten(item);
  if (kredit) {
    const hover = kiKreditAnfrageHover(kredit);
    aktionen.push({
      id: "kredit-annehmen",
      label: `${kiKreditZahl(kredit.betrag)} C verleihen`,
      detail: `${kiKreditProzent(kredit.zins)} Zins, ${kiKreditZahl(kredit.zinsen)} C Zinsen für dich.`,
      folgen: [
        { text: `Zinsen +${kiKreditZahl(kredit.zinsen)} C`, ton: "n" },
        { text: `Kasse −${kiKreditZahl(kredit.betrag)} C`, ton: "n" },
      ],
      gilt: "Gilt sofort",
      hover: hover.annehmen,
      art: "kredit-annehmen",
    });
    aktionen.push({
      id: "kredit-ablehnen",
      label: "Ablehnen",
      detail: `${kredit.kreditnehmer} leiht woanders.`,
      gilt: "Gilt sofort",
      hover: hover.ablehnen,
      art: "kredit-ablehnen",
    });
  }
  const ausland = auslandsDaten(item);
  if (ausland) {
    const hover = auslandsAngebotHover(ausland);
    const erloes = ausland.betrag - ausland.restgehalt - (ausland.vermittlerGebuehr ?? 0);
    aktionen.push({
      id: "auslands-annehmen",
      label: `An ${ausland.klub} verkaufen`,
      detail: `${ausland.gefordert != null ? `Letztes Wort nach deiner Forderung von ${auslandsZahl(ausland.gefordert)} C: ` : ""}${auslandsZahl(ausland.betrag)} C geboten, ${auslandsZahl(erloes)} C bleiben nach ${ausland.vermittlerGebuehr ? "Vermittler-Gebühr" : "Restgehalt"}. Der Wechsel läuft im Fenster zur Saisonmitte.${item.targetParams.kaderWarnung ? ` Achtung: ${item.targetParams.kaderWarnung}` : ""}`,
      folgen: [
        { text: `Kasse +${auslandsZahl(erloes)} C`, ton: "n" },
        { text: `${ausland.spieler} verlässt das Team`, ton: "n" },
      ],
      gilt: "Gilt im Fenster",
      hover: hover.annehmen,
      art: "auslands-annehmen",
    });
    if (ausland.gegenVorschlag) {
      aktionen.push({
        id: "auslands-fordern",
        label: `${auslandsZahl(ausland.gegenVorschlag)} C fordern`,
        detail: "Liegt das in ihrem Rahmen, ist der Wechsel abgemacht. Etwas darüber nennen sie ihr letztes Wort, weit darüber steigen sie aus. Du darfst nur einmal fordern.",
        gilt: "Antwort sofort",
        hover: "Eine Gegenforderung je Angebot. Danach legt der Klub nicht mehr nach.",
        art: "auslands-fordern",
      });
    }
    aktionen.push({
      id: "auslands-ablehnen",
      label: "Ablehnen",
      detail: `${ausland.spieler} bleibt.`,
      gilt: "Gilt sofort",
      hover: hover.ablehnen,
      art: "auslands-ablehnen",
    });
  }
  const angebot = angebotDaten(item);
  const wann = typeof item.targetParams.wann === "string" && item.targetParams.wann ? item.targetParams.wann : "im nächsten Fenster";
  const giltWann = wann === "sofort" ? "Gilt sofort" : wann.startsWith("am Ende") ? "Gilt am Rundenende" : "Gilt im Fenster";
  if (angebot && angebot.rolle === "verkaeufer" && angebot.status === "offen") {
    aktionen.push({
      id: "angebot-annehmen",
      label: `An ${angebot.kaeufer} verkaufen`,
      detail: item.targetParams.vermittler
        ? `${cZahl(angebot.betrag)} C vom Vermittler. ${item.targetParams.gewinnText ?? ""} Der Wechsel läuft ${item.targetParams.wann}.${item.targetParams.kaderWarnung ? ` Achtung: ${item.targetParams.kaderWarnung}` : ""}`
        : `${cZahl(angebot.betrag)} C geboten (Marktwert ${cZahl(angebot.marktwert)} C). Der Wechsel läuft ${wann}, abzüglich Restgehalt.${item.targetParams.kaderWarnung ? ` Achtung: ${item.targetParams.kaderWarnung}` : ""}`,
      folgen: [
        { text: `Kasse +${cZahl(typeof item.targetParams.kassePlus === "number" ? item.targetParams.kassePlus : angebot.betrag)} C ${item.targetParams.geldSofort ? "mit der Einigung" : wann}`, ton: "n" },
        { text: `${angebot.spieler} verlässt das Team`, ton: "n" },
      ],
      gilt: giltWann,
      hover: item.targetParams.geldSofort
        ? `Du nimmst das Angebot zum gebotenen Betrag an, ohne Abschlag. Sobald der Wechsel fest ist, fließt das Geld; der Wechsel läuft ${wann}.`
        : `Du nimmst das Angebot zum gebotenen Betrag an, ohne Abschlag. Der Wechsel läuft ${wann}.`,
      art: "angebot-annehmen",
    });
    // Beim Vermittler laesst sich nur nachverhandeln, wenn der Klub weiss, was er hoechstens zahlt (Regel `verkaufsWege`).
    if (item.targetParams.amTisch === true) aktionen.push(tischAktion(angebot.kaeufer));
    else if (!item.targetParams.vermittler || item.targetParams.verhandelbar) aktionen.push({
      id: "angebot-gegenfordern",
      label: `Gegenforderung ${cZahl(angebot.gegenVorschlag)} C`,
      detail: `${angebot.kaeufer} bekommt deine Forderung und antwortet bis zum nächsten Spieltagsabschluss.`,
      folgen: [{ text: "Der Spieler bleibt, bis es klappt", ton: "n" }],
      gilt: "Gilt sofort",
      hover: item.targetParams.abschlussRegel
        ? "Du verlangst mehr als das Gebot. Nimmt der Käufer an, bestätigst du den Verkauf noch einmal."
        : `Du verlangst mehr als das Gebot. Nimmt der Käufer an, läuft der Wechsel ${wann} zu diesem Preis.`,
      art: "angebot-gegenfordern",
    });
    aktionen.push({
      id: "angebot-ablehnen",
      label: "Ablehnen",
      detail: `${angebot.spieler} bleibt.`,
      gilt: "Gilt sofort",
      hover: item.targetParams.vermittler ? "Du lehnst ab. Der Vermittler sucht weiter, aber nicht mehr bei diesem Klub." : "Du lehnst das Angebot ab. Der Käufer bekommt sein Geld frei.",
      art: "angebot-ablehnen",
    });
  }
  if (angebot && angebot.rolle === "kaeufer" && angebot.status === "gegenforderung" && angebot.gegenBetrag != null) {
    aktionen.push({
      id: "angebot-gegen-annehmen",
      label: `${angebot.gegenText ?? `${cZahl(angebot.gegenBetrag)} C`} zahlen`,
      detail: `${angebot.verkaeufer} verlangt ${angebot.gegenText ?? `${cZahl(angebot.gegenBetrag)} C`} statt ${angebot.gebotText ?? `${cZahl(angebot.betrag)} C`}. Das Geld wird reserviert, ${item.targetParams.abschlussRegel ? "den Wechsel bestätigst du am Ende noch einmal" : `der Wechsel läuft ${wann}`}.`,
      folgen: [{ text: `Reserviert −${cZahl(angebot.gegenBetrag)} C`, ton: "n" }],
      gilt: giltWann,
      hover: "Du nimmst die Gegenforderung an. Das Budget muss reichen.",
      art: "angebot-gegen-annehmen",
    });
    if (item.targetParams.amTisch === true) aktionen.push(tischAktion(angebot.verkaeufer));
    aktionen.push({
      id: "angebot-gegen-ablehnen",
      label: "Ablehnen",
      detail: `${angebot.spieler} bleibt bei ${angebot.verkaeufer}.`,
      folgen: [{ text: "Dein Geld wird frei", ton: "n" }],
      gilt: "Gilt sofort",
      hover: "Du gehst nicht auf die Forderung ein. Das Angebot ist vorbei.",
      art: "angebot-gegen-ablehnen",
    });
  }
  for (const quick of getInboxQuickActions(item)) {
    if (quick.id === "open-lineup" || quick.id === "open-target") {
      aktionen.push({
        id: quick.id,
        label: wunsch ? "Zum Training" : quick.label,
        detail: wunsch ? "Plan, Weg und Belastung im Ganzen ansehen." : quick.detail,
        gilt: "Öffnet Seite",
        art: "oeffne",
        empfohlen: aktionen.length === 0,
      });
    } else if (quick.id === "apply-training-light") {
      aktionen.push({
        id: quick.id,
        label: quick.label,
        detail: quick.detail,
        gilt: "Gilt sofort",
        art: "training-leicht",
        empfohlen: aktionen.length === 0,
      });
    }
  }
  if (item.source === LEIDEN_QUELLE) {
    aktionen.push({
      id: "leiden-aufstellung",
      label: "Aufstellung prüfen",
      detail: "Zur Taktik springen.",
      gilt: "Öffnet Seite",
      art: "oeffne",
      ziel: { ...item, targetView: "lineup", targetParams: { team: item.targetParams.team ?? null, player: item.targetParams.player ?? null } },
    });
  }
  // Verletzung: zusätzlich „Zum Profil“ (Chris 25.12.), hinten angehängt; die empfohlene Option bleibt vorn.
  const verletzung = item.source === "player_health_injury" || (item.source === "ausfall_pflicht" && item.targetParams.art === "verletzung");
  // Bestätigen (Chris, 01.01.: „hält den Spieltag auf, aber ich kann es gar nicht bestätigen“).
  if (item.source === "player_health_injury" && item.status === "open") {
    aktionen.push({ id: "verstanden", label: "Verstanden", detail: "Meldung abhaken; sie hält den Spieltag nicht auf.", gilt: "Gilt sofort", art: "verstanden" });
  }
  if (verletzung && item.playerId) {
    aktionen.push({ id: "zum-profil", label: "Zum Profil", detail: "Verletzung, Werte und Vertrag ansehen.", gilt: "Öffnet Seite", art: "profil" });
  }
  return mitZusageHinweis(aktionen, item, gameState);
}

/* ------------------------------------------------------------------ Kacheln im Brief */
type Kachel = { titel: string; wert: ReactNode; unter: string; hover?: string };

function kachelnFuer(eintrag: PostfachEintrag, gameState: GameState, spieler: Player | null): Kachel[] {
  const { item } = eintrag;
  const moral = spieler ? gameState.playerMoraleState?.find((m) => m.playerId === spieler.id) : null;
  const kredit = kreditDaten(item);
  if (kredit) {
    const hover = kiKreditAnfrageHover(kredit);
    return [
      { titel: "Betrag", wert: `${kiKreditZahl(kredit.betrag)} C`, unter: `${kredit.laufzeit} ${kredit.laufzeit === 1 ? "Saison" : "Saisons"}`, hover: hover.annehmen },
      { titel: "Zins bei dir", wert: kiKreditProzent(kredit.zins), unter: `sonst ${kiKreditProzent(kredit.andererZins)}`, hover: hover.anfrage },
      { titel: "Zinsen für dich", wert: `${kiKreditZahl(kredit.zinsen)} C`, unter: `sonst ${kiKreditZahl(kredit.andereZinsen)} C beim Geber`, hover: hover.anfrage },
    ];
  }
  const ausland = auslandsDaten(item);
  if (ausland) {
    const hover = auslandsAngebotHover(ausland);
    return [
      { titel: "Angebot", wert: `${auslandsZahl(ausland.betrag)} C`, unter: ausland.neuMw != null ? `Marktwert ${auslandsZahl(ausland.neuMw)} C` : `Marktwert ${auslandsZahl(ausland.vk)} C`, hover: hover.angebot },
      { titel: "Gehalt dort", wert: `${auslandsZahl(ausland.gehaltDort)} C`, unter: `bei dir ${auslandsZahl(ausland.gehaltJetzt)} C`, hover: hover.gehalt },
      { titel: ausland.vermittlerGebuehr ? "Nach Gebühr" : "Nach Restgehalt", wert: `${auslandsZahl(ausland.betrag - ausland.restgehalt - (ausland.vermittlerGebuehr ?? 0))} C`, unter: ausland.kontinent, hover: hover.annehmen },
    ];
  }
  const angebotK = angebotDaten(item);
  if (angebotK) {
    return [
      { titel: "Gebot", wert: `${cZahl(angebotK.betrag)} C`, unter: angebotK.rolle === "verkaeufer" ? `von ${angebotK.kaeufer}` : `an ${angebotK.verkaeufer}` },
      { titel: angebotK.gegenBetrag != null ? "Gegenforderung" : "Marktwert", wert: `${cZahl(angebotK.gegenBetrag ?? angebotK.marktwert)} C`, unter: angebotK.gegenBetrag != null ? `Marktwert ${cZahl(angebotK.marktwert)} C` : "heute" },
      { titel: "Stand", wert: angebotK.status === "offen" ? "wartet" : angebotK.status === "gegenforderung" ? "Gegenforderung" : angebotK.status, unter: typeof item.targetParams.wann === "string" && item.targetParams.wann ? `Wechsel ${item.targetParams.wann}` : "Wechsel im Fenster" },
    ];
  }
  if (item.source === "player_training_wish" && spieler) {
    const daten = wunschDaten(item);
    return [
      {
        titel: "Moral",
        wert: <BcMoralGesicht wert={moral?.morale ?? null} groesse={26} />,
        unter: moral ? moralStufe(moral.morale).wort : "ohne Wert",
      },
      { titel: "Belastung", wert: Math.round(spieler.fatigue ?? 0), unter: "Gesamt aus Spielen und Training" },
      { titel: "Training jetzt", wert: spieler.trainingMode ?? daten?.aktuell ?? "mittel", unter: daten ? `Wunsch: ${daten.wunsch}` : "" },
    ];
  }
  if (item.source === "player_health_injury" && spieler && item.teamId) {
    const sicht = getPlayerAvailabilityView(gameState, spieler.id, item.teamId, gameState.matchdayState.matchdayId);
    const index = gameState.season.matchdayIds?.findIndex((id) => id === sicht.injuryUntilMatchday) ?? -1;
    const angabe = verletzungsAngabeFuer(gameState, spieler.id);
    const diagnoseKachel = angabe ? [{ titel: "Diagnose", wert: angabe.diagnose, unter: `${angabe.schwereName} · ${angabe.ursacheText}` }] : [];
    if (istSportinvalide(gameState, spieler.id)) return [...diagnoseKachel, { titel: "Karriere", wert: "beendet", unter: "Vertrag endet mit der Saison" }];
    return [
      ...diagnoseKachel,
      angabe
        ? { titel: "Wieder einsetzbar", wert: angabe.zurueckText ?? "nächste Saison", unter: angabe.restText }
        : { titel: "Fehlt bis", wert: index >= 0 ? `Spieltag ${index + 1}` : "offen", unter: "einsatzbereit danach" },
      { titel: "Risiko beim Einsatz", wert: sicht.injuryRiskLastRoll ? `${sicht.injuryRiskLastRoll.riskPercent} %` : "—", unter: "letzter Wurf" },
      { titel: "Belastung", wert: Math.round(sicht.fatigue), unter: "Gesamt aus Spielen und Training" },
    ];
  }
  if (item.source === "ausfall_pflicht") {
    const p = item.targetParams;
    const art = p.art === "sperre" ? "sperre" : "verletzung";
    const tage = typeof p.spieltage === "number" ? p.spieltage : 1;
    const karriereAus = art === "verletzung" && istSportinvalide(gameState, item.playerId);
    return [
      {
        titel: art === "sperre" ? "Grund" : typeof p.details === "string" ? "Diagnose" : "Ursache",
        wert: typeof p.grund === "string" ? p.grund : "—",
        unter: art === "sperre" ? "Schiedsrichter" : typeof p.details === "string" ? p.details : "Teamarzt",
      },
      ...(karriereAus ? [{ titel: "Karriere", wert: "beendet", unter: "Vertrag endet mit der Saison" }] : [
      { titel: "Fällt aus", wert: typeof p.dauerText === "string" ? p.dauerText : tage === 1 ? "1 Spieltag" : `${tage} Spieltage`, unter: "nicht einsetzbar" },
      { titel: "Wieder einsetzbar", wert: typeof p.zurueck === "string" ? p.zurueck : "nächste Saison", unter: art === "sperre" ? "Gesperrt, nicht verletzt" : "danach einsatzbereit" },
      ]),
    ];
  }
  if (item.source === VERLETZUNGS_SCHADEN_QUELLE && spieler) {
    const schaden = verletzungsSchaedenFuer(gameState, spieler.id, item.teamId).find((s) => item.itemId.includes(`:${s.id}:`));
    if (schaden) {
      const namen = schaden.attribute.map((a) => a.name).join(" · ");
      return [
        { titel: "Verloren", wert: `−${punkteZahl(schaden.verloren)}`, unter: namen },
        { titel: "Kommt zurück", wert: `+${punkteZahl(schaden.kommtZurueck)}`, unter: schaden.stand },
        { titel: "Bleibt verloren", wert: `−${punkteZahl(schaden.bleibt)}`, unter: "Attributpunkte" },
      ];
    }
  }
  if (item.source === LEIDEN_QUELLE && spieler) {
    const ansicht = leidenAnsichtFuer(gameState, spieler.id, item.teamId);
    if (ansicht.art === "bekannt") {
      return ansicht.eintraege.slice(0, 3).map((e) => ({
        titel: e.name,
        wert: <LeidenIcon id={e.id} groesse={30} hover={false} />,
        unter: [e.attribute, e.folgen].filter(Boolean).join(" · ") || (e.zusatz ?? ""),
      }));
    }
  }
  if (item.source === "moral_gekippt" && spieler && moral?.vorher) {
    return [
      { titel: "Moral jetzt", wert: <BcMoralGesicht wert={moral.morale} groesse={26} />, unter: moralStufe(moral.morale).wort },
      { titel: "Moral vorher", wert: <BcMoralGesicht wert={moral.vorher.morale} groesse={26} />, unter: moralStufe(moral.vorher.morale).wort },
      { titel: "Belastung", wert: Math.round(spieler.fatigue ?? 0), unter: "Gesamt aus Spielen und Training" },
    ];
  }
  if (item.source === "vorstand_freigabe" && item.teamId) {
    const freigabe = resolveVorstandFreigabe(gameState, item.teamId);
    const naechste = [...vorstandStufenFuer(gameState)].reverse().find((s) => s.abVertrauen > (freigabe.vertrauen ?? 0));
    return [
      { titel: "Freigabe", wert: `${Math.round(freigabe.anteil * 100)} %`, unter: "vom verfügbaren Budget" },
      { titel: "Vertrauen", wert: freigabe.vertrauen == null ? "—" : (Math.round(freigabe.vertrauen * 10) / 10).toString().replace(".", ","), unter: "1 bis 10" },
      { titel: "Nächste Stufe", wert: naechste ? `ab ${String(naechste.abVertrauen).replace(".", ",")}` : "erreicht", unter: naechste ? `${Math.round(naechste.anteil * 100)} % frei` : "" },
    ];
  }
  return [];
}

/* ------------------------------------------------------------------ Komponente */
export default function PostfachModern({
  gameState,
  items,
  aktivesTeamId,
  onWaehleTeam,
  onGelesen,
  onTrainingModus,
  onStatus,
  onEreignisAntwort,
  onKreditAntwort,
  onAuslandsAntwort,
  onAngebotAntwort,
  abschluss,
  onOeffne,
  onOpenPlayer,
  onOpenTeam,
  onFertig,
  schreibgeschuetzt = false,
}: PostfachModernProps) {
  // Nach „Zurück“ (etwa aus dem Spielerprofil) steht das Postfach wieder so da, wie man es verlassen hat.
  const [ordner, setOrdner] = useSeitenStand<PostfachOrdner>("postfach:ordner", "post");
  const [absender, setAbsender] = useSeitenStand<PostfachAbsenderId | "alle">("postfach:absender", "alle");
  const [sortierung, setSortierung] = useSeitenStand<PostfachSortierung>("postfach:sortierung", "dring");
  const [nurUngelesen, setNurUngelesen] = useSeitenStand("postfach:nurUngelesen", false);
  const [kachel, setKachel] = useState<{ art: PostfachKachel; ids: ReadonlySet<string> } | null>(null);
  const [gewaehlt, setGewaehlt] = useSeitenStand<string | null>("postfach:gewaehlt", postfachWunsch);
  // Kam man über „Im Postfach bestätigen“, muss die Meldung auch sichtbar sein, egal welcher Ordner zuletzt offen war.
  useEffect(() => {
    if (!postfachWunsch()) return;
    setGewaehlt(postfachWunsch());
    setOrdner("post");
    setAbsender("alle");
    setNurUngelesen(false);
    setKachel(null);
    vergissPostfachWunsch();
  }, [setGewaehlt, setOrdner, setAbsender, setNurUngelesen]);
  const [beantwortet, setBeantwortet] = useState<{ eintrag: PostfachEintrag; antwort: Antwort; ansicht: string; wartet: boolean } | null>(null);
  // Was der Manager selbst auf „ungelesen“ gestellt hat, liest das Öffnen nicht gleich wieder weg.
  const [absichtlichUngelesen, setAbsichtlichUngelesen] = useState<ReadonlySet<string>>(() => new Set());

  const settingsMap = useMemo(
    () => buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings),
    [gameState.teams, gameState.seasonState.teamControlSettings],
  );
  const besitzer = inboxBesitzerFuerTeam(gameState, aktivesTeamId);
  const gelesen = useMemo(() => gelesenIdsFuer(gameState, besitzer), [gameState, besitzer]);
  const aktivesTeam = gameState.teams.find((team) => team.teamId === aktivesTeamId) ?? null;
  const settings = settingsMap[aktivesTeamId] ?? null;

  const eigeneTeams: Team[] = useMemo(
    () => gameState.teams.filter((team) => settingsMap[team.teamId]?.controlMode === "manual" && settingsMap[team.teamId]?.ownerId === besitzer),
    [gameState.teams, settingsMap, besitzer],
  );

  const teamItems = useMemo(() => {
    const eigene = items.filter((item) => meldungGehoertZuTeam(item, aktivesTeamId));
    return [...eigene, ...erfuellteWunschBriefe(gameState, aktivesTeamId, gelesen, eigene)];
  }, [items, aktivesTeamId, gameState, gelesen]);
  const hindernisse = useAuslandsHindernisse(gameState, teamItems);
  const modell = useMemo(
    () =>
      baueModell({
        items: teamItems,
        gelesen,
        settings,
        ordner,
        absender,
        sortierung,
        nurUngelesen,
        nurIds: kachel?.ids ?? null,
        spielerName: (id) => gameState.players.find((player) => player.id === id)?.name,
      }),
    [teamItems, gelesen, settings, ordner, absender, sortierung, nurUngelesen, kachel, gameState.players],
  );
  const checkliste = useMemo(() => baueChecklisteFuerTeam(items, aktivesTeamId), [items, aktivesTeamId]);
  const tisch = useMemo(() => baueTischGaeste(gameState, besitzer, settingsMap), [gameState, besitzer, settingsMap]);

  // Nach der Antwort bleibt der Brief stehen, auch wenn er die Liste verlässt, bis man etwas anderes wählt.
  const ansicht = `${gewaehlt}|${ordner}|${absender}|${aktivesTeamId}`;
  const gehalten = beantwortet && beantwortet.ansicht === ansicht ? beantwortet : null;
  const stehtNoch = gehalten ? teamItems.find((item) => briefSchluessel(item) === briefSchluessel(gehalten.eintrag.item)) : undefined;
  const gewaehlterEintrag: PostfachEintrag | null = gehalten
    ? { ...gehalten.eintrag, item: stehtNoch ?? gehalten.eintrag.item, ungelesen: false, mitglieder: undefined }
    : modell.alle.find((eintrag) => eintrag.item.itemId === gewaehlt) ?? modell.alle[0] ?? null;
  const gewaehlteId = gewaehlterEintrag?.item.itemId ?? null;

  // Ereignis-Briefe: offene Pflicht-Briefe stehen rot ganz oben; der gewaehlte Brief kommt direkt aus dem Ereignisbuch.
  const pflichtOffen = teamItems.filter((item) => item.source === EREIGNIS_QUELLE && item.status === "open" && item.severity === "critical" && item.targetParams.rot !== true);
  const pflichtEintraege = modell.haelt.filter(istPflichtBrief);
  const ereignisEintrag =
    gewaehlterEintrag?.item.source === EREIGNIS_QUELLE
      ? ereignisEintraege(gameState).find((e) => e.id === gewaehlterEintrag.item.targetParams.eintragId) ?? null
      : null;
  const halbserie = useMemo(() => {
    if (!gameState.seasonState.ereignisBuch || !ereignisseAktivFuer(gameState)) return null;
    const laenge = gameState.season.matchdayIds?.length || 20;
    const haelfte = halbserieVon(aktuellerSpieltag(gameState), laenge);
    const saison = aktuelleSaisonId(gameState);
    const eigene = ereignisEintraege(gameState).filter((e) => e.teamId === aktivesTeamId && e.seasonId === saison && !e.nachtrag && halbserieVon(e.spieltag, laenge) === haelfte);
    return (
      [
        ["spieler", "Spieler"],
        ["team", "Team"],
        ["liga", "Liga"],
        ...(menschenTeilAktiv(gameState, "kabine") || menschenTeilAktiv(gameState, "kabine-paare") ? ([["kabine", "Kabine"]] as const) : []),
      ] as const
    ).map(([platz, label]) => ({ label, zahl: eigene.filter((e) => e.platz === platz).length }));
  }, [gameState, aktivesTeamId]);

  // In diesem Besuch schon gezeigte Meldungen: „Nächste“ kommt nicht auf sie zurück.
  const [gezeigt, setGezeigt] = useState<ReadonlySet<string>>(() => new Set());
  if (gewaehlteId && !gezeigt.has(gewaehlteId)) setGezeigt(new Set(gezeigt).add(gewaehlteId));

  // Öffnen heißt lesen: die angezeigte Meldung wird (einmal) als gelesen gebucht.
  useEffect(() => {
    if (!gewaehlterEintrag || !gewaehlterEintrag.ungelesen || schreibgeschuetzt) return;
    if (absichtlichUngelesen.has(gewaehlterEintrag.item.itemId)) return;
    onGelesen(aktivesTeamId, kennungenVon(gewaehlterEintrag), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Wechsel der angezeigten Meldung
  }, [gewaehlteId, gewaehlterEintrag?.ungelesen]);

  // Leertaste auf eine rote Pflicht-Meldung (16.12.): das Postfach zeigt genau diese Meldung (Öffnen heißt lesen, dann geht die Leertaste weiter).
  const fokusWunsch = useSyncExternalStore(abonnierePostfachFokus, getPostfachFokus, () => null);
  useEffect(() => {
    if (!fokusWunsch) return;
    const id = nimmPostfachFokus();
    if (!id) return;
    setOrdner("post");
    setAbsender("alle");
    setNurUngelesen(false);
    setGewaehlt(id);
  }, [fokusWunsch]);

  const waehle = useCallback((eintrag: PostfachEintrag) => setGewaehlt(eintrag.item.itemId), []);

  const spielerVon = (item: GameInboxItem): Player | null =>
    item.playerId ? gameState.players.find((player) => player.id === item.playerId) ?? null : null;

  // Vor dem Sprung ins Profil die Meldung festhalten: „Zurück“ landet wieder bei ihr.
  const oeffneProfil = onOpenPlayer
    ? (playerId: string) => {
        if (gewaehlteId) setGewaehlt(gewaehlteId);
        onOpenPlayer(playerId);
      }
    : undefined;

  const fuehreAus = (eintrag: PostfachEintrag, aktion: Aktion) => {
    const { item } = eintrag;
    if (aktion.art === "profil") {
      if (item.playerId) oeffneProfil?.(item.playerId);
      return;
    }
    if (aktion.art === "oeffne") {
      if (aktion.ziel) onOeffne(aktion.ziel);
      else onOeffne(item);
      return;
    }
    if (schreibgeschuetzt) return;
    if (aktion.art === "tisch") {
      const angebotId = angebotDaten(item)?.angebotId;
      if (angebotId) oeffneAngebotsTisch({ angebotId });
      return;
    }
    if (aktion.art === "verstanden") {
      onStatus(item, "done");
      return;
    }
    if (aktion.art === "training-leicht") {
      if (item.playerId) onTrainingModus(item.playerId, "leicht");
      return;
    }
    const art: AntwortArt = aktion.art;
    const wunsch = wunschDaten(item);
    const gebucht = bucheAntwort(item, art, aktivesTeamId, { onTrainingModus, onStatus, onKreditAntwort, onAuslandsAntwort, onAngebotAntwort });
    if (!gebucht) return;
    const { buchung, marke } = gebucht;

    const halt = { eintrag, antwort: { art, ...(wunsch ? { vorher: wunsch.aktuell } : {}) }, ansicht: `${item.itemId}|${ordner}|${absender}|${aktivesTeamId}`, wartet: Boolean(buchung) };
    setGewaehlt(item.itemId);
    setBeantwortet(halt);
    if (!buchung) return;
    void buchung.then((ergebnis) => {
      if (!ergebnis.ok) {
        setBeantwortet((alt) => (alt === halt ? null : alt));
        return;
      }
      if (marke) onGelesen(marke.teamId, [marke.id], true);
      setBeantwortet((alt) => (alt === halt ? { ...halt, wartet: false } : alt));
    });
  };

  // „Nächste“: nur offene Pflichtaufgaben und Ungelesenes, in der Reihenfolge der Bahnen. Ist nichts mehr da, führt „Fertig“ zurück ins Spiel.
  const naechsteId = naechsteMeldung(
    [...modell.haelt, ...modell.vorher, ...modell.blick, ...modell.bericht].map((eintrag) => ({
      id: eintrag.item.itemId,
      ungelesen: eintrag.ungelesen,
      pflicht: eintrag.item.status === "open" && (eintrag.haelt || istPflichtBrief(eintrag)),
    })),
    gewaehlteId,
    new Set([...gezeigt, ...absichtlichUngelesen]),
  );
  const fertig = naechsteId == null && onFertig != null;
  const naechste = () => {
    setBeantwortet(null);
    if (naechsteId) setGewaehlt(naechsteId);
    else onFertig?.();
  };

  const alleInfoGelesen = () => {
    const ids = [...modell.blick, ...modell.bericht].filter((eintrag) => eintrag.ungelesen).flatMap(kennungenVon);
    if (ids.length > 0) onGelesen(aktivesTeamId, ids, true);
  };

  const teamUngelesen = (teamId: string) => zaehleUngelesen(items.filter((item) => meldungGehoertZuTeam(item, teamId)), gelesen);

  const tastatur = (event: KeyboardEvent<HTMLDivElement>, eintrag: PostfachEintrag) => {
    // Enter auf der schon gewählten Zeile öffnet das Ziel (Tastensteuerung unten); sonst wählt jede Taste die Zeile.
    if (event.key === "Enter" && eintrag.item.itemId === gewaehlteId) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      waehle(eintrag);
    }
  };

  // Tasten (20.12.): ↑/↓ oder K/J durch die Meldungen in der Reihenfolge der Bahnen, Enter öffnet das Ziel, U schaltet gelesen/ungelesen.
  const sichtbareReihenfolge = [...modell.haelt, ...modell.vorher, ...modell.blick, ...modell.bericht];
  const tastenStand = useRef<{ reihenfolge: PostfachEintrag[]; gewaehlteId: string | null; oeffne: () => void; ungelesen: () => void } | null>(null);
  tastenStand.current = {
    reihenfolge: sichtbareReihenfolge,
    gewaehlteId,
    oeffne: () => {
      if (!gewaehlterEintrag) return;
      const erste = baueAktionen(gewaehlterEintrag).find((aktion) => aktion.art === "oeffne");
      if (erste) fuehreAus(gewaehlterEintrag, erste);
    },
    ungelesen: () => {
      if (!gewaehlterEintrag || schreibgeschuetzt) return;
      const id = gewaehlterEintrag.item.itemId;
      const jetztUngelesen = gewaehlterEintrag.ungelesen;
      setAbsichtlichUngelesen((alt) => {
        const neu = new Set(alt);
        if (jetztUngelesen) neu.delete(id);
        else neu.add(id);
        return neu;
      });
      onGelesen(aktivesTeamId, kennungenVon(gewaehlterEintrag), jetztUngelesen);
    },
  };
  useEffect(() => {
    const beiTaste = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const stand = tastenStand.current;
      if (!stand) return;
      const ziel = event.target instanceof HTMLElement ? event.target : null;
      const knopf = ziel?.closest("button, a, [role=button]") ?? null;
      const aktion = entscheidePostfachTaste(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          repeat: event.repeat,
          targetTag: ziel?.tagName ?? null,
          targetEditierbar: Boolean(ziel?.isContentEditable),
          // Die Meldungszeile ist zwar ein role=button, gilt hier aber als Liste, nicht als Knopf.
          targetIstKnopf: Boolean(knopf) && !knopf?.hasAttribute("data-meldung-id"),
          dialogOffen: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
        },
        stand.reihenfolge.map((eintrag) => eintrag.item.itemId),
        stand.gewaehlteId,
      );
      if (!aktion) return;
      event.preventDefault();
      if (aktion.art === "auswahl") {
        setGewaehlt(aktion.id);
        window.requestAnimationFrame(() => {
          const zeileEl = document.querySelector<HTMLElement>(`[data-meldung-id="${CSS.escape(aktion.id)}"]`);
          zeileEl?.scrollIntoView?.({ block: "nearest" });
          // Der Fokus folgt der Auswahl, damit ein späteres Enter nicht eine alte Zeile trifft.
          if (document.activeElement?.hasAttribute("data-meldung-id")) zeileEl?.focus({ preventScroll: true });
        });
      } else if (aktion.art === "oeffne") stand.oeffne();
      else stand.ungelesen();
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, []);

  const { zaehler } = modell;

  // Klick auf eine Kennzahl: nur diese Briefe, ein zweiter Klick zeigt wieder alles.
  const waehleKachel = (art: PostfachKachel) => {
    setOrdner("post");
    setAbsender("alle");
    setBeantwortet(null);
    setGewaehlt(null);
    if (kachel?.art === art) return setKachel(null);
    // Die Auswahl steht beim Klick fest: Öffnen liest einen Brief, er soll dabei nicht aus der Liste fallen.
    const alle = baueModell({ items: teamItems, gelesen, settings, ordner: "post", absender: "alle", sortierung, nurUngelesen: false, spielerName: (id) => gameState.players.find((p) => p.id === id)?.name }).alle;
    setKachel({ art, ids: new Set(alle.filter((e) => passtZurKachel(e, art)).map((e) => e.item.itemId)) });
  };
  const kennzahl = (art: PostfachKachel, angaben: Parameters<typeof zahlKachel>[0]): SeitenKachel => ({ ...zahlKachel(angaben), onKlick: () => waehleKachel(art), klasse: kachel?.art === art ? "ibx-kz-an" : undefined });

  return (
    <div className="bc ibx" data-testid="postfach" data-ordner={ordner} data-team={aktivesTeamId}>
      <FoundationSeitenKennzahlen
        testId="postfach-band"
        kacheln={[
          kennzahl("ungelesen", { id: "ungelesen", titel: "Ungelesen", wert: zaehler.ungelesen, klein: "Meldungen", erklaerung: "Meldungen, die du noch nicht geöffnet hast.", testid: "postfach-zahl-ungelesen" }),
          ...(pflichtOffen.length > 0
            ? [zahlKachel({ id: "pflicht", titel: "Pflicht", wert: pflichtOffen.length, klein: "offen", erklaerung: "Pflicht-Meldungen (Verletzung oder Sperre), die noch offen sind.", ton: "warn", testid: "postfach-zahl-pflicht" })]
            : []),
          kennzahl("handeln", { id: "handeln", titel: "Handeln", wert: zaehler.handeln, klein: "zu entscheiden", erklaerung: "Meldungen, die eine Entscheidung von dir wollen.", ton: "acht", testid: "postfach-zahl-handeln" }),
          kennzahl("haelt", { id: "haelt", titel: "Hält auf", wert: zaehler.haelt, klein: "den Spieltag", erklaerung: "Meldungen, die „Weiter“ sperren, bis du sie erledigt hast.", ton: zaehler.haelt > 0 ? "warn" : undefined, testid: "postfach-zahl-haelt" }),
          kennzahl("info", { id: "info", titel: "Info", wert: zaehler.info, klein: "zur Kenntnis", erklaerung: "Meldungen, bei denen du nichts tun musst.", testid: "postfach-zahl-info" }),
          // SCHICKSALSTAGE: die laufende Wirkung, aus denselben Funktionen wie die Hebel.
          ...schicksalAnzeigen(gameState, aktivesTeamId).map((a) => zahlKachel({ id: a.id, titel: a.titel, wert: a.wert, klein: a.klein, erklaerung: a.erklaerung, ton: "warn", testid: "postfach-zahl-schicksal" })),
        ]}
      />

      {/* ---------------- Postfach (links) */}
      <section className="ibx-pan" aria-label="Postfach" {...tastenBereich()}>
        <header className="ibx-pk">
          <h2>Postfach</h2>
          <span className="ibx-sp" />
          {kachel ? (
            <button type="button" className="ibx-alle" onClick={() => setKachel(null)} data-testid="postfach-kachel-filter">
              Nur {{ ungelesen: "Ungelesen", handeln: "Handeln", haelt: "Hält auf", info: "Info" }[kachel.art]} ✕
            </button>
          ) : null}
          {kachel ? null : zaehler.ungelesen > 0 ? <span className="ibx-zz ibx-w">{zaehler.ungelesen} ungelesen</span> : <span className="ibx-zz">alles gelesen</span>}
        </header>
        <div className="ibx-pb ibx-sc">
          <button type="button" className={`ibx-fl${ordner === "post" ? " ibx-an" : ""}`} onClick={() => setOrdner("post")} data-testid="postfach-ordner-post">
            <Sym name="post" />
            Posteingang
            {zaehler.ungelesen > 0 ? <u>{zaehler.ungelesen}</u> : null}
            <b className="ibx-t">{zaehler.posteingang}</b>
          </button>
          {pflichtOffen.length > 0 ? (
            <button
              type="button"
              className="ibx-fl ibx-ev-ordner"
              onClick={() => {
                setOrdner("post");
                setAbsender("alle");
                setNurUngelesen(false);
                setGewaehlt(pflichtOffen[0]!.itemId);
              }}
              data-testid="postfach-ordner-pflicht"
            >
              <Sym name="warn" />
              Pflicht
              <b className="ibx-t">{pflichtOffen.length}</b>
            </button>
          ) : null}
          <button
            type="button"
            className={`ibx-fl${ordner === "erledigt" ? " ibx-an" : ""}${zaehler.erledigt === 0 ? " ibx-null" : ""}`}
            onClick={() => setOrdner("erledigt")}
            data-testid="postfach-ordner-erledigt"
          >
            <Sym name="haken" />
            Erledigt
            <b className="ibx-t">{zaehler.erledigt}</b>
          </button>

          <div className="ibx-ab">
            <b>Absender</b>
          </div>
          <button type="button" className={`ibx-abs${absender === "alle" ? " ibx-an" : ""}`} onClick={() => setAbsender("alle")} data-testid="postfach-absender-alle">
            <Sym name="post" />
            Alle
            <b className="ibx-t">{Object.values(modell.jeAbsender).reduce((summe, n) => summe + n, 0)}</b>
          </button>
          {POSTFACH_ABSENDER.filter((eintrag) => modell.jeAbsender[eintrag.id] > 0 || absender === eintrag.id).map((eintrag) => (
            <button
              key={eintrag.id}
              type="button"
              className={`ibx-abs${absender === eintrag.id ? " ibx-an" : ""}${modell.jeAbsender[eintrag.id] === 0 ? " ibx-null" : ""}`}
              onClick={() => setAbsender(eintrag.id)}
              data-testid={`postfach-absender-${eintrag.id}`}
            >
              <Sym name={ABSENDER_SYMBOL[eintrag.id]} />
              {eintrag.label}
              <b className="ibx-t">{modell.jeAbsender[eintrag.id]}</b>
            </button>
          ))}

          <div className="ibx-ab">
            <b>Sortieren</b>
          </div>
          <div className="ibx-seg" role="group" aria-label="Sortierung">
            {(
              [
                ["dring", "Dringend"],
                ["neu", "Neueste"],
                ["absender", "Absender"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={sortierung === id ? "ibx-an" : undefined} aria-pressed={sortierung === id} onClick={() => setSortierung(id)} data-testid={`postfach-sort-${id}`}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="ibx-zeile" onClick={() => setNurUngelesen((wert) => !wert)} aria-pressed={nurUngelesen} data-testid="postfach-nur-ungelesen">
            <span>Nur ungelesene</span>
            <i className={`ibx-sw${nurUngelesen ? " ibx-an" : ""}`} aria-hidden="true" />
          </button>

          <div className="ibx-ab">
            <b>Meine Teams</b>
            <span>{eigeneTeams.length > 1 ? "je Team ein Postfach" : ""}</span>
          </div>
          <div className="ibx-tms">
            {eigeneTeams.map((team) => (
              <button
                key={team.teamId}
                type="button"
                className={`ibx-tm${team.teamId === aktivesTeamId ? " ibx-an" : ""}`}
                onClick={() => onWaehleTeam(team.teamId)}
                data-testid={`postfach-team-${team.teamId}`}
              >
                <TeamLogo team={team} />
                <span>
                  <b>{team.name}</b>
                  <small>{teamUngelesen(team.teamId)} ungelesen</small>
                </span>
                <strong className="ibx-t">{teamUngelesen(team.teamId)}</strong>
              </button>
            ))}
          </div>

          {halbserie ? (
            <>
              <div className="ibx-ab">
                <b>Briefe dieser Halbserie</b>
              </div>
              <div className="ibx-ev-halb" data-testid="postfach-ereignis-takt">
                {halbserie.map((z) => (
                  <Fragment key={z.label}>
                    <span>{z.label}</span>
                    <b className="ibx-t">{z.zahl} von 1</b>
                  </Fragment>
                ))}
                <small>Höchstens ein neuer Brief je Spieltag und zwei offene. Jedes Team bekommt gleich viele{halbserie.length > 3 ? ", Kabinen-Briefe nur mit Anlass" : ""}.{menschenTeilAktiv(gameState, "endspurt") ? " In den letzten Spieltagen kommen Briefe nur mit Anlass dazu." : ""}</small>
              </div>
            </>
          ) : null}

          {checkliste.length > 0 ? (
            <>
              <div className="ibx-ab">
                <b>Spieltag</b>
                <span>
                  {checkliste.filter((zeile) => zeile.ok).length} von {checkliste.length} bereit
                </span>
              </div>
              {checkliste.map((zeile) => (
                <div key={zeile.id} className={`ibx-ck${zeile.ok ? " ibx-ok" : ""}`} data-testid="postfach-checkliste-zeile">
                  <i>{zeile.ok ? "✓" : ""}</i>
                  {zeile.label}
                </div>
              ))}
            </>
          ) : null}

          {tisch.length > 0 ? (
            <div className="ibx-tisch">
              <div className="ibx-ab">
                <b>Am Tisch</b>
                <span>eigene Postfächer</span>
              </div>
              <div className="ibx-tms">
                {tisch.map((gast) => (
                  <div key={gast.ownerId} className="ibx-tm ibx-fremd" data-testid="postfach-tisch-gast">
                    <span className={`ibx-mn ${gast.ownerId.startsWith("ramona") ? "ibx-r" : "ibx-f"}`}>{gast.name.slice(0, 1).toUpperCase()}</span>
                    <span>
                      <b>{gast.name}</b>
                      <small>
                        {gast.teamName} · {gast.stufe}
                      </small>
                    </span>
                    <Sym name="schloss" />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* ---------------- Handeln */}
      <section className="ibx-pan ibx-bahn ibx-act" aria-label="Handeln" data-testid="postfach-bahn-handeln" {...tastenListe('[data-testid="postfach-meldung"]', { eigenesEnter: true })}>
        <header className="ibx-pk">
          <span className="ibx-bi">
            <Sym name="warn" />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2 title="Was kostet dich etwas, wenn du es liegen lässt?">Handeln</h2>
          </div>
          <span className="ibx-sp" />
          <span className={`ibx-zz${modell.haelt.length + modell.vorher.length > 0 && ordner === "post" ? " ibx-w" : ""}`}>{modell.haelt.length + modell.vorher.length}</span>
        </header>
        <div className="ibx-pb ibx-sc">
          {pflichtEintraege.length > 0 ? (
            <div data-testid="postfach-pflicht-abschnitt" style={{ display: "contents" }}>
              <Abschnitt titel="Pflicht – erst abhandeln, dann geht es weiter" zahl={pflichtEintraege.length} />
              {pflichtEintraege.map((eintrag) => zeile(eintrag))}
            </div>
          ) : null}
          {modell.haelt.length > pflichtEintraege.length ? (
            <>
              <Abschnitt titel="Hält den Spieltag auf" zahl={modell.haelt.length - pflichtEintraege.length} />
              {modell.haelt.filter((eintrag) => !istPflichtBrief(eintrag)).map((eintrag) => zeile(eintrag))}
            </>
          ) : null}
          {modell.vorher.length > 0 ? (
            <>
              <Abschnitt titel="Vor dem Spieltag entscheiden" zahl={modell.vorher.length} />
              {modell.vorher.map((eintrag) => zeile(eintrag))}
            </>
          ) : null}
          {modell.haelt.length + modell.vorher.length === 0 ? (
            <div className="ibx-leer" data-testid="postfach-handeln-leer">
              <svg className="ibx-i" viewBox="0 0 24 24" aria-hidden="true" style={{ fontSize: "2.6em" }}>
                <path d="M5 12l5 5 9-10" />
              </svg>
              <b>{ordner === "post" ? "Nichts offen — du bist durch." : "Hier liegt nichts Erledigtes."}</b>
              {ordner === "post" ? "Was den Spieltag aufhält oder vorher entschieden werden will, steht hier." : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* ---------------- Info */}
      <section className="ibx-pan ibx-bahn ibx-inf" aria-label="Info" data-testid="postfach-bahn-info" {...tastenListe('[data-testid="postfach-meldung"]', { eigenesEnter: true })}>
        <header className="ibx-pk">
          <span className="ibx-bi">
            <Sym name="auge" />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2 title="Was wird bald wichtig, und was ist passiert?">Info</h2>
          </div>
          <span className="ibx-sp" />
          <span className="ibx-zz">{modell.blick.length + modell.bericht.length}</span>
          <button type="button" className="ibx-alle" onClick={alleInfoGelesen} disabled={schreibgeschuetzt || [...modell.blick, ...modell.bericht].every((e) => !e.ungelesen)} data-testid="postfach-alle-gelesen">
            Alle gelesen
          </button>
        </header>
        <div className="ibx-pb ibx-sc">
          {modell.blick.length > 0 ? (
            <>
              <Abschnitt titel="Im Blick behalten" zahl={modell.blick.length} />
              {modell.blick.map((eintrag) => zeile(eintrag))}
            </>
          ) : null}
          {modell.bericht.length > 0 ? (
            <>
              <Abschnitt titel="Berichte & Momente" zahl={modell.bericht.length} />
              {modell.bericht.map((eintrag) => zeile(eintrag))}
            </>
          ) : null}
          {modell.blick.length + modell.bericht.length === 0 ? (
            <div className="ibx-leer">
              <b>Nichts am Horizont.</b>
              Nach dem nächsten Spieltag steht hier, was passiert ist.
            </div>
          ) : null}
        </div>
      </section>

      {/* ---------------- Brief */}
      <section className="ibx-pan" aria-label="Brief" data-testid="postfach-brief" {...tastenBereich()}>
        {gewaehlterEintrag && ereignisEintrag ? (
          <EreignisBrief
            eintrag={ereignisEintrag}
            gameState={gameState}
            spieler={spielerVon(gewaehlterEintrag.item)}
            team={aktivesTeam}
            portrait={portraitVon(spielerVon(gewaehlterEintrag.item))}
            symbol={<Sym name={ABSENDER_SYMBOL[gewaehlterEintrag.absender]} />}
            zeit={meldungsZeit(gewaehlterEintrag.item, gameState)}
            schreibgeschuetzt={schreibgeschuetzt}
            onAntwort={(eintragId, optionId) => {
              setGewaehlt(gewaehlterEintrag.item.itemId);
              return onEreignisAntwort?.(eintragId, optionId);
            }}
            onOpenPlayer={oeffneProfil}
            onOpenTeam={onOpenTeam}
            onOeffneAnsicht={(ansicht) => onOeffne({ ...gewaehlterEintrag.item, targetView: ansicht, playerId: null, targetParams: { team: gewaehlterEintrag.item.teamId ?? null } })}
            fuss={
              <footer className="ibx-fuss2">
                <span className="ibx-sp" />
                <span className="ibx-tasten" title="Tasten im Postfach">
                  <kbd>↑</kbd>
                  <kbd>↓</kbd> Meldung
                </span>
                <button type="button" className="ibx-kn ibx-gold" onClick={naechste} data-testid="postfach-brief-naechste">
                  {fertig ? "Fertig" : "Nächste"}
                  <Sym name={fertig ? "haken" : "rechts"} />
                </button>
              </footer>
            }
          />
        ) : gewaehlterEintrag ? (
          <Brief
            eintrag={gewaehlterEintrag}
            gameState={gameState}
            spieler={spielerVon(gewaehlterEintrag.item)}
            team={aktivesTeam}
            schreibgeschuetzt={schreibgeschuetzt}
            abschluss={abschluss}
            antwort={gehalten?.antwort ?? antwortAusMarken(gelesen, gewaehlterEintrag.item)}
            geradeBeantwortet={Boolean(gehalten)}
            wartet={gehalten?.wartet ?? false}
            hindernis={hindernisFuer(hindernisse, gewaehlterEintrag.item)}
            onAktion={(aktion) => fuehreAus(gewaehlterEintrag, aktion)}
            onMitgliedAktion={fuehreAus}
            onOpenPlayer={oeffneProfil}
            onOpenTeam={onOpenTeam}
            onUngelesen={() => {
              const id = gewaehlterEintrag.item.itemId;
              const jetztUngelesen = gewaehlterEintrag.ungelesen;
              setAbsichtlichUngelesen((alt) => {
                const neu = new Set(alt);
                if (jetztUngelesen) neu.delete(id);
                else neu.add(id);
                return neu;
              });
              onGelesen(aktivesTeamId, kennungenVon(gewaehlterEintrag), jetztUngelesen);
            }}
            onWiederOeffnen={() => onStatus(gewaehlterEintrag.item, "open")}
            onNaechste={naechste}
            fertig={fertig}
          />
        ) : (
          <div className="ibx-pb">
            <div className="ibx-leer">
              <b>Kein Brief gewählt</b>
              Wähle links eine Meldung.
            </div>
          </div>
        )}
      </section>
    </div>
  );

  function zeile(eintrag: PostfachEintrag) {
    const { item } = eintrag;
    const spieler = spielerVon(item);
    // Geht das Verkaufen nicht mehr, steht in der Liste kein Knopf, sondern der Grund.
    const hindernis = hindernisFuer(hindernisse, item);
    const erste = hindernis ? null : (baueAktionen(eintrag)[0] ?? null);
    const portrait = spieler ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath) : null;
    const wappen = sponsorWappenDerMeldung(gameState, eintrag);
    const istGewaehlt = item.itemId === gewaehlteId;
    // Chris 22.12.: was unter „Handeln“ offen ist, steht gelb da, nicht wie eine Info (Kritisches bleibt rot).
    const tun = eintrag.bahn === "handeln" && item.status === "open" && item.severity !== "critical";
    const rot = item.status === "open" && item.targetParams.rot === true;
    const schwere = rot || item.severity === "critical" ? "ibx-s-k" : item.severity === "warning" ? "ibx-s-w" : "";
    return (
      <div
        key={item.itemId}
        role="button"
        tabIndex={0}
        className={`ibx-ml${eintrag.ungelesen ? " ibx-neu" : ""}${istGewaehlt ? " ibx-an" : ""}${schwere ? ` ${schwere}` : ""}${tun ? " ibx-tun" : ""}${item.status !== "open" ? " ibx-fertig" : ""}${istPflichtBrief(eintrag) ? " ibx-ev-pflicht" : ""}${rot ? " ibx-rotbrief" : ""}`}
        onClick={() => waehle(eintrag)}
        onKeyDown={(event) => tastatur(event, eintrag)}
        aria-current={istGewaehlt ? "true" : undefined}
        data-testid="postfach-meldung"
        data-meldung-id={item.itemId}
        data-ungelesen={eintrag.ungelesen ? "1" : "0"}
        data-haelt={eintrag.haelt ? "1" : "0"}
        data-quelle={item.source}
      >
        <span className="ibx-pkt" aria-hidden="true" />
        <span className={`ibx-av${spieler ? "" : ""}`}>
          {portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portrait} alt="" loading="lazy" />
          ) : wappen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="sponsor-wappen ibx-wappen" src={wappen} alt="" loading="lazy" data-testid="postfach-sponsor-wappen" />
          ) : (
            <Sym name={ABSENDER_SYMBOL[eintrag.absender]} />
          )}
        </span>
        <span className="ibx-mt">
          <span className="ibx-ko">
            <span className="ibx-wer">{absenderLabel(eintrag.absender)}</span>
            {item.source === EREIGNIS_QUELLE ? (
              <>
                <span className={`ibx-mk ibx-ev-${String(item.targetParams.ebene)}`}>{EREIGNIS_EBENE_WORT[item.targetParams.ebene as keyof typeof EREIGNIS_EBENE_WORT]}</span>
                {istPflichtBrief(eintrag) ? <span className="ibx-mk ibx-halt">Pflicht · sperrt Weiter</span> : null}
              </>
            ) : (
              <span>· {KATEGORIE_WORT[item.category] ?? item.category}</span>
            )}
            {eintrag.haelt && (item.source !== EREIGNIS_QUELLE || rot) ? <span className="ibx-mk ibx-halt">Hält den Spieltag auf</span> : null}
            {!eintrag.haelt && istLesePflicht(item) ? <span className="ibx-mk ibx-krit" data-testid="postfach-pflicht-gelesen">Pflicht-Meldung · gelesen</span> : null}
            {!eintrag.haelt && rot ? <span className="ibx-mk ibx-krit" data-testid="postfach-rot">Braucht dich</span> : null}
            {!eintrag.haelt && !rot && item.severity === "critical" ? <span className="ibx-mk ibx-krit">Kritisch</span> : null}
            {!eintrag.haelt && !rot && item.severity === "warning" && item.source !== EREIGNIS_QUELLE ? <span className="ibx-mk ibx-warn">Warnung</span> : null}
            {eintrag.kiErledigt ? <span className="ibx-mk ibx-neu" data-testid="postfach-ki-marke">KI hat erledigt</span> : null}
            <span className="ibx-zt">{meldungsZeit(item, gameState)}</span>
          </span>
          <b className="ibx-ti">{item.title}</b>
          {item.source === "vorstand_freigabe" ? (
            <small className="ibx-einzeilig" title={anzeigeText(gameState, item.description)}>
              {anzeigeText(gameState, item.description)}
            </small>
          ) : (
            <small>{anzeigeText(gameState, item.description)}</small>
          )}
          {hindernis ? <small data-testid="postfach-meldung-hinfaellig" style={{ color: "#ffd27a" }}>Verkaufen geht nicht mehr.</small> : null}
          {erste && !schreibgeschuetzt ? (
            <button
              type="button"
              className="ibx-go"
              onClick={(event) => {
                event.stopPropagation();
                waehle(eintrag);
                fuehreAus(eintrag, erste);
              }}
              data-testid="postfach-meldung-aktion"
            >
              {erste.label}
              <Sym name="rechts" />
            </button>
          ) : null}
        </span>
      </div>
    );
  }
}

/** Zähler des Postfachs als offizielle Kennzahl-Kachel (zweite Kopfzeile). */
function zahlKachel({ id, titel, wert, klein, erklaerung, ton, testid }: { id: string; titel: string; wert: number | string; klein: string; erklaerung: string; ton?: "acht" | "warn"; testid: string }): SeitenKachel {
  return { id, label: titel, gross: ton ? <span className={`is-${ton}`}>{wert}</span> : wert, klein, titel: erklaerung, warnt: ton === "warn", testId: testid };
}

function Abschnitt({ titel, zahl }: { titel: string; zahl: number }) {
  return (
    <div className="ibx-ug">
      <b>{titel}</b>
      <span>{zahl}</span>
      <i />
    </div>
  );
}

/** Rohe Spieler-IDs in (auch alten, gespeicherten) Meldungstexten zu Namen auflösen. */
function anzeigeText(gameState: GameState, text: string) {
  return meldungstextFuerAnzeige(text, (id) => gameState.players.find((p) => p.id === id)?.name);
}

function TeamLogo({ team }: { team: Team }) {
  const logo = getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null);
  // eslint-disable-next-line @next/next/no-img-element
  return logo ? <img className="ibx-lg ibx-k" src={logo} alt="" /> : <span className="ibx-lg ibx-k" aria-hidden="true" />;
}

/** Die Briefe hinter einer Info-Sammelmeldung: jeder mit seinem Text und seinem eigenen Ziel. */
function SammelListe({
  mitglieder,
  gameState,
  onAktion,
  onOpenPlayer,
}: {
  mitglieder: PostfachEintrag[];
  gameState: GameState;
  onAktion: (mitglied: PostfachEintrag, aktion: Aktion) => void;
  onOpenPlayer?: (playerId: string) => void;
}) {
  return (
    <div data-testid="postfach-sammel-liste" style={{ display: "contents" }}>
      <div className="ibx-ab">
        <b>Alle Meldungen</b>
        <span>{mitglieder.length}</span>
      </div>
      {mitglieder.map((mitglied) => {
        const wer = gameState.players.find((player) => player.id === mitglied.item.playerId);
        const text = anzeigeText(gameState, mitglied.item.description);
        const ziel = baueAktionen(mitglied).find((aktion) => aktion.art === "oeffne");
        return (
          <div key={mitglied.item.itemId} className="ibx-wz" data-testid="postfach-sammel-zeile">
            <span>
              <b>
                {wer && onOpenPlayer ? (
                  <NamenLink onOpen={() => onOpenPlayer(wer.id)} titel={`${wer.name} · Spielerprofil öffnen`} testId="postfach-sammel-name">
                    {wer.name}
                  </NamenLink>
                ) : (
                  wer?.name ?? mitglied.item.title
                )}
              </b>
              <small>{wer && typeof text === "string" ? text.replace(`${wer.name}: `, "") : text}</small>
            </span>
            {ziel ? (
              <button type="button" className="ibx-kn" onClick={() => onAktion(mitglied, ziel)} title={ziel.detail} data-testid="postfach-sammel-oeffnen">
                {ziel.label}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function Brief({
  eintrag,
  gameState,
  spieler,
  team,
  schreibgeschuetzt,
  abschluss,
  antwort,
  geradeBeantwortet,
  wartet,
  hindernis: hindernisEingang,
  onAktion,
  onMitgliedAktion,
  onOpenPlayer,
  onOpenTeam,
  onUngelesen,
  onWiederOeffnen,
  onNaechste,
  fertig,
}: {
  eintrag: PostfachEintrag;
  gameState: GameState;
  spieler: Player | null;
  team: Team | null;
  schreibgeschuetzt: boolean;
  abschluss?: PostfachModernProps["abschluss"];
  antwort: Antwort | null;
  geradeBeantwortet: boolean;
  wartet: boolean;
  hindernis: string | null;
  onAktion: (aktion: Aktion) => void;
  onMitgliedAktion: (mitglied: PostfachEintrag, aktion: Aktion) => void;
  onOpenPlayer?: (playerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  onUngelesen: () => void;
  onWiederOeffnen: () => void;
  onNaechste: () => void;
  /** Nichts mehr offen oder ungelesen: der Knopf heißt „Fertig“. */
  fertig: boolean;
}) {
  const { item } = eintrag;
  const beantwortetJetzt = geradeBeantwortet || item.status !== "open";
  const ergebnis = beantwortetJetzt && !wartet ? antwortErgebnis(gameState, item, antwort) : null;
  // Abgelaufenes Auslandsangebot (23.12.): „Verkaufen“ steht nur da, wenn es heute noch geht.
  const hindernis = beantwortetJetzt ? null : hindernisEingang;
  const aktionen = (ergebnis || wartet ? [] : baueAktionen(eintrag, gameState)).filter((aktion) => !(hindernis && aktion.art === "auslands-annehmen"));
  // Verletzungsbriefe (Ausfall, verletzter Spieler, Folgeschaden) bekommen das Körperbild; bei den ersten beiden ersetzt es die Kacheln.
  const schadenBrief = item.source === VERLETZUNGS_SCHADEN_QUELLE;
  const ausfallBrief = item.source === "player_health_injury" || (item.source === "ausfall_pflicht" && item.targetParams.art === "verletzung");
  const verletzungsBild = spieler && (schadenBrief || ausfallBrief) && verletzungsBildDaten(gameState, spieler) ? spieler : null;
  const kacheln = verletzungsBild && ausfallBrief ? [] : kachelnFuer(eintrag, gameState, spieler);
  const portrait = spieler ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath) : null;
  const wappen = sponsorWappenDerMeldung(gameState, eintrag);
  const klasse = spieler?.className ? klassenKartenfarbe(spieler.className) : null;
  const klassenIcon = spieler?.className ? getClassIconSrc(spieler.className) : null;
  const ziel = resolveInboxTargetLabel(item);
  const istAbschluss = item.source === ABSCHLUSS_QUELLE;
  const vorschau = beantwortetJetzt ? null : verkaufsVorschauAus(gameState, item);
  // Die Antwort steht unter Text und Kacheln: nach dem Klick dorthin rollen.
  const ergebnisRef = useRef<HTMLDivElement>(null);
  const hatErgebnis = Boolean(ergebnis);
  useEffect(() => {
    if (geradeBeantwortet && hatErgebnis) ergebnisRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [geradeBeantwortet, hatErgebnis]);
  // eslint-disable-next-line @next/next/no-img-element
  const portraetBild = portrait ? <img src={portrait} alt="" /> : null;
  return (
    <>
      <header className="ibx-bk">
        <span className="ibx-gr2">
          {portraetBild && spieler && onOpenPlayer ? (
            <button type="button" className="ibx-bild" onClick={() => onOpenPlayer(spieler.id)} title={`${spieler.name} · Spielerprofil öffnen`} data-testid="postfach-brief-portraet">
              {portraetBild}
            </button>
          ) : portraetBild ? (
            portraetBild
          ) : wappen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="sponsor-wappen ibx-wappen" src={wappen} alt="" />
          ) : (
            <Sym name={ABSENDER_SYMBOL[eintrag.absender]} />
          )}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="ibx-mks">
            <span className={`ibx-mk${eintrag.bahn === "handeln" ? " ibx-warn" : ""}`}>{eintrag.bahn === "handeln" ? "Handeln" : "Info"}</span>
            <span className="ibx-mk">{KATEGORIE_WORT[item.category] ?? item.category}</span>
            {eintrag.haelt ? <span className="ibx-mk ibx-halt">Hält den Spieltag auf</span> : null}
            {!eintrag.haelt && istLesePflicht(item) ? <span className="ibx-mk ibx-krit">Pflicht-Meldung · gelesen</span> : null}
            {eintrag.kiErledigt ? <span className="ibx-mk ibx-neu">KI hat erledigt</span> : null}
          </div>
          <h3 data-testid="postfach-brief-titel">
            <SpielerNamenText text={item.title} spieler={spieler} alle={gameState.players} onOpenPlayer={onOpenPlayer} />
          </h3>
          <div className="ibx-von">
            <span>
              Von <b>{absenderLabel(eintrag.absender)}</b>
            </span>
            {spieler ? (
              <>
                <span>·</span>
                <b>
                  {onOpenPlayer ? (
                    <NamenLink onOpen={() => onOpenPlayer(spieler.id)} titel={`${spieler.name} · Spielerprofil öffnen`} testId="postfach-brief-spieler-name">
                      {spieler.name}
                    </NamenLink>
                  ) : (
                    spieler.name
                  )}
                </b>
                {spieler.className ? (
                  <span className="ibx-kls" style={klasse ? ({ "--kf": klasse.farbe } as CSSProperties) : undefined}>
                    {klassenIcon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={klassenIcon} alt="" />
                    ) : null}
                    {spieler.className}
                  </span>
                ) : null}
              </>
            ) : null}
            {team ? (
              <span>
                ·{" "}
                {onOpenTeam ? (
                  <NamenLink onOpen={() => onOpenTeam(team.teamId)} titel={`${team.name} · Teamseite öffnen`} testId="postfach-brief-team-name">
                    {team.name}
                  </NamenLink>
                ) : (
                  team.name
                )}
              </span>
            ) : null}
            {meldungsZeit(item, gameState) ? <span>· {meldungsZeit(item, gameState)}</span> : null}
          </div>
        </div>
      </header>
      <div className="ibx-pb ibx-sc" style={{ gap: 0 }}>
        <p className="ibx-txt" data-testid="postfach-brief-text" style={{ margin: "0 0 0.6em", fontSize: "1.05em" }}>
          <SpielerNamenText text={anzeigeText(gameState, item.description)} spieler={spieler} alle={gameState.players} onOpenPlayer={onOpenPlayer} />
        </p>
        {kacheln.length > 0 && !vorschau ? (
          <div className="ibx-kas3" data-testid="postfach-brief-kacheln">
            {kacheln.map((kachel) => (
              <div key={kachel.titel} className="ibx-fk" title={kachel.hover}>
                <span>{kachel.titel}</span>
                <strong className="ibx-t">{kachel.wert}</strong>
                <small>{kachel.unter}</small>
              </div>
            ))}
          </div>
        ) : null}
        {verletzungsBild ? <VerletzungsBild gameState={gameState} spieler={verletzungsBild} teamId={item.teamId ?? null} mitSchaden={!schadenBrief} /> : null}
        {istAbschluss && abschluss ? (
          <AbschlussKarteLaden
            key={item.itemId}
            kontext={abschluss.kontext}
            art={item.targetParams.abschlussArt as AbschlussArt}
            id={String(item.targetParams.abschlussId ?? "")}
            ohneKopf
            gesperrt={schreibgeschuetzt}
            onFertig={abschluss.onFertig}
          />
        ) : null}
        {vorschau && !hindernis ? <VerkaufsVorschauKarte vorschau={vorschau} /> : null}
        {hindernis ? (
          <p className="ibx-txt" data-testid="postfach-angebot-hinfaellig" style={{ margin: "0 0 0.6em", color: "#ffd27a" }}>
            Verkaufen geht nicht mehr: {hindernis}
          </p>
        ) : null}
        {istAbschluss ? null : wartet ? (
          <p className="ibx-txt" data-testid="postfach-bucht">
            Wird gebucht …
          </p>
        ) : ergebnis ? (
          <div className="ibx-ev-ergebnis" data-testid="postfach-ergebnis" ref={ergebnisRef}>
            <div className="ibx-ab">
              <b>{ergebnis.wer === "du" ? "Deine Wahl" : ergebnis.wer === "ki" ? "Die KI hat gewählt" : "Die Frist ist abgelaufen, es galt"}</b>
            </div>
            {/* Aufbau wie beim Ereignis-Brief, damit beide gleich aussehen. */}
            <div className="ibx-wahl ibx-ev-gewaehlt">
              <b>{ergebnis.wahl}</b>
              <span className="ibx-ev-wirkung" data-testid="postfach-wirkung">
                <span>Das ist passiert</span>
                {ergebnis.wirkung.length > 0 ? (
                  <span className="ibx-fo">
                    {ergebnis.wirkung.map((folge) => (
                      <i key={folge.text} className={`ibx-${folge.ton}`}>
                        {folge.text}
                      </i>
                    ))}
                  </span>
                ) : null}
                {ergebnis.saetze.map((satz) => (
                  <em key={satz}>{satz}</em>
                ))}
              </span>
            </div>
          </div>
        ) : aktionen.length > 0 ? (
          <>
            <div className="ibx-ab">
              <b>Deine Optionen</b>
              {aktionen.some((aktion) => aktion.art !== "oeffne" && aktion.art !== "training-leicht") ? <span>Was es bewirkt, siehst du nach deiner Wahl.</span> : null}
            </div>
            {aktionen.map((aktion) => (
              <button
                key={aktion.id}
                type="button"
                className={`ibx-wahl${aktion.empfohlen ? " ibx-emp" : ""}`}
                onClick={() => onAktion(aktion)}
                disabled={schreibgeschuetzt && aktion.art !== "oeffne"}
                title={aktion.hover}
                data-testid={`postfach-option-${aktion.id}`}
              >
                <b>
                  {aktion.label}
                  {aktion.empfohlen ? <span className="ibx-mk ibx-gold" style={{ color: "var(--gold)", borderColor: "rgba(240,195,90,.6)" }}>Empfohlen</span> : null}
                </b>
                <small>{aktion.detail}</small>
                {aktion.folgen && aktion.folgen.length > 0 ? (
                  <span className="ibx-fo">
                    {aktion.folgen.map((folge) => (
                      <i key={folge.text} className={`ibx-${folge.ton}`}>
                        {folge.text}
                      </i>
                    ))}
                  </span>
                ) : null}
                <span className="ibx-ar">
                  {aktion.gilt}
                  <Sym name="rechts" />
                </span>
              </button>
            ))}
          </>
        ) : item.status !== "open" ? (
          <p className="ibx-txt" data-testid="postfach-brief-erledigt" style={{ marginTop: "0.8em" }}>
            Diese Meldung liegt in „Erledigt“.
            {item.source === "player_training_wish" ? " Der Wunsch bleibt beim Spieler bestehen und wirkt weiter auf die Moral." : ""}
          </p>
        ) : ziel ? (
          <p className="ibx-txt">Hier ist nichts zu entscheiden. Mehr dazu: {ziel}.</p>
        ) : null}
        {eintrag.mitglieder && eintrag.mitglieder[0]!.item.source !== "player_training_wish" ? (
          <SammelListe mitglieder={eintrag.mitglieder} gameState={gameState} onAktion={onMitgliedAktion} onOpenPlayer={onOpenPlayer} />
        ) : eintrag.mitglieder ? (
          <>
            <div className="ibx-ab">
              <b>Einzeln entscheiden</b>
              <span>gilt sofort</span>
            </div>
            {eintrag.mitglieder.map((mitglied) => {
              const wer = gameState.players.find((player) => player.id === mitglied.item.playerId);
              const daten = wunschDaten(mitglied.item);
              return (
                <div key={mitglied.item.itemId} className="ibx-wz" data-testid="postfach-wunsch-zeile">
                  <span>
                    <b>
                      {wer && onOpenPlayer ? (
                        <NamenLink onOpen={() => onOpenPlayer(wer.id)} titel={`${wer.name} · Spielerprofil öffnen`} testId="postfach-wunsch-name">
                          {wer.name}
                        </NamenLink>
                      ) : (
                        wer?.name ?? mitglied.item.title
                      )}
                    </b>
                    {daten ? <small>jetzt {daten.aktuell}, wünscht {daten.wunsch}</small> : null}
                  </span>
                  {baueAktionen(mitglied)
                    .filter((aktion) => aktion.art === "wunsch-erfuellen" || aktion.art === "wunsch-ablehnen")
                    .map((aktion) => (
                      <button
                        key={aktion.id}
                        type="button"
                        className="ibx-kn"
                        onClick={() => onMitgliedAktion(mitglied, aktion)}
                        disabled={schreibgeschuetzt}
                        title={(aktion.folgen ?? []).map((folge) => folge.text).join(" · ")}
                        data-testid={`postfach-wunsch-${aktion.id}`}
                      >
                        {aktion.label}
                      </button>
                    ))}
                </div>
              );
            })}
          </>
        ) : null}
      </div>
      <footer className="ibx-fuss2">
        <button type="button" className="ibx-kn" onClick={onUngelesen} disabled={schreibgeschuetzt} data-testid="postfach-brief-ungelesen" title="Gelesen-Marke setzen oder löschen">
          <Sym name="post" />
          {eintrag.ungelesen ? "Als gelesen markieren" : "Ungelesen"}
        </button>
        {item.status !== "open" && !ergebnis && !wartet ? (
          <button type="button" className="ibx-kn" onClick={onWiederOeffnen} disabled={schreibgeschuetzt} data-testid="postfach-brief-wieder-oeffnen">
            <Sym name="uhr" />
            Zurück in den Posteingang
          </button>
        ) : null}
        <span className="ibx-sp" />
        <span className="ibx-tasten" data-testid="postfach-tasten-hinweis" title="Tasten im Postfach">
          <kbd>↑</kbd>
          <kbd>↓</kbd> Meldung · <kbd>Enter</kbd> öffnen · <kbd>U</kbd> gelesen
        </span>
        <button type="button" className="ibx-kn ibx-gold" onClick={onNaechste} data-testid="postfach-brief-naechste">
          {fertig ? "Fertig" : "Nächste"}
          <Sym name={fertig ? "haken" : "rechts"} />
        </button>
      </footer>
    </>
  );
}
