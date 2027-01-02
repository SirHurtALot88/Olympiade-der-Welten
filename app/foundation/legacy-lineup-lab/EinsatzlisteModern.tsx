"use client";

/**
 * EINSATZLISTE MODERN (Welle 1, 17.11.) — der Broadcast-Stil für die echte Seite.
 *
 * Vorlage: public/mockups/einsatzliste-modern-17-11.html, Plan: docs/design/oly-seiten-modern-17-11.md.
 * Diese Ansicht ist die einzige Taktik-Seite (die klassische ist seit 01.01. ausgebaut,
 * Chris 01.01.) und erfindet keine Spiellogik: Platzwerte, Rollen, Kandidaten,
 * Verletzungsrisiko, Formkarten, Captains, Validierung und Speichern kommen aus den Props, die der
 * Client ohnehin berechnet. Neu gerechnet wird nur Anzeige (Gold-Raute, Gegner-Schätzung, Waage) und
 * die Verteilung für „Beste Aufstellung"/„Lücken füllen" (`einsatzliste-modern-logik.ts`).
 *
 * WAS DER PROTOTYP ERFUNDEN HATTE UND HIER FEHLT: Spieler-Form (Pfeil), Siegchance, Gruppenprognose.
 * Es gibt im Spielstand keine Spieler-Form; Erschöpfung (`fatigueCount`), Verletzung und
 * Verletzungsrisiko sind echt und stehen an deren Stelle.
 */
import { GEGNER_ECHT_HINWEIS, gegnerVermutetText } from "@/lib/lineups/gegner-schaetzung-text";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { LeidenMarken } from "@/components/foundation/leiden";
import { gebuchteSiegPunkte } from "@/lib/foundation/siegpunkte-je-einsatz";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { HoverKarte, BcIcon, BcMarke, BcPanel, BcSeg, BcSheet, BcTable, BcChip, BcLast, NamenLink, type BcTableColumn, SpielerLink } from "@/components/foundation/broadcast";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { getPlayerPortraitInitials, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { SpielerKreis, porträtUrlFuer } from "./SpielerKreis";
import { ZusammenhaltPanel } from "./ZusammenhaltPanel";
import { WertungsartMarke } from "./WertungsartMarke";
import { zusammenhaltFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import {
  GOLD_TOLERANZ,
  goldPruefung,
  passungsGlyphe,
  slotFarbe,
  wertungsWortEinsatzliste,
  type Glyphe,
  verletzungsStufe,
} from "@/lib/lineups/einsatzliste-anzeige";
import {
  bauePruefsaetze,
  berechneVerteilung,
  leereSlots,
  gewichtsZeilen,
  lastTon,
  setzeMitTausch,
  type Pruefsatz,
  type PruefZiel,
  pruefZielText,
  type Seite,
} from "@/lib/lineups/einsatzliste-modern-logik";
import { vorschlaegeJePlatz } from "@/lib/lineups/vorschlaege-je-platz";
import { pausenMarkenFuer } from "@/lib/assistent/pausen-marke";
import { einsatzVersprechenFuer, versprechenHover, versprechenSatz, type EinsatzVersprechen } from "@/lib/morale/einsatz-versprechen";
import { berechneDisziRang, berechneGegnerRaenge, ordneVierergruppe, type DisziRang, type GegnerRangZeile } from "@/lib/lineups/einsatzliste-diszi-rang";
import { setEinsatzlisteAbgabe } from "@/lib/foundation/einsatzliste-abgabe-store";
import { setEinsatzlisteLuecken } from "@/lib/foundation/einsatzliste-luecken-store";
import { vorladeArenaDateien } from "@/lib/foundation/battle-arena/arena-vorladen";
import { formationFuerSeite, type GelegteFormation } from "@/lib/lineups/formation";
import { duellPaarungGilt, duelleNachLeistung, gegnerAufPaarPlaetze } from "@/lib/lineups/duell-paarung";
import { eignungImSlot } from "@/lib/lineups/slot-eignung";
import { minMaxText, schaetzeGegnerAufstellung, type GegnerSchaetzung } from "@/lib/lineups/gegner-schaetzung";
import { uebersetzeLineupFehlerListe } from "@/lib/lineups/lineup-fehlertexte";
import { resolveSlotRoleShortId, resolveSlotRolesForDiscipline, type MatchdayIntensityStage } from "@/lib/lineups/matchday-slot-roles";
import { normalisiereStrategie, strategieVorlagenFuer } from "@/lib/lineups/strategie-vorlagen";
import { BREAKING_DISCIPLINE_ID, BREAKING_WAFFEN } from "@/lib/lineups/breaking-waffen";
import { ANWEISUNGEN, ANWEISUNG_DISZIPLINEN } from "@/lib/lineups/anweisungen";
import { halbiertAmSpieltag, verletztHinweis, verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { ReiseZeile } from "@/app/foundation/legacy-lineup-lab/ReiseZeile";
import { derbyAnsage, derbyBezeichnung, derbyGegnerAm } from "@/lib/rivalries/derby";
import { klickAuswahl, NICHTS_GEWAEHLT, type Auswahl, type AuswahlKlick } from "@/lib/lineups/einsatzliste-auswahl";
import { KAPITAEN_ANZEIGE_TEXT, kapitaenBonusText } from "@/lib/resolve/kapitaen-regel";
import { ARENA_EINSATZ_PUNKTE, arenaWertKurztext, type ArenaEinsatzStufe, type ArenaWertAufschluesselung } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { baueEchteStaerke, type EchteStaerke } from "@/lib/lineups/echte-staerke";
import { buildFormMoralMultipliers, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import { beitragText, deltaText, einsatzRechnung, platzTeile } from "@/lib/ausruestung/ausruestung-seite-modell";
import { ATTRIBUT_LABEL, FAMILIE_BY_ID, SELTENHEIT_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { MiniTeil, SELTENHEIT_FARBE, TeilIcon } from "@/app/foundation/ausruestung/TeilIcon";
import "@/app/foundation/ausruestung/ruhm-truhen.css";
import "@/app/foundation/ausruestung/ausruesten-ansicht.css";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { baueErschoepfungsAusblick, baueSlotBelastungsVorschau, erschoepfungNachPause, slotEinsatzProjektion, type SlotBelastungsVorschau } from "@/lib/lineups/einsatzliste-belastung";
import { BELASTUNGS_STUFEN_TEXT } from "@/lib/fatigue/belastung-regel";

import type { WertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";
import type { EinsatzlisteProps } from "@/app/foundation/legacy-lineup-lab/einsatzliste-props";
import { EinsatzlisteKartenHand, FORM_HEX } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteKartenHand";
import { EinsatzlisteGegnerTab } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteGegnerTab";
import { EinsatzlisteKopf, type KopfTeamFeld } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteKopf";
import { disziplinAnzeigeName, platzBausteine, platzZahl } from "@/lib/lineups/einsatzliste-platzkarte";
import { findeTausche, urteilePlaetze } from "@/lib/lineups/einsatzliste-platzurteil";
import {
  FormMoralMarke,
  FormMoralProfil,
  FormMoralUebersicht,
  KartenMarke,
  KartenWirkungPanel,
  TeamFormKopf,
  WarumBlock,
  ArenaWertBlock,
  type UrsachenZeile,
} from "@/app/foundation/legacy-lineup-lab/FormMoralBausteine";
import { baueFormMoralAnzeige, moralUrsachen, type FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { berechneKartenWirkung, wertungsPfad } from "@/lib/lineups/formkarten-wirkung";
import { getFormCardColorForDisciplineCategory, getPlayerClassColor } from "@/lib/lineups/legacy-lineup-modifiers";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { hockeyRollenAnzeigeFuer } from "@/lib/lineups/hockey-rollen-anzeige";
import { rollenName } from "@/lib/lineups/rollen-anzeige";
import { PassendText } from "@/components/foundation/PassendText";
import "./einsatzliste-modern.css";
import "./einsatzliste-optik.css";
import "./einsatzliste-umbau.css";
import "./einsatzliste-umbau.css";
import { saisonAnzeige } from "@/lib/season/season-label";
import { istPlayoffSpieltagId } from "@/lib/season/playoff-spielstand";
import { leseSeitenWert } from "@/lib/foundation/seiten-stand";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

type Props = EinsatzlisteProps;
type Karte = Props["rosterCardByActivePlayerId"] extends Map<string, infer C> ? C : never;
type KandidatEintrag = Props["candidateGroups"][number]["entries"][number];

const SEITEN: readonly Seite[] = ["d1", "d2"];
const EINSATZ_STUFE: Record<MatchdayIntensityStage, ArenaEinsatzStufe> = { conserve: "schonen", normal: "normal", push: "push" };
const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f1 = (wert: number | null | undefined) => (wert == null || !Number.isFinite(wert) ? "–" : ZAHL.format(wert));
const f0 = (wert: number | null | undefined) => (wert == null || !Number.isFinite(wert) ? "–" : String(Math.round(wert)));
/** Im Playoff steht „Playoff“ statt einer Spieltagsnummer, die es im Spielplan nicht gibt. */
const spieltagName = (spieltag: { id: string; index: number }) => (istPlayoffSpieltagId(spieltag.id) ? "Playoff" : `Spieltag ${spieltag.index}`);

/** Vorzeichen erst nach dem Runden: was als 0,0 erscheint, steht ohne Vorzeichen da (nie "−0,0"). */
const vz = (wert: number) => {
  const gerundet = Math.round(wert * 10) / 10;
  return `${gerundet > 0 ? "+" : gerundet < 0 ? "−" : ""}${ZAHL.format(Math.abs(gerundet))}`;
};
const attrName = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);
const STUFEN: ReadonlyArray<{ id: MatchdayIntensityStage; label: string; heiss?: boolean }> = [
  { id: "conserve", label: "Schonen" },
  { id: "normal", label: "Normal" },
  { id: "push", label: "Vollgas", heiss: true },
];
const GLYPHEN_TON: Record<Glyphe, string> = { "++": "bc-delta bc-plus", "+": "bc-delta bc-plus", "·": "bc-delta bc-null", "−": "bc-delta bc-minus", "−−": "bc-delta bc-minus" };

/** Verbindliche Sperrgründe: Spieler, die gar nicht antreten können oder dürfen (nicht: „steht in der anderen Disziplin"). */
const SPERRTEXT: Record<string, string> = {
  player_injured_unavailable: "verletzt",
  captain_not_allowed: "Kapitän der anderen Seite",
  slot_rule_not_fulfilled: "kein Wert hier",
};

/** Ausfall-Zeichen (16.12.): rotes Kreuz = verletzt, rote Karte = gesperrt (Karten-Sperre). Nur Anzeige. */
function AusfallZeichen({ gesperrt, neuzugang = false, verweigert = false, torwache = false, klasse = "", testid, hinweis = "Verletzt: nicht einsetzbar" }: { gesperrt: boolean; neuzugang?: boolean; verweigert?: boolean; torwache?: boolean; klasse?: string; testid?: string; hinweis?: string }) {
  return gesperrt ? (
    <span className={`elm-aus elm-aus--karte ${klasse}`} role="img" aria-label={torwache ? "Am Tor von Drokon" : neuzugang ? "Neu verpflichtet" : verweigert ? "Tritt nicht an" : "Gesperrt"} data-bc-tip={torwache ? "Hält Wache am Tor von Drokon: nicht einsetzbar" : neuzugang ? "Neu verpflichtet: erst ab dem nächsten Spieltag einsetzbar" : verweigert ? "Tritt wegen eines Leidens diesen Spieltag nicht an" : "Gesperrt (Rote Karte oder fünf Gelbe): nicht einsetzbar, Training läuft weiter"} data-testid={testid} />
  ) : (
    <span className={`elm-aus elm-aus--kreuz ${klasse}`} role="img" aria-label="Verletzt" data-bc-tip={hinweis} data-testid={testid}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z" fill="#fff" /></svg>
    </span>
  );
}

function Por({ url, name, klasse }: { url?: string | null; name: string; klasse: string }) {
  const [fehler, setFehler] = useState(false);
  return (
    <span className={klasse} aria-hidden="true">
      {getPlayerPortraitInitials(name)}
      {url && !fehler ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFehler(true)} />
      ) : null}
    </span>
  );
}

/** Ausdauerkosten-Zahl mit Farbton des Widerstands (grün ab der Schwelle, gelb knapp darunter, rot nahe am Deckel). */
function LastZahl({ b, gross, verbrauch }: { b: SlotBelastungsVorschau | null; gross?: boolean; verbrauch?: boolean }) {
  if (!b) return null;
  const titel =
    b.regel === "v2" && b.teile
      ? `Ausdauerkosten ${ZAHL.format(b.last)}: Grundkosten ${ZAHL.format(b.teile.grundlast)} (Belastung ${BELASTUNGS_STUFEN_TEXT[b.teile.stufe]}, Schwelle ${b.teile.schwelle})${b.zusatzText ? `, ${b.zusatzText}` : ""}. Erschöpfung ${Math.round(b.fatigueVorher)} → ${Math.round(b.fatigueNachher)}, Verletzungsrisiko ${ZAHL.format(b.risikoProzent)} %.`
      : `Ausdauerkosten ${ZAHL.format(b.last)} (alte Belastungsregel dieser Saison: 16 × Wesenszug × Einsatz, für jeden Platz gleich; die Staffelung nach Platz und Widerstand gilt ab der nächsten Saison). Erschöpfung ${Math.round(b.fatigueVorher)} → ${Math.round(b.fatigueNachher)}, Verletzungsrisiko ${ZAHL.format(b.risikoProzent)} %.`;
  return (
    <span className={`elm-lz is-${b.ton}${gross ? " is-gross" : ""} bc-t`} data-bc-tip={titel} data-testid="elm-last-zahl">
      {verbrauch && b.last > 0 ? "−" : ""}
      {ZAHL.format(b.last)}
    </span>
  );
}

/** Disziplin-Farbe nach Kategorie (Power rot, Speed grün, Mental blau, Social gelb): dieselben Farben wie Formkarten und Klassen. */
const diszFarbeVon = (kategorie: string | null | undefined): string | undefined => {
  const f = getFormCardColorForDisciplineCategory(kategorie);
  return f ? FORM_HEX[f] : undefined;
};
/** Klassenfarbe eines Spielers (bestehendes Klassen-Schema der Formkarten, nichts Neues). */
const klassenFarbeVon = (klasse: string | null | undefined): string | undefined => {
  const f = klasse ? getPlayerClassColor({ className: klasse } as never) : null;
  return f ? FORM_HEX[f] : undefined;
};

/** Versprochene Einsaetze (22.12.): kleine Marke am Platz und in der zweiten Namenszeile des Kaders (kostet keine Zeile), Hover nennt Rest, Frist und Herkunft. Erfuellt oder abgelaufen = keine Marke. */
function ZusageMarke({ liste, klasse = "", testid, zahl = false }: { liste: EinsatzVersprechen[] | undefined; klasse?: string; testid: string; zahl?: boolean }) {
  if (!liste?.length) return null;
  return (
    <HoverKarte<HTMLSpanElement>
      breite={260}
      inhalt={liste.map((v) => (
        <div key={v.quelle + v.bisSpieltag + v.herkunft} className="elm-zh">
          <b>{versprechenSatz(v)}</b>
          <span>
            {v.herkunft}
            {v.satz ? null : ` · bisher ${v.geschafft} von ${v.ziel}`}
          </span>
          {v.erreichbar ? null : <span className="elm-zh__knapp">Nicht mehr ganz zu schaffen.</span>}
        </div>
      ))}
    >
      {(p) => (
        <span {...p} className={`elm-zusage${klasse ? ` ${klasse}` : ""}`} aria-label={versprechenHover(liste)} data-testid={testid}>
          Zusage{zahl && !liste[0]!.satz ? ` ${liste[0]!.offen}×` : ""}
        </span>
      )}
    </HoverKarte>
  );
}

/** Kader-Spalten, die in schmalen Fenstern weichen (Karte: Formkarten-Hand; Ausrüstung, Form, Moral: rechte Reiter). */
const KADER_AUSGEBLENDET = {
  voll: [] as string[],
  mittel: ["ausr"],
  schmal: ["ausr"],
  knapp: ["ausr", "res", "form", "moral", "last"],
};

/** Rang und Gegner-Rang als kurze Marke im Kopf; alles Weitere steht im Hover (18.11./21.11., gekürzt 22.12.). */
function rangMarke(rang: DisziRang | null, fallback: number | null, gegner: GegnerRangZeile[]): ReactNode {
  const haupt = rang ? rang.liga ?? rang.gesamt : fallback;
  const gegnerText = gegner.map((g) => {
    const r = g.liga ?? g.gesamt;
    return `${g.name}: ${r != null ? `${r}.` : "ohne Rang"}${g.liga != null && g.ligaName ? ` in ${g.ligaName}` : ""}${g.gesamt != null && g.gesamtVon != null ? `, ${g.gesamt}. von ${g.gesamtVon}` : ""}`;
  });
  const eigen = rang
    ? `Unser Rang in dieser Disziplin (${rang.quelle === "saison" ? "Saisonwertung nach Teampunkten" : "nach Kaderstärke: Summe der sechs höchsten Stärkewerte, noch keine Wertung"}): ${rang.liga != null ? `${rang.liga}. in ${rang.ligaName}, ` : ""}${rang.gesamt}. von ${rang.gesamtVon} Teams${rang.abstandVordermann != null ? `. ${rang.abstandVordermann} Punkte bis zum Vordermann` : ""}.`
    : `Unser Rang in dieser Disziplin: ${fallback ?? "noch keiner"}.`;
  const einzel = gegner.length === 1 ? gegner[0]!.liga ?? gegner[0]!.gesamt : null;
  return (
    <span className="elm-mk" data-testid="elm-gegner-rang" data-bc-tip={`${eigen}${gegnerText.length ? ` ${gegner.length > 1 ? "Gegner der Vierergruppe" : "Gegner"}: ${gegnerText.join(" · ")}.` : ""}`}>
      Rang <b>{haupt != null ? `${haupt}.` : "–"}</b>
      {einzel != null ? <> gegen <b>{einzel}.</b></> : null}
    </span>
  );
}

export default function EinsatzlisteModern(props: Props) {
  const {
    context,
    slots,
    selections,
    activeSlotKey,
    onActiveSlotChange,
    rosterCardByActivePlayerId,
    slotPreviewByKey,
    slotRoleByKey,
    slotIssuesByKey,
    candidateGroups,
    playerBestSlotSummaryByActivePlayerId,
    captains,
    captainSelectEntriesBySide,
    captainInfoBySide,
    captainDraftRemaining,
    captainSeasonUsedWithDraft,
    captainSeasonLimit,
    onUpdateCaptain,
    d1Rank,
    d2Rank,
    getSelectedOptionMeta,
    onAssignPlayer,
    onClearSlot,
    onApplyAssignments,
    onBesteAufstellung,
    onUndo,
    undoInfo,
    isReadOnly,
    isBusy,
    abgabeFest = false,
    isSavingLineup = false,
    lineupFlowSummary,
    lineupSaveCta,
    lineupReadyToSave,
    lineupFinishItems,
    onSaveDraft,
    getDisciplineIntensity,
    onUpdateDisciplineIntensity,
    playerFilter,
    onPlayerFilterChange,
    controlsSlot,
    arenaReady = false,
    onNavigateArena,
    onOpenTeamForderungen,
    onOpenNachDemSpieltag,
    onOpenTeam,
    statusMessage,
    errors,
    rosterShortfall = null,
    spieltagsGegner = null,
    getDisciplineStrategie,
    onUpdateDisciplineStrategie,
    breakingWaffen,
    anweisungen,
    formCardControlsBySide,
    onAssignDisciplineFormCard,
    formCardSavePendingSide,
    staffelPairGamesByKey = null,
    kulisseBySide = null,
    teamPowerControlsBySide,
    onAssignTeamPower,
    onOpenPlayer,
  } = props;

  // Nach „Zurück“ stehen Disziplin-Seite, rechter Reiter, Sortierung und Kaderfilter wieder wie verlassen.
  const [seite, setSeite] = useSeitenStand<Seite>("taktik:seite", "d1");
  const [kontextTab, setKontextTab] = useSeitenStand<"rolle" | "gegner" | "pruefung" | "formmoral" | "karten" | "ausruestung" | "zusammenhalt">("taktik:reiter", "rolle");
  const [blatt, setBlatt] = useState<null | "kader" | "kontext">(null);
  // Schmale Fenster (unter den Zielbildschirmen): Spalten, die woanders auf der Seite stehen, weichen, damit der Name lesbar bleibt.
  const [kaderBreite, setKaderBreite] = useState<"voll" | "mittel" | "schmal" | "knapp">("voll");
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const stufen = [
      ["knapp", window.matchMedia("(max-width: 1320px)")],
      ["schmal", window.matchMedia("(max-width: 1599px)")],
      ["mittel", window.matchMedia("(max-width: 1799px)")],
    ] as const;
    const lies = () => setKaderBreite(stufen.find(([, abfrage]) => abfrage.matches)?.[0] ?? "voll");
    lies();
    for (const [, abfrage] of stufen) abfrage.addEventListener("change", lies);
    return () => {
      for (const [, abfrage] of stufen) abfrage.removeEventListener("change", lies);
    };
  }, []);
  const [waffenOffen, setWaffenOffen] = useState<Seite | null>(null);
  const [anweisungOffen, setAnweisungOffen] = useState<Seite | null>(null);
  const [steuerungOffen, setSteuerungOffen] = useState(false);
  const [sortKey, setSortKey] = useSeitenStand<"platz" | "disz" | "last" | "name" | "res" | "lasthier" | "form" | "moral">("taktik:sortierung", "platz");
  /** Zweiter Klick auf dieselbe Spalte dreht die Richtung (Designregel: alle Tabellen sortierbar). */
  const [sortUmgekehrt, setSortUmgekehrt] = useSeitenStand("taktik:sortUmgekehrt", false);
  const klickSort = (key: typeof sortKey) => {
    if (key === sortKey) setSortUmgekehrt((u) => !u);
    else { setSortKey(key); setSortUmgekehrt(false); }
  };
  const [kaderFilter, setKaderFilter] = useSeitenStand<"alle" | "frei" | "gesetzt" | "gesperrt">("taktik:kaderFilter", "alle");
  const [hoverId, setHoverId] = useState<string | null>(null);
  /** Nichts, ein Spieler oder ein Platz (`einsatzliste-auswahl.ts`). Nie ein Pflicht-Platz; der Platz des Clients zählt hier nicht. */
  const [auswahl, setAuswahl] = useState<Auswahl>(NICHTS_GEWAEHLT);
  const [profilBlatt, setProfilBlatt] = useState<string | null>(null);
  const [warumId, setWarumId] = useState<string | null>(null);
  const [zieht, setZieht] = useState<{ id: string; von: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ruettel, setRuettel] = useState(false);
  const [flaechenFehler, setFlaechenFehler] = useState<string[]>([]);
  const toastTimer = useRef<number | null>(null);
  const kannBedienen = !isReadOnly && !isBusy && !abgabeFest;
  const kannVerteilen = kannBedienen;
  // Nach der Abgabe ist die Einsatzliste festgelegt; Verteilen und Leeren wuerde der Server nur noch ablehnen.
  const festgelegt = abgabeFest;
  const festHinweis = "Schon abgegeben: die Aufstellung ist für diesen Spieltag festgelegt.";

  const meldung = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => void (toastTimer.current && window.clearTimeout(toastTimer.current)), []);
  const letzteStatus = useRef(statusMessage);
  useEffect(() => {
    if (statusMessage && statusMessage !== letzteStatus.current) meldung(statusMessage);
    letzteStatus.current = statusMessage;
  }, [statusMessage, meldung]);

  /* ---------------- Grunddaten je Seite ---------------- */
  const disziplin = (s: Seite) => {
    const d = (s === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2) ?? null;
    return d ? { ...d, displayName: disziplinAnzeigeName(d.disciplineId, d.displayName) } : null;
  };
  // FORMAT JE SPIEL (29.11., lib/resolve/format-varianten-anzeige.ts): „Hockey · Shootout“ -- dieselbe Abfrage wie Umschlag,
  // Spielplan und Arena (gezeigt = gebucht). `null`, wenn die Disziplin kein Format zeigt.
  const formatJeSeite = useMemo(() => {
    const gsF = context?.gameState ?? null;
    const md = context?.matchday?.id ?? context?.matchdayId ?? null;
    const fuer = (d: { disciplineId?: string | null; displayName?: string | null } | null | undefined) =>
      d?.disciplineId ? formatAnzeigeFuer(gsF, d.disciplineId, md, disziplinAnzeigeName(d.disciplineId, d.displayName ?? d.disciplineId)) : null;
    return { d1: fuer(context?.matchdayContract?.discipline1), d2: fuer(context?.matchdayContract?.discipline2) };
  }, [context?.gameState, context?.matchday?.id, context?.matchdayId, context?.matchdayContract?.discipline1, context?.matchdayContract?.discipline2]);
  const slotsJeSeite = useMemo(
    () => ({
      d1: slots.filter((slot) => slot.disciplineSide === "d1").sort((a, b) => a.slotIndex - b.slotIndex),
      d2: slots.filter((slot) => slot.disciplineSide === "d2").sort((a, b) => a.slotIndex - b.slotIndex),
    }),
    [slots],
  );

  const slotName = useCallback(
    (slotKey: string) => {
      const slot = slots.find((entry) => entry.key === slotKey);
      if (!slot) return "Platz";
      const rolle = rollenName(slotRoleByKey.get(slotKey)?.label ?? "");
      const disz = disziplin(slot.disciplineSide)?.displayName;
      return `${disz ? `${disz}, ` : ""}Platz ${slot.slotIndex + 1}${rolle ? ` (${rolle})` : ""}`;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots, slotRoleByKey, context?.matchdayContract],
  );
  const spielerName = useCallback(
    (id: string) => rosterCardByActivePlayerId.get(id)?.name ?? getSelectedOptionMeta(id)?.name ?? "Spieler",
    [rosterCardByActivePlayerId, getSelectedOptionMeta],
  );

  /** B3 (16.12.): Zusammenhalt der Seite, null ohne Beziehungs-Stand (Regel aus): dann kein Reiter. Reine Anzeige. */
  const zusammenhalt = useMemo(() => {
    const ids = slotsJeSeite[seite]
      .map((slot) => selections[slot.key])
      .map((aid) => (aid ? rosterCardByActivePlayerId.get(aid)?.id : null))
      .filter((id): id is string => Boolean(id));
    return zusammenhaltFuer(context?.gameState, ids);
  }, [context?.gameState, slotsJeSeite, seite, selections, rosterCardByActivePlayerId]);

  const platzVonSpieler = useMemo(() => {
    const karte = new Map<string, string>();
    for (const [slotKey, id] of Object.entries(selections)) if (id) karte.set(id, slotKey);
    return karte;
  }, [selections]);

  const platzWahl = auswahl.art === "platz" ? slots.find((slot) => slot.key === auswahl.slotKey && slot.disciplineSide === seite) ?? null : null;
  const spielerWahl = auswahl.art === "spieler" ? auswahl.id : null;
  /** Der Platz, über den die rechte Spalte spricht: der gewählte, sonst der des gewählten Spielers auf dieser Seite. */
  const fokusSlot = platzWahl ?? (spielerWahl ? slotsJeSeite[seite].find((slot) => selections[slot.key] === spielerWahl) ?? null : null);

  // Der Client-Zustand folgt der Seite: eine andere Seite zu wählen heißt, ihren Platz zu fokussieren.
  const waehleSeite = useCallback(
    (naechste: Seite) => {
      setSeite(naechste);
      const ziel = slotsJeSeite[naechste].find((slot) => !selections[slot.key]) ?? slotsJeSeite[naechste][0];
      if (ziel) onActiveSlotChange(ziel.key);
    },
    [slotsJeSeite, selections, onActiveSlotChange],
  );
  // Eine gemerkte Seite (nach „Zurück“) geht der Übernahme der Client-Seite vor.
  const ersteSynchronisation = useRef(leseSeitenWert("taktik:seite") !== undefined);
  useEffect(() => {
    if (ersteSynchronisation.current) return;
    const slot = activeSlotKey ? slots.find((entry) => entry.key === activeSlotKey) : null;
    if (slot) {
      ersteSynchronisation.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliges Übernehmen der Client-Seite
      setSeite(slot.disciplineSide);
    }
  }, [activeSlotKey, slots]);

  const rosterRefJeAktiv = useMemo(() => {
    const jeSpieler = new Map((context?.rosterPlayers ?? []).map((ref) => [ref.id, ref] as const));
    return new Map((context?.activePlayers ?? []).map((aktiv) => [aktiv.id, jeSpieler.get(aktiv.playerId) ?? null] as const));
  }, [context?.rosterPlayers, context?.activePlayers]);
  /* ---------------- ECHTE STÄRKE (Chris 22.12.): eine Rechnung für alle Stellen ---------------- */
  // `baueEchteStaerke` liest die AKTUELLE Auswahl (auch ungespeichert) durch dieselben Funktionen wie die Arena-Adapter. Die
  // Verletzung dieses Spieltags zählt erst, wenn sie gebucht ist (vorher hängt der Wurf an der Aufstellung, s. Risiko-Zahl).
  const gs = context?.gameState ?? null;
  const eigenTeamId = context?.team.id ?? null;
  const formMoralSignale = useMemo(() => {
    const aktiv = context?.formMoralRegeln ? context.formMoralRegeln.formMoral : isFormMoralEnabled();
    return gs && eigenTeamId && aktiv ? buildFormMoralMultipliers(gs, eigenTeamId, context?.formMoralRegeln?.dosisPct) : null;
  }, [gs, eigenTeamId, context?.formMoralRegeln]);
  const mutatorWurf = useMemo(() => {
    if (!context?.saveId || !context.seasonId || !context.matchdayId) return null;
    try {
      return buildMatchdayMutatorTraitsBySide({
        saveId: context.saveId,
        seasonId: context.seasonId,
        matchdayId: context.matchdayId,
        d1DisciplineId: context.contextMeta?.d1DisciplineId ?? null,
        d2DisciplineId: context.contextMeta?.d2DisciplineId ?? null,
      });
    } catch {
      return null;
    }
  }, [context?.saveId, context?.seasonId, context?.matchdayId, context?.contextMeta?.d1DisciplineId, context?.contextMeta?.d2DisciplineId]);
  const heuteVerletztGebucht = useMemo(() => {
    const matchdayId = context?.matchday?.id ?? context?.matchdayId ?? null;
    return new Set(
      (gs?.seasonState?.injuryEvents ?? [])
        .filter((e) => e.matchdayId === matchdayId && e.teamId === eigenTeamId && halbiertAmSpieltag(e))
        .map((e) => e.playerId),
    );
  }, [gs, eigenTeamId, context?.matchday?.id, context?.matchdayId]);
  const stufeD1 = getDisciplineIntensity("d1");
  const stufeD2 = getDisciplineIntensity("d2");
  const karteD1a = formCardControlsBySide?.d1 ? formCardControlsBySide.d1.primarySelectedId || null : undefined;
  const karteD1b = formCardControlsBySide?.d1?.secondarySelectedId || null;
  const karteD2a = formCardControlsBySide?.d2 ? formCardControlsBySide.d2.primarySelectedId || null : undefined;
  const karteD2b = formCardControlsBySide?.d2?.secondarySelectedId || null;
  const echt = useMemo<EchteStaerke | null>(() => {
    const matchdayId = context?.matchday?.id ?? context?.matchdayId ?? null;
    const seasonId = context?.season?.id ?? context?.seasonId ?? null;
    if (!gs || !eigenTeamId || !matchdayId || !seasonId) return null;
    return baueEchteStaerke({
      gameState: gs,
      teamId: eigenTeamId,
      seasonId,
      matchdayId,
      slots,
      auswahl: selections,
      kapitaene: captains,
      karten: {
        d1: karteD1a === undefined ? null : { primaer: karteD1a, sekundaer: karteD1b },
        d2: karteD2a === undefined ? null : { primaer: karteD2a, sekundaer: karteD2b },
      },
      intensitaet: { d1: stufeD1, d2: stufeD2 },
      mutatoren: mutatorWurf,
      formMoral: formMoralSignale,
      heuteVerletzt: heuteVerletztGebucht,
      spielerIdVon: (aid) => rosterRefJeAktiv.get(aid)?.id ?? rosterCardByActivePlayerId.get(aid)?.id ?? null,
      attributeVon: (aid) => rosterCardByActivePlayerId.get(aid)?.attributeStats ?? null,
      rolleVon: (slotKey) => slotRoleByKey.get(slotKey) ?? null,
    });
  }, [gs, eigenTeamId, context, slots, selections, captains, karteD1a, karteD1b, karteD2a, karteD2b, stufeD1, stufeD2, mutatorWurf, formMoralSignale, heuteVerletztGebucht, rosterRefJeAktiv, rosterCardByActivePlayerId, slotRoleByKey]);
  const arenaWertFuer = useCallback(
    (aid: string | null | undefined, slotKey: string | null | undefined): ArenaWertAufschluesselung | null => (aid && slotKey && echt ? echt(aid, slotKey) : null),
    [echt],
  );
  const echtZahl = useCallback(
    (aid: string | null | undefined, slotKey: string | null | undefined): number | null => {
      const a = arenaWertFuer(aid, slotKey);
      return a ? platzZahl(a) : null;
    },
    [arenaWertFuer],
  );
  /** Summe der echten Stärke aller Gesetzten einer Seite (Kopf, Fußzeile, Einsatz-Vorschau). */
  const seitenSumme = useMemo(() => {
    const ergebnis = {} as Record<Seite, { summe: number | null; anzahl: number }>;
    for (const sd of SEITEN) {
      const werte = slotsJeSeite[sd].flatMap((slot) => {
        const w = echtZahl(selections[slot.key], slot.key);
        return w != null ? [w] : [];
      });
      ergebnis[sd] = { summe: werte.length ? werte.reduce((a, b) => a + b, 0) : null, anzahl: werte.length };
    }
    return ergebnis;
  }, [slotsJeSeite, selections, echtZahl]);
  /* ---------------- Gold (Bestbesetzung) und Gegner-Schätzung ---------------- */
  const verletzte = useMemo(() => {
    const ids = new Set<string>();
    for (const [id, karte] of rosterCardByActivePlayerId) {
      if (karte.availabilityBlocker === "player_injured_unavailable" || karte.injuryStatus === "injured") ids.add(id);
    }
    return ids;
  }, [rosterCardByActivePlayerId]);

  /* „Soll pausieren“ (Assistentin): solange die Marke gilt, verteilen die Knöpfe an diesem Spieler vorbei. */
  const pausenGruende = useMemo(() => {
    const gsP = context?.gameState ?? null;
    const marken = gsP && eigenTeamId ? pausenMarkenFuer(gsP, eigenTeamId, context?.matchday?.id ?? context?.matchdayId) : [];
    const jeSpieler = new Map(marken.map((m) => [m.playerId, m.grund] as const));
    const aus = new Map<string, string>();
    for (const [id, karte] of rosterCardByActivePlayerId) if (jeSpieler.has(karte.id)) aus.set(id, jeSpieler.get(karte.id)!);
    return aus;
  }, [context?.gameState, context?.matchday?.id, context?.matchdayId, eigenTeamId, rosterCardByActivePlayerId]);

  const gold = useMemo(
    () =>
      goldPruefung({
        slotKeys: slots.map((slot) => slot.key),
        slotWerteJeSpieler: playerBestSlotSummaryByActivePlayerId.entries(),
        nameVon: (id) => rosterCardByActivePlayerId.get(id)?.name ?? id,
        ausgeschlossen: verletzte,
      }),
    [slots, playerBestSlotSummaryByActivePlayerId, rosterCardByActivePlayerId, verletzte],
  );

  const gegner = useMemo<GegnerSchaetzung>(() => {
    if (!context) return { status: "unbekannt", grund: "Kontext nicht geladen" };
    const seiten = SEITEN.flatMap((s) => {
      const id = (s === "d1" ? context.matchdayContract?.discipline1 : context.matchdayContract?.discipline2)?.disciplineId ?? null;
      const slotCount = slots.filter((slot) => slot.disciplineSide === s).length;
      return id && slotCount > 0 ? [{ seite: s, disciplineId: id, slotCount }] : [];
    });
    try {
      return schaetzeGegnerAufstellung({
        gameState: context.gameState,
        eigenesTeamId: context.team.id,
        seasonId: context.season.id,
        matchdayId: context.matchday.id,
        seiten,
      });
    } catch {
      return { status: "unbekannt", grund: "Gegner noch nicht bekannt" };
    }
  }, [context, slots]);

  // BESTER GEGEN BESTEN (29.12.): in den Einzelduell-Disziplinen steht dem eigenen Platz der Gegner gegenueber, gegen den er laut Paarung antritt
  // (Staerkster gegen Staerksten, lib/lineups/duell-paarung.ts), nicht der gleiche Platz.
  const paarSeiten = useMemo(
    () =>
      Object.fromEntries(
        SEITEN.map((s) => {
          const id = (s === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2)?.disciplineId ?? null;
          return [s, Boolean(context?.gameState && duellPaarungGilt(context.gameState, id, context.matchday.id))];
        }),
      ) as Record<Seite, boolean>,
    [context],
  );
  const gegnerGepaart = useMemo<GegnerSchaetzung>(() => {
    const gs = context?.gameState;
    if (gegner.status !== "geschaetzt" || !gs) return gegner;
    const seiten = { ...gegner.seiten };
    for (const s of SEITEN) {
      const seiteSchaetzung = seiten[s];
      if (!paarSeiten[s] || !seiteSchaetzung) continue;
      const rollen = resolveSlotRolesForDiscipline(seiteSchaetzung.disciplineId, null, slotsJeSeite[s].length, matrixStandFuer(gs));
      const eigene = slotsJeSeite[s].map((slot) => {
        const karte = selections[slot.key] ? rosterCardByActivePlayerId.get(selections[slot.key]!) : null;
        const player = karte ? gs.players.find((x) => x.id === karte.id) : null;
        const staerke = player
          ? eignungImSlot({ disciplineId: seiteSchaetzung.disciplineId, player, stats: karte?.attributeStats ?? player.attributeSheetStats, role: rollen[slot.slotIndex] ?? null }).eignung
          : null;
        return { slotIndex: slot.slotIndex, staerke };
      });
      const kopf = slotsJeSeite[s].length;
      const torwart = seiteSchaetzung.disciplineId === "hockey" ? slotsJeSeite[s].findIndex((slot) => resolveSlotRoleShortId("hockey", null, slot.slotIndex, kopf) === "goaltender") : -1;
      seiten[s] = { ...seiteSchaetzung, slots: gegnerAufPaarPlaetze(eigene, seiteSchaetzung.slots, torwart >= 0 ? slotsJeSeite[s][torwart]!.slotIndex : undefined) };
    }
    return { ...gegner, seiten };
  }, [gegner, paarSeiten, context, slotsJeSeite, selections, rosterCardByActivePlayerId]);

  const formation = useMemo(() => {
    const karte = {} as Record<Seite, GelegteFormation>;
    for (const s of SEITEN) karte[s] = formationFuerSeite(disziplin(s)?.disciplineId ?? null, slotsJeSeite[s].length, formatJeSeite[s]?.formatId ?? null);
    return karte;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context?.matchdayContract?.discipline1, context?.matchdayContract?.discipline2, slotsJeSeite, formatJeSeite]);

  /* ---------------- Platzdaten ---------------- */
  const captainSeite = useMemo(() => {
    const karte = new Map<string, Seite>();
    if (captains.d1) karte.set(captains.d1, "d1");
    if (captains.d2) karte.set(captains.d2, "d2");
    return karte;
  }, [captains]);

  const eignung = useCallback(
    (id: string, s: Seite): number | null => {
      const karte = rosterCardByActivePlayerId.get(id);
      const wert = s === "d1" ? karte?.discipline1Score : karte?.discipline2Score;
      return typeof wert === "number" ? wert : null;
    },
    [rosterCardByActivePlayerId],
  );
  /** Nur für „kann hier spielen“: hat der Spieler überhaupt einen Wert in dieser Disziplin. */
  const hatWert = useCallback(
    (id: string, slotKey: string) => playerBestSlotSummaryByActivePlayerId.get(id)?.some((e) => e.slotKey === slotKey) ?? false,
    [playerBestSlotSummaryByActivePlayerId],
  );
  /** Ansehen darf man jeden Platz, für den der Spieler einen Wert hat (nur Verletzte nicht). */
  const kannAnsehen = useCallback(
    (id: string, slotKey: string) => !verletzte.has(id) && hatWert(id, slotKey),
    [verletzte, hatWert],
  );
  /** Kapitän der anderen Disziplin: Werte ansehen ja, einsetzen erst nach Kapitänswechsel. */
  const kapitaenDrueben = useCallback(
    (id: string, slotKey: string): Seite | null => {
      const cap = captainSeite.get(id);
      const slot = slots.find((entry) => entry.key === slotKey);
      return cap && slot && cap !== slot.disciplineSide ? cap : null;
    },
    [slots, captainSeite],
  );
  const kannSpielen = useCallback(
    (id: string, slotKey: string) => slots.some((entry) => entry.key === slotKey) && kannAnsehen(id, slotKey) && !kapitaenDrueben(id, slotKey),
    [slots, kannAnsehen, kapitaenDrueben],
  );

  /* ---------------- Belastung je Platz (Last-Vorschau, gezeigt = gebucht) ---------------- */
  const belastungsRegel = context?.belastungsRegel ?? "alt";
  const belastungFuer = useCallback(
    (id: string | null | undefined, slotKey: string | null | undefined): SlotBelastungsVorschau | null => {
      if (!id || !slotKey) return null;
      const slot = slots.find((entry) => entry.key === slotKey);
      const ref = rosterRefJeAktiv.get(id);
      if (!slot || !ref) return null;
      return baueSlotBelastungsVorschau({
        regel: belastungsRegel,
        role: slotRoleByKey.get(slotKey) ?? null,
        attributeStats: ref.attributeStats as Partial<Record<string, number | null>> | null,
        basis: ref.belastungsBasis ?? null,
        intensitaet: getDisciplineIntensity(slot.disciplineSide),
        aktuelleFatigue: ref.fatigue ?? 0,
        quote: context?.verletzungsQuote,
      });
    },
    [slots, rosterRefJeAktiv, belastungsRegel, context?.verletzungsQuote, slotRoleByKey, getDisciplineIntensity],
  );

  /* ---------------- Aktionen ---------------- */
  const setzeAuf = useCallback(
    (slotKey: string, id: string) => {
      if (!kannBedienen) return;
      const slot = slots.find((entry) => entry.key === slotKey);
      if (!slot) return;
      if (verletzte.has(id)) return meldung(`${spielerName(id)} ist verletzt und kann nicht antreten.`);
      if (!kannSpielen(id, slotKey)) return meldung(`${spielerName(id)} kann hier nicht eingesetzt werden.`);
      const alt = platzVonSpieler.get(id);
      if (alt === slotKey) return;
      if (!alt) {
        onAssignPlayer(slotKey, id);
        return;
      }
      if (!onApplyAssignments) {
        if (slots.find((entry) => entry.key === alt)?.disciplineSide === slot.disciplineSide) onAssignPlayer(slotKey, id);
        return;
      }
      const neu = setzeMitTausch(selections, slotKey, id, (verdraengter, frei) => kannSpielen(verdraengter, frei));
      const andereSeite = slots.find((entry) => entry.key === alt)?.disciplineSide !== slot.disciplineSide;
      onApplyAssignments(
        neu,
        andereSeite ? `${spielerName(id)} aus ${slotName(alt)} geholt` : `${spielerName(id)} umgesetzt`,
        `${slotName(slotKey)} · vorher ${slotName(alt)}`,
      );
    },
    [kannBedienen, slots, verletzte, meldung, spielerName, kannSpielen, platzVonSpieler, onAssignPlayer, onApplyAssignments, selections, slotName],
  );

  const klick = (was: AuswahlKlick) => {
    const folge = klickAuswahl(auswahl, was);
    setAuswahl(folge.auswahl);
    if (folge.auswahl.art === "platz") {
      onActiveSlotChange(folge.auswahl.slotKey);
      setKontextTab("rolle");
    }
    if (folge.setzen) setzeAuf(folge.setzen.slotKey, folge.setzen.id);
  };
  // Gewählt wird nach den Platzwerten MIT Erschöpfungsabzug (Müde nicht einfach setzen); gezeigt wird die echte Stärke.
  const werteListe = useMemo(() => [...playerBestSlotSummaryByActivePlayerId.entries()], [playerBestSlotSummaryByActivePlayerId]);
  const verteile = (modus: "optimieren" | "auffuellen") => {
    if (festgelegt) return meldung(festHinweis);
    if (!kannBedienen || !onApplyAssignments) return;
    if (modus === "optimieren") onBesteAufstellung?.();
    const verteilung = (teil: { modus: typeof modus; selections: Readonly<Record<string, string>>; ausgeschlossen: ReadonlySet<string> }) =>
      berechneVerteilung({
        slots: slots.map((slot) => ({ key: slot.key, side: slot.disciplineSide })),
        werte: werteListe,
        captainSeite,
        nameVon: spielerName,
        // „Lücken füllen“ gilt nur der gerade aktiven Disziplin (Chris 21.11.), „Beste Aufstellung“ bleibt über beide.
        nurSeite: modus === "auffuellen" ? seite : undefined,
        ...teil,
      });
    let v = verteilung({ modus, selections, ausgeschlossen: new Set([...verletzte, ...pausenGruende.keys()]) });
    // Bliebe sonst ein Platz leer, geht der volle Platz vor.
    let trotzPause: string[] = [];
    const leer = slots.filter((s) => !v.neu[s.key] && (modus === "optimieren" || s.disciplineSide === seite));
    if (leer.length > 0 && pausenGruende.size > 0) {
      const rest = verteilung({ modus: "auffuellen", selections: v.neu, ausgeschlossen: verletzte });
      trotzPause = [...pausenGruende.keys()].filter((id) => Object.values(rest.neu).includes(id) && !Object.values(v.neu).includes(id));
      const wechsel = slots.flatMap((s) => {
        const vorher = selections[s.key] ?? "";
        const nachher = rest.neu[s.key] ?? "";
        return vorher === nachher ? [] : [{ slotKey: s.key, vorher, nachher }];
      });
      v = { neu: rest.neu, wechsel, gewinn: Number((v.gewinn + rest.gewinn).toFixed(1)) };
    }
    if (v.wechsel.length === 0) {
      meldung(modus === "optimieren" ? "Das ist schon die beste Verteilung." : `In ${disziplin(seite)?.displayName ?? "dieser Disziplin"} gibt es keine Lücke zu füllen.`);
      return;
    }
    onApplyAssignments(
      v.neu,
      modus === "optimieren" ? `Beste Aufstellung gesetzt (${vz(v.gewinn)})` : `${v.wechsel.length === 1 ? "1 Lücke" : `${v.wechsel.length} Lücken`} in ${disziplin(seite)?.displayName ?? seite.toUpperCase()} gefüllt`,
      `${v.wechsel.length} Plätze geändert${trotzPause.length > 0 ? `. ${trotzPause.map(spielerName).join(" und ")} läuft trotz Pause, sonst bliebe ein Platz leer` : ""}`,
    );
  };
  /** Leeren: nur die aktive Disziplin (`seite`) oder beide (`alle`); die andere Seite bleibt stehen. */
  const leeren = (was: Seite | "alle") => {
    if (festgelegt) return meldung(festHinweis);
    if (!kannBedienen || !onApplyAssignments) return;
    const { neu, geleert } = leereSlots(slots.map((slot) => ({ key: slot.key, side: slot.disciplineSide })), selections, was);
    if (geleert === 0) {
      meldung(was === "alle" ? "Die Taktik ist schon leer." : `${disziplin(was)?.displayName ?? "Diese Disziplin"} ist schon leer.`);
      return;
    }
    onApplyAssignments(
      neu,
      was === "alle" ? "Taktik geleert" : `${disziplin(was)?.displayName ?? was.toUpperCase()} geleert`,
      was === "alle" ? "Alle Plätze" : `${geleert} Plätze in ${disziplin(was)?.displayName ?? was.toUpperCase()}`,
    );
  };

  // Tasten D / A / O / Z / Esc (die Zifferntasten und Pfeile gehören dem Client).
  const tastenRef = useRef<{ d: () => void; a: () => void; o: () => void; z: () => void }>({ d() {}, a() {}, o() {}, z() {} });
  useEffect(() => {
    tastenRef.current = {
      d: () => waehleSeite(seite === "d1" ? "d2" : "d1"),
      a: () => verteile("auffuellen"),
      o: () => verteile("optimieren"),
      z: () => undoInfo && onUndo(),
    };
  });
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const ziel = event.target as HTMLElement | null;
      if (ziel && (/^(input|textarea|select)$/i.test(ziel.tagName) || ziel.isContentEditable)) return;
      if (event.key === "Escape") {
        setAuswahl(NICHTS_GEWAEHLT);
        setProfilBlatt(null);
        setBlatt(null);
        setSteuerungOffen(false);
        return;
      }
      const taste = event.key.toLowerCase();
      if (taste === "d") tastenRef.current.d();
      else if (taste === "a") tastenRef.current.a();
      else if (taste === "o") tastenRef.current.o();
      else if (taste === "z") tastenRef.current.z();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Offene Plätze für die Assistentin (27.12.): derselbe Stand und dieselben Aktionen wie hier auf der Seite.
  const andereSeiteId: Seite = seite === "d1" ? "d2" : "d1";
  const freiAktiv = slots.filter((s) => s.disciplineSide === seite && !selections[s.key]).length;
  const freiAndere = slots.filter((s) => s.disciplineSide !== seite && !selections[s.key]).length;
  const nameAktiv = disziplin(seite)?.displayName ?? seite.toUpperCase();
  const nameAndere = disziplin(andereSeiteId)?.displayName ?? andereSeiteId.toUpperCase();
  const lueckenBedienbar = kannVerteilen && Boolean(onApplyAssignments) && !festgelegt;
  useEffect(() => {
    setEinsatzlisteLuecken({
      aktiv: { name: nameAktiv, frei: freiAktiv },
      andere: { name: nameAndere, frei: freiAndere },
      bedienbar: lueckenBedienbar,
      fuellen: () => tastenRef.current.a(),
      wechseln: () => tastenRef.current.d(),
      karten: () => setKontextTab("karten"),
    });
  }, [nameAktiv, freiAktiv, nameAndere, freiAndere, lueckenBedienbar, setKontextTab]);
  useEffect(() => () => setEinsatzlisteLuecken(null), []);

  /* ---------------- Kader ---------------- */
  const fokusBesetzer = fokusSlot ? selections[fokusSlot.key] ?? "" : "";
  const fokusWert = fokusSlot ? echtZahl(fokusBesetzer, fokusSlot.key) : null;

  type KaderZeile = {
    id: string;
    karte: KandidatEintrag["player"];
    wert: number | null;
    delta: number | null;
    sperre: string | null;
    /** Verletzt oder Karten-Sperre (Ausfall-Zeichen). */
    ausfall: boolean;
    platz: string | null;
    disz: number | null;
    last: number | null;
    gold: boolean;
    /** Der Platz, für den Zahl, Widerstand und Ausdauer in dieser Zeile gelten. */
    wertSlot: string | null;
    /** Last-Vorschau dieses Spielers auf `wertSlot`. */
    hier: SlotBelastungsVorschau | null;
  };
  const kaderZeilen = useMemo<KaderZeile[]>(() => {
    const gesehen = new Map<string, KaderZeile>();
    for (const gruppe of candidateGroups) {
      for (const eintrag of gruppe.entries) {
        const id = eintrag.player.activePlayerId;
        if (!id || gesehen.has(id)) continue;
        const asc = eintrag.activeSlotCandidate;
        const eigenerPlatz = platzVonSpieler.get(id) ?? null;
        // Gewählter Platz: alle dort. Sonst wer steht, mit dem Wert seiner Karte; wer nicht steht, mit seinem besten Platz dieser Disziplin.
        const wertSlot =
          platzWahl?.key ??
          eigenerPlatz ??
          slotsJeSeite[seite].reduce<{ key: string | null; wert: number }>(
            (best, slot) => {
              const w = echtZahl(id, slot.key);
              return w != null && w > best.wert ? { key: slot.key, wert: w } : best;
            },
            { key: null, wert: -Infinity },
          ).key;
        const wert = wertSlot ? echtZahl(id, wertSlot) : null;
        const grund = asc?.blockReason ?? null;
        const hart = grund && grund !== "already_assigned_other_discipline" ? (grund === "player_injured_unavailable" && eintrag.player.gesperrt ? (eintrag.player.torwache ? "am Tor von Drokon" : eintrag.player.neuzugang ? "neu verpflichtet" : eintrag.player.verweigert ? "tritt nicht an" : "gesperrt (Karte)") : (SPERRTEXT[grund] ?? "gesperrt")) : null;
        gesehen.set(id, {
          id,
          karte: eintrag.player,
          wert,
          delta: platzWahl && wert != null && fokusWert != null && fokusBesetzer && fokusBesetzer !== id ? Number((wert - fokusWert).toFixed(1)) : null,
          sperre: hart,
          ausfall: grund === "player_injured_unavailable",
          platz: eigenerPlatz,
          disz: eignung(id, slots.find((slot) => slot.key === wertSlot)?.disciplineSide ?? seite),
          last: eintrag.player.fatigueCount ?? null,
          gold: platzWahl ? (gold.kostenVon(id, platzWahl.key) ?? Infinity) <= GOLD_TOLERANZ : false,
          wertSlot,
          hier: wertSlot ? belastungFuer(id, wertSlot) : null,
        });
      }
    }
    return [...gesehen.values()];
  }, [candidateGroups, platzWahl, seite, slotsJeSeite, fokusWert, fokusBesetzer, platzVonSpieler, echtZahl, eignung, gold, belastungFuer]);
  /**
   * Freie Spieler für einen Platz, sortiert nach der Zahl, die daneben steht (Rang 1 ist der beste; Spieltest 22.12.: Devi 64,2 stand hinter
   * Rocky 59,1). Die Wertung der Aufstell-Knöpfe (mit Erschöpfung) entscheidet nur noch bei Gleichstand.
   */
  const auswahlWert = (id: string, slotKey: string) =>
    playerBestSlotSummaryByActivePlayerId.get(id)?.find((e) => e.slotKey === slotKey)?.projectedScore ?? -Infinity;
  const kandidatenFuer = (slotKey: string) =>
    kaderZeilen
      .filter((z) => !z.sperre && (!z.platz || z.platz === slotKey) && kannSpielen(z.id, slotKey))
      .flatMap((z) => {
        const a = arenaWertFuer(z.id, slotKey);
        return a ? [{ id: z.id, name: z.karte.name, wert: platzZahl(a), erklaerung: arenaWertKurztext(a) }] : [];
      })
      .sort((a, b) => Number(pausenGruende.has(a.id)) - Number(pausenGruende.has(b.id)) || b.wert - a.wert || auswahlWert(b.id, slotKey) - auswahlWert(a.id, slotKey) || a.name.localeCompare(b.name, "de"));

  const sichtbarBasis = useMemo(() => {
    const suche = playerFilter.trim().toLowerCase();
    let liste = kaderZeilen.filter((zeile) => !suche || zeile.karte.name.toLowerCase().includes(suche));
    if (kaderFilter === "frei") liste = liste.filter((z) => !z.platz && !z.sperre);
    if (kaderFilter === "gesetzt") liste = liste.filter((z) => z.platz);
    if (kaderFilter === "gesperrt") liste = liste.filter((z) => z.sperre);
    const zahl = (z: KaderZeile) =>
      sortKey === "disz" ? z.disz : sortKey === "last" ? z.last : sortKey === "res" ? z.hier?.resistenz ?? null : sortKey === "lasthier" ? z.hier?.last ?? null : z.wert;
    return [...liste].sort((a, b) => {
      if (a.sperre && !b.sperre) return 1;
      if (!a.sperre && b.sperre) return -1;
      if (sortKey === "name") return a.karte.name.localeCompare(b.karte.name, "de");
      const x = zahl(a);
      const y = zahl(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return sortKey === "last" || sortKey === "lasthier" ? x - y : y - x;
    });
  }, [kaderZeilen, playerFilter, kaderFilter, sortKey]);

  const hoverZeile = hoverId ? kaderZeilen.find((z) => z.id === hoverId) ?? null : null;
  /** Wessen Werte die Plätze gerade als Vorschau zeigen: der gezogene Spieler, sonst der gewählte (fest), sonst der unter der Maus. */
  const vorschauId = zieht?.id ?? spielerWahl ?? hoverId ?? null;

  /* ---------------- Bester Platz und lohnende Tausche (Chris, 25.12.) ---------------- */
  // Für den gezeigten Spieler je Disziplin: welcher Platz ist der beste, welcher fast so gut und schont ihn.
  const platzUrteile = useMemo(() => {
    const karte = new Map<string, ReturnType<typeof urteilePlaetze> extends Map<string, infer U> ? U : never>();
    if (!vorschauId) return karte;
    for (const sd of SEITEN) {
      const plaetze = slotsJeSeite[sd].map((slot) => ({
        key: slot.key,
        wert: kannAnsehen(vorschauId, slot.key) ? echtZahl(vorschauId, slot.key) : null,
        last: belastungFuer(vorschauId, slot.key)?.last ?? null,
      }));
      for (const [key, urteil] of urteilePlaetze(plaetze)) karte.set(key, urteil);
    }
    return karte;
  }, [vorschauId, slotsJeSeite, kannAnsehen, echtZahl, belastungFuer]);
  // „Besser möglich“ nur, wo ein Tausch die Aufstellung wirklich verbessert (mit den Zahlen der Karten).
  const tausche = useMemo(
    () =>
      findeTausche({
        slotKeys: slots.map((slot) => slot.key),
        belegung: selections,
        // Wer pausieren soll, wird auch nicht zum Einwechseln vorgeschlagen (wer schon steht, darf umgesetzt werden).
        spielerIds: kaderZeilen
          .filter((z) => !z.sperre && (!pausenGruende.has(z.id) || Object.values(selections).includes(z.id)))
          .map((z) => z.id),
        wert: echtZahl,
        kannSpielen,
      }),
    [slots, selections, kaderZeilen, echtZahl, kannSpielen, pausenGruende],
  );

  /* ---------------- Vierergruppe: alle drei Gegner (21.11.) ---------------- */
  const podEintrag = spieltagsGegner?.find((x) => x.disciplineSide === seite && x.art === "pod") ?? null;
  const podGegnerNamen = podEintrag?.gegnerNamen ?? [];
  // Jeder der drei Mitspieler einzeln geschätzt (Spanne seiner Ø Stärke), für beide Disziplinen: Kopf (ein Feld je Team) und
  // Waage (Schnitt der drei) lesen dieselben Zahlen.
  const gruppenSpannen = useMemo(() => {
    const karte: Record<Seite, Map<string, { min: number; max: number }>> = { d1: new Map(), d2: new Map() };
    if (!context) return karte;
    for (const s of SEITEN) {
      const id = (s === "d1" ? context.matchdayContract?.discipline1 : context.matchdayContract?.discipline2)?.disciplineId ?? null;
      const ids = spieltagsGegner?.find((x) => x.disciplineSide === s && x.art === "pod")?.gegnerTeamIds ?? [];
      if (!id || ids.length < 2) continue;
      const slotCount = slots.filter((slot) => slot.disciplineSide === s).length;
      for (const gegnerTeamId of ids) {
        try {
          const g = schaetzeGegnerAufstellung({
            gameState: context.gameState,
            eigenesTeamId: context.team.id,
            seasonId: context.season.id,
            matchdayId: context.matchday.id,
            seiten: [{ seite: s, disciplineId: id, slotCount }],
            gegnerTeamId,
          });
          const schnitt = g.status === "geschaetzt" ? g.seiten[s]?.schnitt ?? null : null;
          if (schnitt) karte[s].set(gegnerTeamId, schnitt);
        } catch {
          // Ohne Schätzung bleibt das Feld bei „–“.
        }
      }
    }
    return karte;
  }, [context, slots, spieltagsGegner]);
  const podSchnitt = useMemo(() => {
    if ((podEintrag?.gegnerTeamIds?.length ?? 0) < 2) return null;
    const spannen = [...gruppenSpannen[seite].values()];
    if (spannen.length === 0) return { min: null, max: null };
    const mittel = (zahlen: number[]) => zahlen.reduce((a, b) => a + b, 0) / zahlen.length;
    return { min: mittel(spannen.map((x) => x.min)), max: mittel(spannen.map((x) => x.max)) };
  }, [gruppenSpannen, seite, podEintrag]);

  /* ---------------- Waage ---------------- */
  const waage = useMemo(() => {
    const liste = slotsJeSeite[seite];
    const eigen = liste.flatMap((slot) => {
      const id = selections[slot.key];
      const wert = id ? eignung(id, seite) : null;
      return wert != null ? [{ slot, wert }] : [];
    });
    const sum = (zahlen: number[]) => zahlen.reduce((a, b) => a + b, 0);
    const eigenSchnitt = eigen.length ? sum(eigen.map((e) => e.wert)) / eigen.length : null;
    // Vorschau: dieselbe Aufstellung, die ein Klick erzeugen würde (mit Tausch, der verdrängte Spieler zählt mit).
    const neu =
      hoverZeile && platzWahl && !hoverZeile.sperre
        ? setzeMitTausch(selections, platzWahl.key, hoverZeile.id, (verdraengter, frei) => kannSpielen(verdraengter, frei))
        : null;
    const schnittVon = (belegung: Record<string, string | null | undefined>, wertVon: (id: string, slotKey: string) => number | null) => {
      const werte = liste.flatMap((slot) => {
        const id = belegung[slot.key];
        const wert = id ? wertVon(id, slot.key) : null;
        return wert != null ? [wert] : [];
      });
      return werte.length ? sum(werte) / werte.length : null;
    };
    const vorschau = neu ? schnittVon(neu, (id) => eignung(id, seite)) : null;
    // Echte Stärke auf dem jeweiligen Platz (die große Zahl); der Balken vergleicht weiter nur die Stärke, weil vom Gegner
    // weder Form noch Karten, Kapitän oder Rolle bekannt sind.
    const echtSchnitt = schnittVon(selections, echtZahl);
    const echtVorschau = neu ? schnittVon(neu, echtZahl) : null;
    const gegnerSeite = gegner.status === "geschaetzt" ? gegner.seiten[seite] ?? null : null;
    const spannen = gegnerSeite?.slots.flatMap((s) => (s.spanne ? [s.spanne] : [])) ?? [];
    const gMin = podSchnitt ? podSchnitt.min : spannen.length ? sum(spannen.map((s) => s.min)) / spannen.length : gegnerSeite?.schnitt?.min ?? null;
    const gMax = podSchnitt ? podSchnitt.max : spannen.length ? sum(spannen.map((s) => s.max)) / spannen.length : gegnerSeite?.schnitt?.max ?? null;
    return { eigenSchnitt, vorschau, echtSchnitt, echtVorschau, gMin, gMax, gMid: gMin != null && gMax != null ? (gMin + gMax) / 2 : null };
  }, [slotsJeSeite, seite, selections, eignung, echtZahl, hoverZeile, platzWahl, gegner, podSchnitt, kannSpielen]);

  /* ---------------- Prüfung ---------------- */
  const blockierend = useMemo(() => errors.filter((code) => code !== "lineup_draft_is_locked"), [errors]);
  const gesperrtHinweis = errors.find((code) => code === "lineup_draft_is_locked") ?? null;
  const pruefsaetze = useMemo<Pruefsatz[]>(
    () =>
      bauePruefsaetze({
        finishItems: lineupFinishItems,
        slotIssues: slotIssuesByKey,
        slots,
        selections,
        slotName,
        playerName: spielerName,
        fehlerCodes: blockierend,
        gesperrtHinweis,
        kaderLueckeSatz: rosterShortfall ? `${rosterShortfall.headline} ${rosterShortfall.detail}` : null,
        captainSeiten: captains.d1 ? { mit: "d1", ohne: "d2" } : { mit: "d2", ohne: "d1" },
      }),
    [lineupFinishItems, slotIssuesByKey, slots, selections, slotName, spielerName, blockierend, gesperrtHinweis, rosterShortfall, captains],
  );
  const fehlerAnzahl = pruefsaetze.filter((s) => s.ton === "fehler").length;
  const warnAnzahl = pruefsaetze.filter((s) => s.ton === "warnung").length;
  const abgegeben = lineupSaveCta.label === "Arena bereit";
  const gesperrt = !lineupReadyToSave || fehlerAnzahl > 0;

  const springe = (slotKey?: string) => {
    if (!slotKey) return;
    const slot = slots.find((entry) => entry.key === slotKey);
    if (slot) setSeite(slot.disciplineSide);
    setAuswahl({ art: "platz", slotKey });
    onActiveSlotChange(slotKey);
    setKontextTab("rolle");
  };
  // Prüfung (16.12., Chris): jeder Hinweis führt zur Stelle, an der man ihn behebt. Captain und Kader haben keinen Platz,
  // deshalb eigene Sprünge; der Captain-Wähler ist per id erreichbar und wird nach dem Umschalten angesprungen.
  const springeZiel = (ziel: PruefZiel) => {
    if (ziel.art === "reiter") {
      setKontextTab(ziel.reiter);
      return;
    }
    if (ziel.art === "captain") {
      setSeite(ziel.seite);
      setKontextTab("rolle");
      window.setTimeout(() => {
        const el = document.getElementById(`elm-capwahl-${ziel.seite}`);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        (el as HTMLSelectElement | null)?.focus();
      }, 60);
      return;
    }
    if (ziel.art === "team") {
      // Ohne Sprung zur Teamseite bleibt der Reiter Form & Moral als nächste Stelle.
      if (onOpenTeamForderungen) onOpenTeamForderungen();
      else setKontextTab("formmoral");
      return;
    }
    // Kader: auf dem Handy das Kader-Blatt, am Bildschirm die Kaderliste im Blick.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) setBlatt("kader");
    else document.querySelector<HTMLElement>('[data-testid="elm-kader"]')?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  // Festgelegte Aufstellung (Disziplin 1 gewertet) fuehrt immer zur Arena, auch wenn inzwischen jemand verletzt ist.
  const zurArena = abgegeben && (arenaReady || abgabeFest) && onNavigateArena != null;
  const abgabeKlick = () => {
    if (abgegeben) {
      if (zurArena) onNavigateArena?.();
      return;
    }
    if (gesperrt) {
      setKontextTab("pruefung");
      setBlatt("kontext");
      setRuettel(true);
      window.setTimeout(() => setRuettel(false), 350);
      return;
    }
    onSaveDraft();
  };

  // Hauptaktion im Taktgeber (Regieband): dieselbe Abgabe, nur an EINER Stelle als Knopf.
  const abgabeLabel = isSavingLineup && !isReadOnly ? "Speichert …" : isReadOnly ? "Nur ansehen" : abgegeben ? (zurArena ? "Zur Arena" : "Abgegeben") : gesperrt ? "Abgabe gesperrt" : "Abgeben";
  const abgabeRef = useRef(abgabeKlick);
  abgabeRef.current = abgabeKlick;
  useEffect(() => {
    setEinsatzlisteAbgabe({
      label: abgabeLabel,
      title: lineupSaveCta.detail,
      statusClass: abgegeben ? "is-ready" : gesperrt ? "is-blocked" : warnAnzahl > 0 ? "is-warning" : "is-ready",
      busy: isSavingLineup && !isReadOnly,
      onClick: () => {
        if (!isReadOnly && !isBusy) abgabeRef.current();
      },
    });
  }, [abgabeLabel, lineupSaveCta.detail, abgegeben, gesperrt, warnAnzahl, isReadOnly, isBusy, isSavingLineup]);
  useEffect(() => () => setEinsatzlisteAbgabe(null), []);
  // Abgegeben und startklar: die Arena-Dateien (Hülle, Skripte, Motor ~2,5 MB) schon jetzt in den Cache holen, damit der Klick
  // auf „Zur Arena“ nicht erst dann zu laden beginnt (19.12., Arena-Start). Idempotent, nur Vorladen.
  useEffect(() => {
    if (abgegeben && arenaReady) vorladeArenaDateien();
  }, [abgegeben, arenaReady]);

  /* ---------------- Rendern ---------------- */
  /* ---------------- Form + Moral (18.11.) ---------------- */
  // Rang des EIGENEN Teams je Disziplin (Kopf): vor der Wertung Kaderstärke, danach Saisonrang; Liga groß, alle klein.
  // Offene Einsatz-Versprechen (Brief-Zusage und Kaderrolle) je Spieler des eigenen Teams.
  const versprochen = useMemo(() => (gs && eigenTeamId ? einsatzVersprechenFuer(gs, eigenTeamId) : new Map<string, EinsatzVersprechen[]>()), [gs, eigenTeamId]);
  const diszIdD1 = disziplin("d1")?.disciplineId ?? null;
  const diszRangD1 = useMemo<DisziRang | null>(() => (gs && eigenTeamId && diszIdD1 ? berechneDisziRang(gs, eigenTeamId, diszIdD1) : null), [gs, eigenTeamId, diszIdD1]);
  const diszIdD2 = disziplin("d2")?.disciplineId ?? null;
  const diszRangD2 = useMemo<DisziRang | null>(() => (gs && eigenTeamId && diszIdD2 ? berechneDisziRang(gs, eigenTeamId, diszIdD2) : null), [gs, eigenTeamId, diszIdD2]);
  // Gegner-Rang je Disziplin (Kopf): Duell ein Gegner, Vierergruppe alle drei (Plan: `spieltagsGegner`).
  const gegnerRaengeJeSeite = useMemo(() => {
    const karte: Record<Seite, GegnerRangZeile[]> = { d1: [], d2: [] };
    if (!gs) return karte;
    for (const [s, id] of [["d1", diszIdD1], ["d2", diszIdD2]] as const) {
      const eintrag = spieltagsGegner?.find((e) => e.disciplineSide === s);
      const ids = eintrag?.gegnerTeamIds ?? [];
      if (!id || ids.length === 0) continue;
      try {
        karte[s] = berechneGegnerRaenge(gs, ids, id);
      } catch {
        karte[s] = [];
      }
    }
    return karte;
  }, [gs, spieltagsGegner, diszIdD1, diszIdD2]);
  const formMoralVon = useMemo(() => {
    const karte = new Map<string, FormMoralAnzeige>();
    const dis = (seite === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2) ?? null;
    const pfad = wertungsPfad(gs, dis?.disciplineId);
    for (const [aid, k] of rosterCardByActivePlayerId) karte.set(aid, baueFormMoralAnzeige(gs, k.id, { pfad, regeln: context?.formMoralRegeln }));
    return karte;
  }, [gs, rosterCardByActivePlayerId, seite, context?.matchdayContract, context?.formMoralRegeln]);
  const fmVon = (aid: string | null | undefined) => (aid ? formMoralVon.get(aid) ?? null : null);
  const warumFormMoral = (id: string) => {
    setWarumId(id);
    setKontextTab("formmoral");
    setBlatt("kontext");
  };
  const disziplinNameVon = (id: string) => disziplinAnzeigeName(id, (gs?.disciplines ?? []).find((d) => d.id === id)?.name ?? id);
  const ursachenVon = (aid: string): UrsachenZeile[] => {
    const k = rosterCardByActivePlayerId.get(aid);
    return k ? moralUrsachen(gs, k.id, context?.team.id ?? null) : [];
  };
  // Karten-Wirkung je Seite aus DERSELBEN Funktion wie die Wertung (calculateFormModifierForSide);
  // die Auswahl kommt aus den Formkarten-Dropdowns.
  const kartenWirkungJeSeite = useMemo(() => {
    const ergebnis = {} as Record<Seite, ReturnType<typeof berechneKartenWirkung> | null>;
    for (const sd of SEITEN) {
      const steuerung = formCardControlsBySide?.[sd] ?? null;
      const d = (sd === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2) ?? null;
      if (!steuerung || !d || !context) {
        ergebnis[sd] = null;
        continue;
      }
      const spielerIds = slots
        .filter((slot) => slot.disciplineSide === sd)
        .map((slot) => selections[slot.key])
        .filter((aid): aid is string => Boolean(aid))
        .map((aid) => rosterCardByActivePlayerId.get(aid)?.id)
        .filter((id): id is string => Boolean(id));
      ergebnis[sd] = berechneKartenWirkung({
        gameState: gs,
        side: sd,
        disciplineId: d.disciplineId,
        disciplineCategory: d.category,
        formCards: context.formCards ?? [],
        primaryCardId: steuerung.primarySelectedId,
        secondaryCardId: steuerung.secondarySelectedId,
        playerIds: spielerIds,
        rosterPlayers: context.rosterPlayers,
        regeln: context.formMoralRegeln,
      });
    }
    return ergebnis;
  }, [formCardControlsBySide, context, slots, selections, rosterCardByActivePlayerId, gs]);
  /** Sortierung nach Form, Moral und Richtungswechsel; gesperrte Spieler bleiben unten. */
  const sichtbar = useMemo(() => {
    const frei = sichtbarBasis.filter((z) => !z.sperre);
    const gesperrt = sichtbarBasis.filter((z) => z.sperre);
    if (sortKey === "form" || sortKey === "moral") {
      const wertVon = (z: KaderZeile): number | null => (sortKey === "form" ? formMoralVon.get(z.id)?.form : formMoralVon.get(z.id)?.moral) ?? null;
      frei.sort((a, b) => {
        const x = wertVon(a);
        const y = wertVon(b);
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return y - x;
      });
    }
    if (sortUmgekehrt) frei.reverse();
    return [...frei, ...gesperrt];
  }, [sichtbarBasis, sortKey, sortUmgekehrt, formMoralVon]);
  const kartenFuerSpieler = (sd: Seite, playerId: string | undefined) =>
    playerId ? kartenWirkungJeSeite[sd]?.spieler.find((x) => x.playerId === playerId)?.zerlegung ?? null : null;

  // AUSRUESTUNG (Phase 2, 06.12.): der flache Eignungs-Aufschlag der getragenen Teile, aus DERSELBEN Funktion, die der Arena-Adapter in den
  // Formkanal bucht (`ausruestungWirkung`, gleicher Spieltag, gleiche Verletzungs-Halbierung). Ohne Teile 0: nichts aendert sich.
  const ausruestungMatchdayId = context?.matchday?.id ?? context?.matchdayId ?? null;
  const ausruestungVon = (playerId: string, disziplinId: string) =>
    gs && eigenTeamId && gs.ausruestung
      ? ausruestungWirkung(gs, eigenTeamId, playerId, disziplinId, ausruestungMatchdayId, { verletzt: heuteVerletztGebucht.has(playerId) })
      : null;

  // Waffen-Blatt (Breaking): Escape oder Klick daneben schliesst es.
  useEffect(() => {
    if (!waffenOffen && !anweisungOffen) return undefined;
    const zu = () => { setWaffenOffen(null); setAnweisungOffen(null); };
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") zu(); };
    const klick = (e: PointerEvent) => { if (!(e.target as HTMLElement | null)?.closest?.(".elm-waffen")) zu(); };
    document.addEventListener("keydown", taste);
    document.addEventListener("pointerdown", klick);
    return () => { document.removeEventListener("keydown", taste); document.removeEventListener("pointerdown", klick); };
  }, [waffenOffen, anweisungOffen]);
  if (!context) {
    return (
      <div
        className="bc elm"
        data-testid="lineup-modern"
        onClick={(event) => {
          // Klick ins Leere hebt die Auswahl auf; alles, was selbst etwas tut, ist ausgenommen.
          const ziel = event.target as Element;
          if (auswahl.art !== "nichts" && !ziel.closest("button, a, input, select, label, summary, [role=button], [role=tab], .elm-slot, .elm-vsl, .elm-kader, .elm-kontext, .elm-unten")) klick({ typ: "leeren" });
        }}
      >
        {isBusy ? (
          <p className="elm-leer" role="status" aria-busy="true">Spieltag-Kontext wird geladen…</p>
        ) : (
          <div className="elm-leer" role="alert" data-testid="lineup-context-unavailable">
            <p>Die Taktik liess sich fuer diesen Spieltag nicht aufbauen.</p>
            {errors.length > 0 ? <p>{uebersetzeLineupFehlerListe(errors).join(" · ")}</p> : <p>Es kam kein Spieltags-Kontext. Bitte die Seite neu laden.</p>}
          </div>
        )}
      </div>
    );
  }

  /* ---------------- Vierergruppe bzw. ganze Liga (Staffel) im Kopf (25.12.): Logo, Kürzel, Disziplin-Rang und Ø Stärke je Team ---------------- */
  const istVierergruppe = (s: Seite) => spieltagsGegner?.some((x) => x.disciplineSide === s && x.art === "pod") ?? false;
  const feldVon = (s: Seite): KopfTeamFeld[] | null => {
    const gegnerZeilen = gegnerRaengeJeSeite[s];
    const teamId = context?.team.id;
    if (!gs || !teamId || !istVierergruppe(s) || gegnerZeilen.length === 0) return null;
    const rang = s === "d1" ? diszRangD1 : diszRangD2;
    const eigen: GegnerRangZeile = {
      teamId,
      name: context.team.name,
      kuerzel: gs.teams.find((t) => t.teamId === teamId)?.shortCode ?? teamId,
      liga: rang?.liga ?? null,
      ligaName: rang?.ligaName ?? null,
      gesamt: rang?.gesamt ?? null,
      gesamtVon: rang?.gesamtVon ?? null,
      quelle: rang?.quelle ?? null,
    };
    // Eigene Ø Stärke wie in der Waage („Wir · Ø Stärke“), ohne Boni wie bei den Gegnern.
    const werte = slotsJeSeite[s].flatMap((slot) => {
      const id = selections[slot.key];
      const wert = id ? eignung(id, s) : null;
      return wert != null ? [wert] : [];
    });
    return ordneVierergruppe(eigen, gegnerZeilen).map((z) => {
      const spanne = z.eigen ? null : gruppenSpannen[s].get(z.teamId) ?? null;
      const staerke = z.eigen ? (werte.length ? f0(werte.reduce((a, b) => a + b, 0) / werte.length) : "–") : spanne ? `${f0(spanne.min)}–${f0(spanne.max)}` : "–";
      const platz = z.liga ?? z.gesamt;
      return {
        teamId: z.teamId,
        name: z.name,
        kuerzel: z.kuerzel,
        logo: getStaticTeamLogoUrl(z.teamId) ?? gs.teams.find((t) => t.teamId === z.teamId)?.logoPath ?? null,
        rang: platz != null ? `${platz}.` : "–",
        staerke,
        eigen: z.eigen,
        titel: `${z.name}: ${platz != null ? `Rang ${z.liga != null && z.ligaName ? `${z.liga}. in ${z.ligaName}` : `${platz}.`}` : "noch ohne Rang"}${z.liga != null && z.gesamt != null && z.gesamtVon != null ? `, ${z.gesamt}. von ${z.gesamtVon}` : ""} (${z.quelle === "saison" ? "Saisonwertung" : "Kaderstärke"}). Ø Stärke ${staerke}${z.eigen ? " (deine Aufstellung, ohne Boni)" : " geschätzt, Boni noch unbekannt"}.`,
      };
    });
  };
  const stufe = getDisciplineIntensity(seite);
  const dSeite = disziplin(seite);
  const form = formation[seite];
  const rollenZeile = (slotKey: string) => rollenName(slotRoleByKey.get(slotKey)?.label ?? "Platz");

  // Staffel: Badge am Nehmer, solange das Paar direkt benachbart steht (wie klassisch).
  const staffelPaar = new Map<string, { spiele: number; geber: string }>();
  if (dSeite?.disciplineId === "staffel" && staffelPairGamesByKey) {
    const besetzt = slotsJeSeite[seite].flatMap((slot) => (selections[slot.key] ? [{ key: slot.key, id: selections[slot.key]! }] : []));
    for (let i = 1; i < besetzt.length; i += 1) {
      const spiele = staffelPairGamesByKey[`${rosterCardByActivePlayerId.get(besetzt[i - 1]!.id)?.id}>${rosterCardByActivePlayerId.get(besetzt[i]!.id)?.id}`] ?? 0;
      if (spiele > 0) staffelPaar.set(besetzt[i]!.key, { spiele, geber: spielerName(besetzt[i - 1]!.id) });
    }
  }

  const geteiltFeld = form.definition.gegner === "spiegel-y";
  const diszFarbe = diszFarbeVon(dSeite?.category) ?? "var(--bc-gold)";
  // Vorschau-Leiste: dieselbe Liste rechts (Bildschirm) und am Fuß des Feldes (Handy, dort ist der Kontext ein Blatt).
  const vorschauLeiste = (ort: "feld" | "rand") =>
    vorschauId && rosterCardByActivePlayerId.get(vorschauId) ? (
      <div className={`elm-vsl is-${ort}${spielerWahl === vorschauId ? " is-fest" : ""}`} data-testid={ort === "rand" ? "elm-vorschau-leiste" : "elm-vorschau-leiste-handy"}>
        {spielerWahl === vorschauId ? (
          <button type="button" className="elm-vsl__zu" aria-label="Auswahl aufheben" onClick={() => klick({ typ: "leeren" })}>×</button>
        ) : null}
        <span className="elm-vsl__k">
          <SpielerBildLink id={rosterCardByActivePlayerId.get(vorschauId)?.id}><Por klasse="elm-vsl__por" url={rosterCardByActivePlayerId.get(vorschauId)?.portraitUrl} name={spielerName(vorschauId)} /></SpielerBildLink>
          <span>
            <b><SpielerLink id={rosterCardByActivePlayerId.get(vorschauId)?.id}>{spielerName(vorschauId)}</SpielerLink></b>
            <small>Stärke · Ausdauer auf jedem Platz</small>
          </span>
        </span>
        {SEITEN.map((s) => {
          const d = disziplin(s);
          if (!d) return null;
          const cap = slotsJeSeite[s].map((slot) => kapitaenDrueben(vorschauId, slot.key)).find(Boolean) ?? null;
          return (
            <span key={s} className="elm-vsl__d">
              <em>
                {d.displayName}
                {cap ? <small data-testid={`elm-vsl-cap-${s}`}>Ansicht. {spielerName(vorschauId)} ist Kapitän bei {disziplin(cap)?.displayName}, erst dort einen anderen Kapitän wählen.</small> : null}
              </em>
              <span className="elm-vsl__ps">
                {slotsJeSeite[s].map((slot) => {
                  const ok = kannSpielen(vorschauId, slot.key);
                  const sichtbar = kannAnsehen(vorschauId, slot.key);
                  const b = belastungFuer(vorschauId, slot.key);
                  const u = platzUrteile.get(slot.key)?.art;
                  return (
                    <button
                      type="button"
                      key={slot.key}
                      disabled={!ok || !kannBedienen || spielerWahl !== vorschauId || selections[slot.key] === vorschauId}
                      onClick={() => klick({ typ: "einsetzen", slotKey: slot.key })}
                      className={`elm-vsl__p${ok ? "" : " is-aus"}${selections[slot.key] === vorschauId ? " is-hier" : ""}${u === "bester" ? " is-bester" : u === "schont" ? " is-schont" : ""}`}
                      data-bc-tip={`${slotName(slot.key)}: ${sichtbar ? `echte Stärke ${f1(echtZahl(vorschauId, slot.key))}, Ausdauerkosten ${b ? ZAHL.format(b.last) : "–"}${b?.zusatzText ? ` (${b.zusatzText})` : ""}${ok && spielerWahl === vorschauId && selections[slot.key] !== vorschauId ? ". Klick: hier einsetzen" : ""}` : "nicht einsetzbar"}`}
                    >
                      {u === "bester" || u === "schont" ? <i className="elm-vsl__z">{u === "bester" ? "★" : "♥"}</i> : null}
                      <BcMarke farbe={slotFarbe(slot.slotIndex)}>{rollenZeile(slot.key)}</BcMarke>
                      <b className="bc-t">{sichtbar ? f1(echtZahl(vorschauId, slot.key)) : "–"}</b>
                      {sichtbar ? <LastZahl b={b} /> : null}
                    </button>
                  );
                })}
              </span>
            </span>
          );
        })}
      </div>
    ) : null;
  /** Vorschlag je freiem Platz der gezeigten Disziplin: jeder Spieler höchstens einmal. */
  const vorschlaege = vorschlaegeJePlatz(
    slots.filter((s) => s.disciplineSide === seite && !selections[s.key]).map((s) => ({ key: s.key, kandidaten: kandidatenFuer(s.key) })),
    (id) => pausenGruende.has(id),
  );
  const platzKarte = (slot: (typeof slots)[number]) => {
    const id = selections[slot.key] ?? "";
    const karte = id ? rosterCardByActivePlayerId.get(id) ?? null : null;
    const vorschau = slotPreviewByKey.get(slot.key) ?? null;
    const meta = id ? getSelectedOptionMeta(id) : null;
    const last = meta?.fatigueCount ?? karte?.fatigueCount ?? null;
    const issues = slotIssuesByKey.get(slot.key) ?? [];
    const hatFehler = issues.some((i) => i.tone === "blocked" && i.label !== "Hier weiter" && i.label !== "Offen") || (id !== "" && verletzte.has(id));
    const kosten = id ? gold.kostenVon(id, slot.key) : null;
    const istGold = id !== "" && kosten != null && kosten <= GOLD_TOLERANZ;
    const tausch = id ? tausche.get(slot.key) ?? null : null;
    const urteil = vorschauId ? platzUrteile.get(slot.key) ?? null : null;
    const urteilText = urteil ? (urteil.art === "bester" ? "Bester Platz" : urteil.art === "schont" ? "Fast so gut, schont ihn" : `−${f1(urteil.abstand)} zum besten`) : "";
    const urteilHinweis = urteil
      ? urteil.art === "bester"
        ? `Der stärkste Platz für ${spielerName(vorschauId!)} in dieser Disziplin.`
        : urteil.art === "schont"
          ? `Nur ${f1(urteil.abstand)} schwächer als der beste Platz, aber ${f1(urteil.ersparnis)} weniger Ausdauer.`
          : `${f1(urteil.abstand)} schwächer als der beste Platz.`
      : "";
    const bester = !id ? vorschlaege.get(slot.key) ?? null : null;
    const ist = platzWahl?.key === slot.key;
    const istSpieler = id !== "" && spielerWahl === id;
    // Klick auf die Karte: der Spieler wird nur angesehen; der leere Platz nimmt den gewählten Spieler oder wird selbst gewählt.
    const karteKlick = () => {
      klick(id ? { typ: "spieler", id } : { typ: "leererPlatz", slotKey: slot.key });
      if (!id && !spielerWahl && typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) setBlatt("kader");
    };
    const paar = staffelPaar.get(slot.key);
    const eigeneLast = id ? belastungFuer(id, slot.key) : null;
    // Arena-Wert (29.11.): dieselbe Rechnung wie die Adapter; der Captain-Zuschlag ist darin der Schritt "kapitaen" (gezeigt = gebucht).
    const arenaWert = id ? arenaWertFuer(id, slot.key) : null;
    const zahl = arenaWert ? platzZahl(arenaWert) : null;
    const bausteine = arenaWert ? platzBausteine(arenaWert) : [];
    const rollenAufschlag = arenaWert?.rolle?.aufschlag ?? vorschau?.projected.roleModifier ?? null;
    const glyphe = rollenAufschlag != null && id ? passungsGlyphe(rollenAufschlag) : null;
    const captainArena = arenaWert ? arenaWert.schritte.find((schritt) => schritt.art === "kapitaen")?.delta || null : null;
    const captainText = kapitaenBonusText(context?.gameState ?? null, context?.matchday?.id ?? context?.matchdayId);
    const heuteVerletzt = Boolean(arenaWert?.verletzt);
    // Unter v2 hängt das Risiko am Platz (gezeigt = gebucht), sonst die platzunabhängige Projektion.
    const risiko =
      belastungsRegel === "v2" && eigeneLast
        ? { riskPercent: eigeneLast.risikoProzent }
        : meta?.injuryRiskProjection?.[getDisciplineIntensity(slot.disciplineSide)] ?? null;
    const risikoStufe = risiko ? verletzungsStufe(risiko.riskPercent) : null;
    const z = karte ? kartenFuerSpieler(seite, karte.id) : null;
    const kartenGebucht = Boolean(kartenWirkungJeSeite[seite]?.buchung.gebucht);
    const fm = id ? fmVon(id) : null;
    const vsKarte = vorschauId ? rosterCardByActivePlayerId.get(vorschauId) ?? null : null;
    const vsLast = vorschauId ? belastungFuer(vorschauId, slot.key) : null;
    const vsAufschluesselung = vorschauId && kannAnsehen(vorschauId, slot.key) ? arenaWertFuer(vorschauId, slot.key) : null;
    const vsWert = vsAufschluesselung ? platzZahl(vsAufschluesselung) : null;
    const vsSpielbar = vorschauId ? kannSpielen(vorschauId, slot.key) : false;
    const vsSichtbar = vorschauId ? kannAnsehen(vorschauId, slot.key) : false;
    const vsCap = vorschauId && vsSichtbar ? kapitaenDrueben(vorschauId, slot.key) : null;
    const vsCapText = vsCap ? `Kapitän bei ${disziplin(vsCap)?.displayName ?? "der anderen Disziplin"}` : null;
    const warum = () => {
      setWarumId(id);
      setKontextTab("formmoral");
      setBlatt("kontext");
    };
    const jetzt = last != null ? Math.max(0, Math.min(100, last)) : 0;
    const dazu = eigeneLast ? Math.max(0, Math.min(100 - jetzt, eigeneLast.fatigueNachher - eigeneLast.fatigueVorher)) : 0;
    const stufenName = jetzt >= 65 ? "is-hoch" : jetzt >= 40 ? "is-mittel" : "";
    const klassen = ["elm-slot", id ? "" : "is-offen", ist ? "is-gew" : "", istSpieler ? "is-spieler" : "", zieht && kannBedienen ? "is-ziel" : "", hatFehler ? "is-fehl" : "", id !== "" && verletzte.has(id) ? "is-verl" : "", vorschauId ? "has-vs" : "", vorschauId && vorschauId !== id && vsKarte ? "has-band" : "", urteil ? `urteil-${urteil.art}` : "", karte?.className && klassenFarbeVon(karte.className) ? "has-kl" : ""].filter(Boolean).join(" ");
    return (
      <div
        key={slot.key}
        id={`lineup-slot-${slot.key}`}
        role="button"
        tabIndex={0}
        className={klassen}
        style={{ "--pc": diszFarbe, "--rk": klassenFarbeVon(karte?.className) } as React.CSSProperties}
        data-testid={`elm-slot-${slot.key}`}
        data-sk={slot.key}
        aria-label={`${slotName(slot.key)}${karte ? `: ${karte.name}` : ": offen"}`}
        draggable={Boolean(id) && kannBedienen}
        onDragStart={(event) => {
          if (!id || !kannBedienen) return event.preventDefault();
          event.dataTransfer.setData("text/plain", id);
          event.dataTransfer.effectAllowed = "move";
          setZieht({ id, von: slot.key });
        }}
        onDragEnd={() => setZieht(null)}
        onDragOver={(event) => zieht && kannBedienen && event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (zieht) setzeAuf(slot.key, zieht.id);
          setZieht(null);
        }}
        onClick={karteKlick}
        onKeyDown={(event) => {
          if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            karteKlick();
          }
        }}
      >
        {id !== "" && verletzte.has(id) ? <AusfallZeichen gesperrt={Boolean(karte?.gesperrt)} neuzugang={Boolean(karte?.neuzugang)} verweigert={Boolean(karte?.verweigert)} torwache={Boolean(karte?.torwache)} klasse="elm-aus--slot" testid={`elm-ausfall-${slot.key}`} hinweis={verletztHinweis(gs, id)} /> : null}
        <span
          className="elm-slot__ro"
          role="button"
          tabIndex={0}
          aria-pressed={ist}
          data-testid={`elm-platzwahl-${slot.key}`}
          data-bc-tip={`${ist ? "Auswahl aufheben" : "Platz wählen"}: links stehen dann alle Spieler mit ihren Werten für ${rollenZeile(slot.key)}.`}
          onClick={(event) => {
            event.stopPropagation();
            klick({ typ: "platzTitel", slotKey: slot.key });
            if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) setBlatt("kader");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              klick({ typ: "platzTitel", slotKey: slot.key });
            }
          }}
        >
          <span className="elm-slot__rolle">{rollenZeile(slot.key)}</span>
          {id && captains[slot.disciplineSide] === id ? (
            <span className="elm-slot__cap" data-bc-tip={captainArena != null ? `Kapitän: ${captainText ? `${captainText} Stärke` : "Bonus auf die Stärke"} in der Arena${heuteVerletzt ? " (verletzt: aus der halben Stärke)" : ""}` : "Kapitän"}>
              C
            </span>
          ) : null}
          {paar ? <span className="elm-slot__lf" data-bc-tip={`Übernimmt den Stab von ${paar.geber}`}>{paar.spiele}× eingespielt</span> : null}
          {karte ? <ZusageMarke liste={versprochen.get(karte.id)} klasse="elm-zusage--slot" zahl testid={`elm-zusage-slot-${slot.key}`} /> : null}
          {heuteVerletzt ? (
            <span className="elm-slot__verl" data-testid={`elm-verletzt-${slot.key}`} data-bc-tip={`${verletzungsAngabeFuer(gs, id)?.satz ?? "Hat sich an diesem Spieltag verletzt"}: tritt heute mit 50 % von Stärke und Attributen an (Arena und Wertung gleich). Danach gesperrt.`}>
              verletzt · ×50 %
            </span>
          ) : null}
          <span className="elm-slot__marke">
            {karte ? <LeidenMarken gameState={gs} playerId={karte.id} viewerTeamId={eigenTeamId} groesse={16} /> : null}
            {urteil && (urteil.art !== "rest" || vorschauId === id) ? (
              <span className={`elm-slot__urteil is-${urteil.art}`} data-testid={`elm-urteil-${slot.key}`} data-bc-tip={urteilHinweis}>
                {urteil.art === "bester" ? "★ Bester Platz" : urteil.art === "schont" ? "♥ Schont ihn" : `−${f1(urteil.abstand)}`}
              </span>
            ) : null}
            {!urteil && istGold && !tausch ? <i className="elm-slot__raute" data-bc-tip="Bestbesetzung: So stellt die beste Verteilung des ganzen Kaders diesen Platz." /> : null}
          </span>
          {karte && kannBedienen ? (
            <button
              type="button"
              className="elm-slot__weg"
              aria-label={`${karte.name} aus dem Platz nehmen`}
              onClick={(event) => {
                event.stopPropagation();
                onClearSlot(slot.key);
              }}
            >
              <BcIcon name="x" />
            </button>
          ) : null}
        </span>
        {karte ? (
          <>
            {tausch && !vorschauId ? (
              <span
                className="elm-slot__besser"
                data-testid={`elm-besser-${slot.key}`}
                data-bc-tip={`Besser möglich: ${spielerName(tausch.spielerId)} ${tausch.vonSlot ? `und ${karte.name} tauschen die Plätze (${slotName(tausch.vonSlot)})` : `statt ${karte.name}`}. Die Aufstellung gewinnt ${f1(tausch.gewinn)} echte Stärke.`}
              >
                ▲ <b><SpielerLink id={rosterCardByActivePlayerId.get(tausch.spielerId)?.id} als="span">{spielerName(tausch.spielerId)}</SpielerLink></b> +{f1(tausch.gewinn)}
              </span>
            ) : null}
            <span className="elm-slot__bild">
              <SpielerBildLink id={karte.id}><SpielerKreis klasse="elm-slot__por" spielerId={karte.id} url={karte.portraitUrl} name={karte.name} /></SpielerBildLink>
              <span className="elm-slot__kl">
                {karte.className ? (
                  <span className="elm-kl" style={{ "--kl": klassenFarbeVon(karte.className) ?? "var(--bc-stumm)" } as React.CSSProperties} data-bc-tip={`Klasse ${karte.className}`}>
                    <KlasseIkon klasse={karte.className} size="1.25em" />
                  </span>
                ) : null}
                {fm ? (
                  <button type="button" className="fm-wz" data-testid={`fm-marke-${slot.key}`} onClick={(event) => { event.stopPropagation(); warum(); }} data-bc-tip="Warum? Form und Moral dieses Spielers">
                    <FormMoralMarke a={fm} />
                  </button>
                ) : null}
              </span>
            </span>
            <span className="elm-slot__wer">
              <PassendText mindest={0.55} className="elm-slot__nm" data-bc-tip={karte.name}>
                <NamenLink als="span" onOpen={() => onOpenPlayer(karte.id, karte.activePlayerId)} titel={`${karte.name} · Spielerprofil öffnen`} testId="elm-slot-name">
                  {karte.name}
                </NamenLink>
              </PassendText>
              <button
                type="button"
                className={`elm-slot__zahl${heuteVerletzt ? " is-verl" : ""}`}
                data-testid={`elm-arenawert-${slot.key}`}
                data-bc-tip={arenaWert ? `${arenaWertKurztext(arenaWert)}. Damit rechnet die Arena. Klick: Aufschlüsselung.` : undefined}
                onClick={(event) => {
                  event.stopPropagation();
                  warum();
                }}
              >
                <strong className="bc-t">{f1(zahl)}</strong>
                <small>echte Stärke</small>
              </button>
            </span>
            {bausteine.length > 0 ? (
              <span className="elm-bau" data-testid={`elm-bau-${slot.key}`}>
                {bausteine.map((b) => {
                  const basis = b.id === "staerke";
                  const ton = basis ? "is-basis" : b.wert > 0.049 ? "is-plus" : b.wert < -0.049 ? "is-minus" : "";
                  const zusatz =
                    b.id === "rolle" && glyphe
                      ? ` Passung ${glyphe}.`
                      : b.id === "formkarte" && z && kartenGebucht
                        ? ` ${vz(z.alle)} für alle, ${vz(z.traeger)} Farbbonus, ${vz(z.form)} Form${z.gegen ? `, ${vz(z.gegen)} Gegenfarbe` : ""}.`
                        : "";
                  return (
                    <span key={b.id} className={`elm-bau__k ${ton}`} data-kachel={b.id} data-bc-tip={b.anzeige ? `${b.wort}: ${b.satz}. Hier ${vz(b.wert)} Punkte.` : `${b.wort}: ${basis ? f1(b.wert) : vz(b.wert)}. ${b.satz}${zusatz}`}>
                      <small>{b.wort}</small>
                      <b className="bc-t">{basis ? f0(b.wert) : b.anzeige ?? vz(b.wert)}</b>
                    </span>
                  );
                })}
              </span>
            ) : null}
            <span className="elm-vital">
              <span
                className="elm-vital__k"
                data-testid={`elm-ausdauer-${slot.key}`}
                data-bc-tip={eigeneLast ? `Verbrauch dieses Einsatzes: ${ZAHL.format(eigeneLast.last)} Ausdauer. Erschöpfung vorher ${Math.round(eigeneLast.fatigueVorher)}, nachher ${Math.round(eigeneLast.fatigueNachher)}.` : undefined}
              >
                <small>Ausdauer</small>
                <b>{eigeneLast ? <LastZahl b={eigeneLast} verbrauch /> : "–"}</b>
                <span className={`elm-ersch ${stufenName}`} role="img" aria-label={`Erschöpfung ${Math.round(jetzt)} von 100${dazu > 0 ? `, nach diesem Einsatz ${Math.round(jetzt + dazu)}` : ""}`} data-bc-tip={`Erschöpfung jetzt ${Math.round(jetzt)} von 100${dazu > 0 ? `, nach diesem Einsatz ${Math.round(jetzt + dazu)}` : ""}.`}>
                  <i style={{ width: `${jetzt}%` }} />
                  <u style={{ left: `${jetzt}%`, width: `${dazu}%` }} />
                </span>
              </span>
              <span className={`elm-vital__k${risikoStufe === "rot" ? " is-hoch" : risikoStufe === "gelb" ? " is-gelb" : ""}`} data-testid={`elm-risiko-${slot.key}`} data-bc-tip="Verletzungsrisiko dieses Einsatzes">
                <small>Verletzung</small>
                <b className="bc-t">{risiko ? `${risikoStufe ? "⚠ " : ""}${f1(risiko.riskPercent)} %` : "–"}</b>
              </span>
            </span>
          </>
        ) : (
          <span className="elm-slot__leer">
            <span className="elm-slot__por" style={{ borderStyle: "dashed" }}><BcIcon name="plus" /></span>
            <span className="elm-slot__offen">Offen</span>
            {bester ? (
              <button
                type="button"
                className="elm-slot__tipp"
                disabled={!kannBedienen}
                data-bc-tip={`Vorschlag: ${bester.name}, echte Stärke ${f1(bester.wert)}. ${bester.erklaerung}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onAssignPlayer(slot.key, bester.id);
                }}
              >
                <span className="elm-slot__tz bc-t">{f1(bester.wert)}</span> <b>{bester.name}</b>
              </button>
            ) : (
              <span className="elm-slot__tipp">Kein Spieler mit Wert</span>
            )}
          </span>
        )}
        {vorschauId && vsKarte && vorschauId !== id ? (
          <span
            className={`elm-vs${vsSpielbar ? "" : " is-aus"}${spielerWahl === vorschauId ? " is-fest" : ""}${urteil ? ` is-${urteil.art}` : ""}`}
            data-testid={`elm-vs-${slot.key}`}
            data-bc-tip={`${vsKarte.name} auf ${slotName(slot.key)}${vsSichtbar && vsAufschluesselung ? `: ${arenaWertKurztext(vsAufschluesselung)}. Ausdauerkosten ${vsLast ? ZAHL.format(vsLast.last) : "–"}${vsLast?.zusatzText ? ` (${vsLast.zusatzText})` : ""}${vsCapText ? `. ${vsCapText}: erst dort einen anderen Kapitän wählen` : ""}` : ": nicht einsetzbar"}`}
          >
            {vsSichtbar ? (
              <>
                {urteil ? (
                  <span className="elm-vs__u" data-testid={`elm-vs-urteil-${slot.key}`}>
                    {urteil.art === "bester" ? "★ " : urteil.art === "schont" ? "♥ " : ""}
                    {urteilText}
                  </span>
                ) : null}
                <span className="elm-vs__w bc-t"><small>echte Stärke</small>{f1(vsWert)}</span>
                <span className="elm-vs__l bc-t"><small>Ausdauer</small><LastZahl b={vsLast} verbrauch /></span>
                {vsLast?.teile && vsLast.teile.zusatz !== 0 ? (
                  <span className={`elm-vs__t is-${vsLast.ton} bc-t`}>{vz(vsLast.teile.zusatz)}</span>
                ) : null}
              </>
            ) : (
              <span className="elm-vs__t">nicht einsetzbar</span>
            )}
            {vsSpielbar && spielerWahl === vorschauId && kannBedienen ? (
              <button
                type="button"
                className="elm-vs__setzen"
                data-testid={`elm-hier-${slot.key}`}
                onClick={(event) => {
                  event.stopPropagation();
                  klick({ typ: "einsetzen", slotKey: slot.key });
                }}
              >
                Hier einsetzen
              </button>
            ) : null}
            {vsCapText ? <span className="elm-vs__t elm-vs__cap">{vsCapText}</span> : null}
          </span>
        ) : null}
      </div>
    );
  };

  /** Ein Gegner-Platz der Schätzung (oder null, wenn die Disziplin keinen Gegner auf dem Feld zeigt). */
  const gegnerPlatz = (slot: (typeof slots)[number]) => {
    if (form.definition.gegner === "keiner" || form.definition.gegner === "schatten") return null;
    const platz = form.plaetze.find((p) => p.slotIndex === slot.slotIndex);
    const g = gegnerSeite?.slots.find((s) => s.slotIndex === slot.slotIndex);
    if (!platz?.gegner || !g || (!g.spielerName && !geteiltFeld)) return null;
    return (
      <div key={`g-${slot.key}`} data-gsk={slot.key} className="elm-geist" data-bc-tip={`Geschätzte gegnerische Besetzung (Prognose nach Scouting) · ${paarSeiten[seite] ? "dein Gegner im Duell (Bester gegen Besten) für" : "gleicher Platz wie dein"} ${slotName(slot.key)}`}>
        {/* Bild wie bei den eigenen Karten: Porträt, sonst Profilbild-Quelle/Figur/Initialen (SpielerKreis). Verdeckter Gegner (Scouting-Nebel): nur "?", kein Bild. */}
        <SpielerBildLink id={g.spielerId}><SpielerKreis klasse="elm-geist__por" spielerId={g.spielerId ?? null} name={g.spielerName ?? "?"} blick="west" /></SpielerBildLink>
        <span className="elm-geist__txt">
          <PassendText as="b" mindest={0.6}><SpielerLink id={g.spielerId} als="span">{g.spielerName ?? "Gegner ?"}</SpielerLink></PassendText>
          <small className="elm-geist__pl">{rollenZeile(slot.key)}</small>
        </span>
        <span className="elm-geist__sp bc-t">{g.spanne ? minMaxText(g.spanne) : "–"}</span>
      </div>
    );
  };

  /* ---- Kader-Spalten ---- */
  const spalten: BcTableColumn<KaderZeile>[] = [
    {
      key: "por",
      breite: "34px",
      render: (z) => (
        <span className="elm-kz__porw">
          <SpielerBildLink id={z.karte.id}><Por klasse="elm-kz__por" url={z.karte.portraitUrl} name={z.karte.name} /></SpielerBildLink>
          {z.ausfall ? <AusfallZeichen gesperrt={Boolean(z.karte.gesperrt)} neuzugang={Boolean(z.karte.neuzugang)} verweigert={Boolean(z.karte.verweigert)} torwache={Boolean(z.karte.torwache)} klasse="elm-aus--kader" testid={`elm-kader-ausfall-${z.id}`} hinweis={verletztHinweis(gs, z.id)} /> : null}
        </span>
      ),
    },
    {
      key: "name",
      kopf: "Spieler",
      breite: "minmax(0,1fr)",
      onKopf: () => klickSort("name"),
      aktiv: sortKey === "name",
      render: (z) => (
        <span className="elm-kz__nm">
          <PassendText as="b" mindest={0.7} title={z.karte.name}>
            <NamenLink als="span" onOpen={() => onOpenPlayer(z.karte.id, z.karte.activePlayerId)} titel={`${z.karte.name} · Spielerprofil öffnen`} testId="elm-kader-name">
              {z.karte.name}
            </NamenLink>
          </PassendText>
          <span>
            <LeidenMarken gameState={gs} playerId={z.karte.id} viewerTeamId={eigenTeamId} groesse={14} />
            {z.sperre ? <BcMarke ton="rot">{z.sperre}</BcMarke> : null}
            {pausenGruende.has(z.id) && !z.platz ? <BcMarke ton="gelb" titel={pausenGruende.get(z.id)!}>Soll pausieren</BcMarke> : null}
            {(() => {
              const platz = z.platz ? slots.find((s) => s.key === z.platz) : null;
              return platz ? (
                <BcMarke farbe={slotFarbe(platz.slotIndex)} titel={`Steht heute: ${slotName(platz.key)}`}>
                  <DisziplinIkon disciplineId={platz.disciplineId} label={disziplin(platz.disciplineSide)?.displayName} size="13px" rand="4px" />
                  <span className="elm-kz__rolle">{rollenZeile(platz.key)}</span>
                </BcMarke>
              ) : null;
            })()}
            {z.karte.className ? <span className="elm-kl" style={{ "--kl": klassenFarbeVon(z.karte.className) ?? "var(--bc-stumm)" } as React.CSSProperties} data-bc-tip={`Klasse ${z.karte.className}`}><KlasseIkon klasse={z.karte.className} size="1.1em" /><span className="elm-kl__t">{z.karte.className}</span></span> : null}
            <ZusageMarke liste={versprochen.get(z.karte.id)} klasse="elm-zusage--kader" testid={`elm-zusage-kader-${z.id}`} />
            {platzWahl && kannBedienen && !z.sperre && z.platz !== platzWahl.key && kannSpielen(z.id, platzWahl.key) ? (
              // Kein <button>: die Kaderzeile ist selbst einer.
              <span
                role="button"
                tabIndex={0}
                className="elm-kz__setzen"
                data-testid={`elm-einsetzen-${z.id}`}
                data-bc-tip={`${z.karte.name} als ${rollenZeile(platzWahl.key)} einsetzen`}
                onClick={(event) => {
                  event.stopPropagation();
                  klick({ typ: "einsetzen", slotKey: platzWahl.key, id: z.id });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    klick({ typ: "einsetzen", slotKey: platzWahl.key, id: z.id });
                  }
                }}
              >
                Einsetzen
              </span>
            ) : null}
            {platzWahl && !z.sperre && kapitaenDrueben(z.id, platzWahl.key) ? (
              <span className="elm-kz__cap">Kapitän {disziplin(kapitaenDrueben(z.id, platzWahl.key)!)?.displayName}</span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      key: "disz",
      kopf: <span data-bc-tip="Stärke: wie gut der Spieler die Disziplin grundsätzlich kann (ohne Form, Moral und Karten)">Stärke</span>,
      breite: "38px",
      rechts: true,
      onKopf: () => klickSort("disz"),
      aktiv: sortKey === "disz",
      render: (z) => <span className="elm-kz__dz bc-t">{f0(z.disz)}</span>,
    },
    {
      key: "res",
      kopf: <span data-bc-tip="Widerstand: wie gut er die Belastung dieses Platzes wegsteckt. Die kleine Zahl ist der Abstand zur Schwelle des Platzes">Widerstand</span>,
      breite: "56px",
      rechts: true,
      onKopf: () => klickSort("res"),
      aktiv: sortKey === "res",
      render: (z) =>
        z.hier && z.hier.resistenz != null ? (
          <span
            className={`elm-kz__res is-${z.hier.ton} bc-t`}
            data-bc-tip={`Widerstand: ${attrName(z.hier.strainAttribute ?? "")} ${Math.round(z.hier.resistenz)}${z.hier.teile ? ` (Schwelle ${z.hier.teile.schwelle}${z.hier.zusatzText ? `, ${z.hier.zusatzText}` : ""})` : ""}`}
          >
            {Math.round(z.hier.resistenz)}
            {z.hier.teile ? <small className={`bc-delta ${z.hier.teile.abstand > 0 ? "bc-plus" : z.hier.teile.abstand < 0 ? "bc-minus" : "bc-null"}`}>{z.hier.teile.abstand >= 0 ? `+${Math.round(z.hier.teile.abstand)}` : `−${Math.round(-z.hier.teile.abstand)}`}</small> : null}
          </span>
        ) : null,
    },
    {
      key: "lasthier",
      kopf: <span data-bc-tip="Ausdauerkosten: so viel Erschöpfung kostet ihn dieser Einsatz">Ausdauer</span>,
      breite: "48px",
      rechts: true,
      onKopf: () => klickSort("lasthier"),
      aktiv: sortKey === "lasthier",
      render: (z) => (z.sperre ? <span className="bc-null">–</span> : <LastZahl b={z.hier} />),
    },
    {
      key: "platz",
      kopf: <span className="elm-kopf2" data-bc-tip="Die Zahl, die die Arena einsetzt (mit Form, Moral, gelegter Karte, Kapitän, Einsatz und Rolle; ohne Erschöpfung). Ohne gewählten Platz: der Wert seiner Karte, sonst sein bester Platz (in Grau). Mit gewähltem Platz: der Wert dort, klein der Abstand zum Spieler, der dort steht.">Echte Stärke</span>,
      breite: "46px",
      rechts: true,
      onKopf: () => klickSort("platz"),
      aktiv: sortKey === "platz",
      render: (z) => (
        <span className="elm-kz__sw bc-t" data-bc-tip={(() => {
          const a = z.wertSlot ? arenaWertFuer(z.id, z.wertSlot) : null;
          return a ? `${z.karte.name} auf ${slotName(z.wertSlot!)}${!platzWahl && !z.platz ? " (bester Platz)" : ""}: ${arenaWertKurztext(a)}` : undefined;
        })()}>
          <strong>{f1(z.wert)}</strong>
          {platzWahl ? (
            z.delta != null ? <small className={z.delta > 0 ? "bc-delta bc-plus" : z.delta < 0 ? "bc-delta bc-minus" : "bc-delta bc-null"}>{vz(z.delta)}</small> : null
          ) : z.wertSlot && z.wert != null ? (
            <small className={`elm-kz__wo${z.platz ? "" : " is-frei"}`}>{rollenZeile(z.wertSlot)}</small>
          ) : null}
        </span>
      ),
    },
    {
      key: "form",
      kopf: "Form",
      onKopf: () => klickSort("form"),
      aktiv: sortKey === "form",
      breite: "22px",
      render: (z) => {
        const a = fmVon(z.id);
        return a && a.formVerfuegbar ? (
          // Kein <button>: die Kaderzeile (BcTable mit onZeile) ist selbst ein <button>, verschachtelt bricht die Hydration.
          <span
            role="button"
            tabIndex={0}
            className="fm-wz"
            onClick={(event) => { event.stopPropagation(); warumFormMoral(z.id); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); warumFormMoral(z.id); } }}
            data-bc-tip="Warum? Form"
          >
            <FormMoralMarke a={a} nurForm />
          </span>
        ) : null;
      },
    },
    {
      key: "moral",
      kopf: "Moral",
      onKopf: () => klickSort("moral"),
      aktiv: sortKey === "moral",
      breite: "38px",
      render: (z) => {
        const a = fmVon(z.id);
        return a && a.moral != null ? (
          // Kein <button>: die Kaderzeile (BcTable mit onZeile) ist selbst ein <button>, verschachtelt bricht die Hydration.
          <span
            role="button"
            tabIndex={0}
            className="fm-wz"
            onClick={(event) => { event.stopPropagation(); warumFormMoral(z.id); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); warumFormMoral(z.id); } }}
            data-bc-tip="Warum? Moral"
          >
            <FormMoralMarke a={a} nurMoral />
          </span>
        ) : null;
      },
    },
    {
      // Ausrüstung und „bringt“ teilen sich eine Spalte (Sichtprüfung 07.12.): oben die Teile, darunter der Eignungsgewinn hier.
      key: "ausr",
      kopf: "Ausr.",
      breite: "50px",
      rechts: true,
      render: (z) => {
        const pid = rosterCardByActivePlayerId.get(z.id)?.id;
        const teile = gs && eigenTeamId && pid ? platzTeile(gs, eigenTeamId, pid, ausruestungMatchdayId) : [null, null];
        const diszId = fokusSlot?.disciplineId ?? null;
        const w = pid && diszId ? ausruestungVon(pid, diszId) : null;
        const delta = w && w.aktiv ? w.eignungDelta : null;
        const hatTeile = Boolean(teile[0] || teile[1]);
        if (!hatTeile && delta == null) return <span className="fm-leise" data-bc-tip="Nichts angelegt.">–</span>;
        return (
          <span className="elm-ausr-zelle">
            {hatTeile ? (
              <span className="ausr2-mini elm-ausr" data-testid={`elm-ausr-${z.id}`}>
                <MiniTeil teil={teile[0]} />
                <MiniTeil teil={teile[1]} />
              </span>
            ) : null}
            {delta != null && w ? (
              <span
                className={`elm-kz__ausr bc-t bc-delta ${delta > 0 ? "bc-plus" : delta < 0 ? "bc-minus" : "bc-null"}`}
                data-bc-tip={`Ausrüstung bringt hier ${deltaText(delta)} Stärke${w.gedeckelt ? " (Deckel)" : ""}. Kaderstärke und Ränge bleiben ohne Ausrüstung.`}
                data-testid={`elm-bringt-${z.id}`}
              >
                {deltaText(delta)}
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      key: "last",
      kopf: <span data-bc-tip="Erschöpfung: wie müde er gerade ist, von 0 bis 100. Weniger ist besser">Erschöpfung</span>,
      breite: "64px",
      rechts: true,
      onKopf: () => klickSort("last"),
      aktiv: sortKey === "last",
      render: (z) =>
        z.last != null ? (
          <span className="elm-kz__last">
            <small className="bc-t">{f0(z.last)}</small>
            <BcLast wert={z.last} titel={`Erschöpfung ${Math.round(z.last)} von 100 (${lastTon(z.last)})`} />
          </span>
        ) : null,
    },
  ];

  /* ---- Kontext: Rolle ---- */
  const rolle = fokusSlot ? slotRoleByKey.get(fokusSlot.key) ?? null : null;
  // HOCKEY-ROLLEN „bringt / kostet“ (06.12., 07.12.): nur wenn der Motor an diesem Spieltag Rollen rechnet (hockeyFormatFuer =
  // "rollen") und nur auf dem Platz der Defensiven, der einzigen Rolle, die im Ergebnis spuerbar anders spielt.
  const hockeyRolle =
    fokusSlot && fokusSlot.disciplineId === "hockey"
      ? hockeyRollenAnzeigeFuer(context?.gameState ?? null, context?.matchday?.id ?? context?.matchdayId ?? null, fokusSlot.slotIndex, slotsJeSeite[seite].length)
      : null;
  const fokusFarbe = fokusSlot ? slotFarbe(fokusSlot.slotIndex) : "var(--bc-leise)";
  const fokusKarte: Karte | null = spielerWahl ? rosterCardByActivePlayerId.get(spielerWahl) ?? null : fokusBesetzer ? rosterCardByActivePlayerId.get(fokusBesetzer) ?? null : hoverZeile ? rosterCardByActivePlayerId.get(hoverZeile.id) ?? null : null;
  const fokusVorschau = fokusSlot ? slotPreviewByKey.get(fokusSlot.key)?.projected ?? null : null;
  const gewichte = gewichtsZeilen(
    (context.disciplineWeights ?? []).filter((w) => w.disciplineId === dSeite?.disciplineId),
    rolle,
  );
  const fokusMeta = fokusKarte?.activePlayerId ? getSelectedOptionMeta(fokusKarte.activePlayerId) : null;
  const fokusRisiko =
    (fokusSlot
      ? slotEinsatzProjektion({
          context,
          activePlayerId: fokusKarte?.activePlayerId ?? null,
          role: slotRoleByKey.get(fokusSlot.key) ?? null,
          intensitaet: stufe,
        })
      : null) ??
    fokusMeta?.injuryRiskProjection?.[stufe] ??
    null;
  const belastung = fokusVorschau?.slotStrainLoad ?? (rolle ? ({ low: "niedrig", medium: "mittel", high: "hoch" } as const)[rolle.fatigueProfile] : null);
  const werteAttr = (key: string): number | null => {
    const wert = fokusKarte?.attributeStats?.[key];
    return typeof wert === "number" ? wert : null;
  };
  const topKandidaten = fokusSlot ? kandidatenFuer(fokusSlot.key).slice(0, 5) : [];

  // Erschöpfungs-Vorschau (Chris 22.12.): die Aufschlüsselung steht schon auf der Karte, hier steht, was der Einsatz kostet.
  const spieltageGesamt = gs?.season.matchdayIds?.length || context.belastungsPause?.spieltageGesamt || 20;
  const risikoTon = (risiko: number) => {
    const stufe = verletzungsStufe(risiko);
    return stufe === "rot" ? "bc-minus" : stufe === "gelb" ? "elm-gelb" : "";
  };
  const ausblickBlock = (aid: string, slotKey: string) => {
    const b = verletzte.has(aid) ? null : belastungFuer(aid, slotKey);
    if (!b) return null;
    const zeilen = baueErschoepfungsAusblick({
      vorschau: b,
      basis: rosterRefJeAktiv.get(aid)?.belastungsBasis,
      spieltag: context.matchday.index,
      spieltageGesamt,
      pauseNachSpieltag: context.belastungsPause && !context.belastungsPause.gebucht ? context.belastungsPause.nachSpieltag : null,
    });
    return (
      <div className="elm-prog bc-t" data-testid="elm-ausblick">
        <span className="bc-gk">
          <span>Ausdauer-Vorschau</span>
          <span>als {rollenZeile(slotKey)}</span>
        </span>
        <div className="elm-prog__h" data-bc-tip={`Erschöpfung: 0 ist frisch, 100 ist leer. Dieser Einsatz kostet ${ZAHL.format(b.last)}${b.zusatzText ? ` (${b.zusatzText})` : ""}, davon holt er ${ZAHL.format(b.aktiveErholung)} gleich wieder auf.`}>
          <div><small>jetzt</small><strong>{f0(b.fatigueVorher)}</strong><em>erschöpft</em></div>
          <i aria-hidden>→</i>
          <div><small>nach {spieltagName(context.matchday)}</small><strong>{f0(b.fatigueNachher)}</strong><em>erschöpft</em></div>
          <div className="elm-prog__v"><small>Verletzung heute</small><strong className={risikoTon(b.risikoProzent)}>{f1(b.risikoProzent)} %</strong><em>Risiko</em></div>
        </div>
        {zeilen.length ? (
          <div className="elm-prog__t" style={{ gridTemplateColumns: `minmax(0,1.5fr) repeat(${zeilen.length}, minmax(0,1fr))` }}>
            <span />
            {zeilen.map((z) => <small key={z.spieltag}>Spieltag {z.spieltag}</small>)}
            <span>spielt weiter hier</span>
            {zeilen.map((z) => (
              <b key={z.spieltag}>{f0(z.spielt.fatigue)}<em className={risikoTon(z.spielt.risikoProzent)}>{f1(z.spielt.risikoProzent)} %</em></b>
            ))}
            <span>pausiert ab dann</span>
            {zeilen.map((z) => <b key={z.spieltag}>{f0(z.pausiert.fatigue)}</b>)}
          </div>
        ) : null}
      </div>
    );
  };

  // Ohne Auswahl: wer nach diesem Spieltag auffällt (Verletzungsrisiko zuerst, dann Erschöpfung), beide Disziplinen und Bank.
  const teamAuffaellige = () =>
    kaderZeilen
      .flatMap((z) => {
        if (verletzte.has(z.id)) return [];
        const ref = rosterRefJeAktiv.get(z.id);
        const b = z.platz ? belastungFuer(z.id, z.platz) : null;
        const nachher = z.platz ? b?.fatigueNachher ?? null : erschoepfungNachPause(ref?.fatigue, ref?.belastungsBasis);
        return nachher == null ? [] : [{ zeile: z, jetzt: b?.fatigueVorher ?? ref?.fatigue ?? 0, nachher, risiko: b?.risikoProzent ?? null }];
      })
      .sort((a, b) => (b.risiko ?? 0) - (a.risiko ?? 0) || b.nachher - a.nachher)
      .slice(0, 5);
  const teamBlock = () => {
    const auffaellige = teamAuffaellige();
    if (!auffaellige.length) return <p className="elm-leer">Auf die Titelzeile eines Platzes klicken, dann steht hier, was dort zählt.</p>;
    return (
      <div className="elm-ab elm-team bc-t" data-testid="elm-team-ausblick">
        <span className="bc-gk">
          <span>Ausdauer im Team</span>
          <span>nach {spieltagName(context.matchday)}</span>
        </span>
        <div className="elm-team__k" aria-hidden>
          <span>Die fünf auffälligsten</span>
          <span>erschöpft</span>
          <span>Verletzung</span>
        </div>
        {auffaellige.map(({ zeile: z, jetzt, nachher, risiko }) => {
          const platz = z.platz ? slots.find((slot) => slot.key === z.platz) : null;
          return (
            <button key={z.id} type="button" className="elm-team__z" data-testid={`elm-team-${z.id}`} onClick={() => klick({ typ: "spieler", id: z.id })} data-bc-tip={`${z.karte.name} ansehen`}>
              <SpielerBildLink id={z.karte.id}><Por klasse="elm-team__por" url={z.karte.portraitUrl} name={z.karte.name} /></SpielerBildLink>
              <span className="elm-team__n">
                <b><SpielerLink id={z.karte.id} als="span">{z.karte.name}</SpielerLink></b>
                <small>{platz ? `${disziplin(platz.disciplineSide)?.displayName} · ${rollenZeile(platz.key)}` : "pausiert"}</small>
              </span>
              <span className="elm-team__e">
                <small>{f0(jetzt)} →</small> <b>{f0(nachher)}</b>
              </span>
              <b className={risiko != null ? risikoTon(risiko) : "bc-null"}>{risiko != null ? `${f1(risiko)} %` : "–"}</b>
            </button>
          );
        })}
        <p className="elm-team__h">Klick zeigt den Spieler. Für die Regeln eines Platzes auf seine Titelzeile klicken.</p>
      </div>
    );
  };

  const spielerWertSlot = spielerWahl ? kaderZeilen.find((z) => z.id === spielerWahl)?.wertSlot ?? null : null;
  const rolleTab = fokusSlot ? (
    <>
      <div className="elm-rk" style={{ "--pc": fokusFarbe } as React.CSSProperties}>
        <span className="bc-gk">
          {disziplin(fokusSlot.disciplineSide)?.displayName} · Platz {fokusSlot.slotIndex + 1}
        </span>
        <h3>{rollenName(rolle?.label ?? "Platz")}</h3>
        <p>{rolle?.description ?? "Für diesen Platz ist keine Rollenbeschreibung hinterlegt."}</p>
        {form.plaetze.find((p) => p.slotIndex === fokusSlot.slotIndex)?.zeile ? (
          <p style={{ marginTop: 6, color: "var(--bc-stumm)" }}>{form.plaetze.find((p) => p.slotIndex === fokusSlot.slotIndex)?.zeile}</p>
        ) : null}
      </div>

      {hockeyRolle ? (
        <div className="elm-ab elm-bk" data-testid="elm-hockey-rolle" data-fokus={hockeyRolle.fokus} data-zeilen={hockeyRolle.zeilen.length}>
          <span className="bc-gk">
            <span>Bringt / kostet</span>
            <span>{hockeyRolle.name} · {hockeyRolle.marke}</span>
          </span>
          <p className="elm-bk__mix">
            Abwehrstärke bei Block, Schusslinie und Check: <b>{hockeyRolle.abwehrPct} %</b> Abwehr, <b>{hockeyRolle.koerperPct} %</b> Körper
          </p>
          {hockeyRolle.koerper.map((z) => {
            const wert = werteAttr(z.attribut);
            return (
              <div key={z.attribut} className="elm-attr">
                <span className="nm">
                  <span>{attrName(z.attribut)}</span>
                </span>
                <span className="gw bc-t" data-bc-tip="Gewicht im Körper-Rezept des Motors">{z.gewichtPct} %</span>
                <span className="wt bc-t">{f0(wert)}</span>
                <span className="elm-attr__bn"><i style={{ width: `${Math.max(0, Math.min(100, wert ?? 0))}%` }} /></span>
              </div>
            );
          })}
          <ul className="elm-bk__liste">
            {hockeyRolle.zeilen.map((z) => (
              <li key={z.text} className={`elm-bk__z elm-bk__z--${z.art}`}>
                <i aria-hidden>{z.art === "bringt" ? "+" : "−"}</i>
                <span>{z.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="elm-ab">
        <span className="bc-gk">Besetzt mit</span>
        {fokusBesetzer && fokusKarte ? (
          <>
            <div className="elm-bes" style={{ "--pc": fokusFarbe } as React.CSSProperties}>
              <SpielerBildLink id={fokusKarte.id}><Por klasse="por" url={fokusKarte.portraitUrl} name={fokusKarte.name} /></SpielerBildLink>
              <div>
                <b>
                  <NamenLink onOpen={() => onOpenPlayer(fokusKarte.id, fokusKarte.activePlayerId)} titel={`${fokusKarte.name} · Spielerprofil öffnen`} testId="elm-besetzt-name">
                    {fokusKarte.name}
                  </NamenLink>
                </b>
                <span><KlasseIkon klasse={fokusKarte.className} />{fokusKarte.className ?? ""}</span>
              </div>
            </div>
            {fokusKarte?.activePlayerId ? ausblickBlock(fokusKarte.activePlayerId, fokusSlot.key) : null}
          </>
        ) : (
          <p style={{ color: "var(--bc-leise)", fontSize: 14.5 }}>Noch niemand gesetzt. Rechts siehst du, wer hier am besten passt.</p>
        )}
      </div>

      {/* Direkt unter der Besetzung: am Ende der Spalte lag die Liste bei 1920×1080 unter dem sichtbaren Rand (Spieltest 22.12.). */}
      <div className="elm-ab">
        <span className="bc-gk" data-bc-tip="Sortiert nach der echten Stärke, also der Zahl daneben.">Beste Kandidaten</span>
        {topKandidaten.length === 0 ? <p style={{ color: "var(--bc-leise)", fontSize: 14 }}>Keine Kandidaten.</p> : null}
        {topKandidaten.map((k, index) => (
          <button key={k.id} type="button" className="elm-kand" onClick={() => klick({ typ: "spieler", id: k.id })} data-bc-tip={k.erklaerung}>
            <span className="bc-t bc-null">{index + 1}</span>
            <SpielerBildLink id={rosterCardByActivePlayerId.get(k.id)?.id}><Por klasse="por" url={rosterCardByActivePlayerId.get(k.id)?.portraitUrl} name={k.name} /></SpielerBildLink>
            <b>
              <NamenLink als="span" onOpen={() => onOpenPlayer(rosterCardByActivePlayerId.get(k.id)?.id ?? k.id, k.id)} titel={`${k.name} · Spielerprofil öffnen`} testId="elm-kandidat-name">
                {k.name}
              </NamenLink>
            </b>
            <strong className="bc-t">{f1(k.wert)}</strong>
            {kannBedienen && selections[fokusSlot.key] !== k.id ? (
              <span
                role="button"
                tabIndex={0}
                className="elm-kz__setzen"
                onClick={(event) => {
                  event.stopPropagation();
                  klick({ typ: "einsetzen", slotKey: fokusSlot.key, id: k.id });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    klick({ typ: "einsetzen", slotKey: fokusSlot.key, id: k.id });
                  }
                }}
              >
                Einsetzen
              </span>
            ) : null}
          </button>
        ))}
        <div className="elm-akt">
          {fokusBesetzer && kannBedienen ? (
            <button type="button" className="bc-btn bc-btn--klein" onClick={() => onClearSlot(fokusSlot.key)}>Platz leeren</button>
          ) : null}
          {fokusKarte?.id ? (
            <button type="button" className="bc-btn bc-btn--klein" onClick={() => onOpenPlayer(fokusKarte.id, fokusKarte.activePlayerId)}>Spielerprofil</button>
          ) : null}
        </div>
      </div>

      <div className="elm-ab">
        <span className="bc-gk">
          <span>Was hier zählt</span>
          <span>Gewicht · {fokusKarte ? `Wert ${fokusKarte.name.split(" ")[0]}` : "Wert"}</span>
        </span>
        {gewichte.length === 0 ? <p style={{ color: "var(--bc-leise)", fontSize: 14 }}>Keine Matrixgewichte für diese Disziplin im Spielstand.</p> : null}
        {gewichte.map((z) => {
          const wert = werteAttr(z.attribut);
          return (
            <div key={z.attribut} className="elm-attr">
              <span className="nm">
                <span>{attrName(z.attribut)}</span>
                {z.rolle ? (
                  <span
                    className="elm-abz"
                    data-bc-tip={z.rolle === "schwerpunkt" ? "Schwerpunkt dieses Platzes: bringt hier den Rollen-Bonus." : "Nebenfokus dieses Platzes: bringt hier einen kleineren Rollen-Bonus."}
                  >
                    {z.rolle === "schwerpunkt" ? "Schwerpunkt" : "Nebenfokus"}
                  </span>
                ) : null}
              </span>
              <span className="gw bc-t" data-bc-tip="Gewicht in der Disziplin-Matrix">{f0(z.gewichtPct)} %</span>
              <span className="wt bc-t">{f0(wert)}</span>
              <span className="elm-attr__bn"><i style={{ width: `${Math.max(0, Math.min(100, wert ?? 0))}%` }} /></span>
            </div>
          );
        })}
      </div>

      {rolle && belastungsRegel === "v2" ? (() => {
        const zeigId = fokusBesetzer || hoverZeile?.id || null;
        const b = belastungFuer(zeigId, fokusSlot.key);
        const name = zeigId ? spielerName(zeigId) : null;
        const teile = b?.teile ?? null;
        const stufeText = BELASTUNGS_STUFEN_TEXT[(rolle.fatigueProfile as keyof typeof BELASTUNGS_STUFEN_TEXT)] ?? rolle.fatigueProfile;
        return (
          <div className="elm-ab" data-testid="elm-belastung-v2">
            <span className="bc-gk">
              <span>Belastung {stufeText}</span>
              <span>verschleißt {attrName(rolle.strainAttribute)}{teile ? ` · Schwelle ${teile.schwelle}` : ""}</span>
            </span>
            {b && teile ? (
              <div className="elm-rw bc-t" data-bc-tip="Rechenweg der Ausdauerkosten, dieselbe Rechnung wie die Buchung">
                <span>Grundkosten (Stufe {stufeText})</span><b>{f1(teile.grundlast)}</b>
                <span>{name}: {attrName(rolle.strainAttribute)} {teile.resistenz != null ? Math.round(teile.resistenz) : "–"}{teile.abstand < 0 ? `, fehlen ${Math.round(-teile.abstand)}` : teile.abstand > 0 ? `, ${Math.round(teile.abstand)} über der Schwelle` : ""}</span>
                <b className={teile.zusatz > 0 ? "bc-delta bc-minus" : teile.zusatz < 0 ? "bc-delta bc-plus" : "bc-delta bc-null"}>{vz(teile.zusatz)}{teile.amDeckel ? " (Deckel)" : ""}</b>
                <span>Einsatz {STUFEN.find((st) => st.id === getDisciplineIntensity(fokusSlot.disciplineSide))?.label ?? ""} und Wesenszug</span><b>× {ZAHL.format(Number((b.last / (teile.grundlast + teile.zusatz || 1)).toFixed(2)))}</b>
                <i />
                <span className="gr">Ausdauerkosten dieses Einsatzes</span><b className="gr"><LastZahl b={b} gross /></b>
                <span>aktive Erholung</span><b className="bc-plus">−{f1(b.aktiveErholung)}</b>
                <i />
                <span className="gr">Erschöpfung</span><b className="gr">{f0(b.fatigueVorher)} → {f0(b.fatigueNachher)}</b>
                <span>Verletzungsrisiko bei {f0(b.fatigueNachher)}</span><b className={risikoTon(b.risikoProzent)}>{f1(b.risikoProzent)} %</b>
              </div>
            ) : (
              <p style={{ color: "var(--bc-leise)", fontSize: 14 }}>Setze einen Spieler oder fahre im Kader über einen Namen: hier steht, was ihn dieser Platz an Ausdauer kostet.</p>
            )}
            <p className="elm-rw-note">
              Widerstand ändert nur die Erschöpfung. Das Verletzungsrisiko folgt allein aus der Erschöpfung danach.
            </p>
          </div>
        );
      })() : null}

      {rolle && belastungsRegel !== "v2" ? (
        <div className="elm-ab">
          <span className="bc-gk">Belastung</span>
          <div className="elm-belast">
            Dieser Platz verschleißt <b>{attrName(rolle.strainAttribute)}</b>
            {belastung ? <> (Belastung <b>{belastung}</b>)</> : null}.
            {fokusKarte ? (
              <>
                {" "}{fokusKarte.name}: {attrName(rolle.strainAttribute)} {f0(werteAttr(rolle.strainAttribute))}
                {fokusMeta?.fatigueCount != null ? <>, Erschöpfung {f0(fokusMeta.fatigueCount)}{fokusRisiko ? <> → {f0(fokusRisiko.fatigueBeforeRoll)}</> : null}</> : null}
                {fokusRisiko ? <>, Verletzungsrisiko <b>{f1(fokusRisiko.riskPercent)} %</b></> : null}.
              </>
            ) : null}
          </div>
        </div>
      ) : null}

    </>
  ) : spielerWahl && spielerWertSlot ? (
    <div className="elm-ab">
      <span className="bc-gk">Ausgewählt</span>
      <div className="elm-bes">
        <SpielerBildLink id={rosterCardByActivePlayerId.get(spielerWahl)?.id}><Por klasse="por" url={rosterCardByActivePlayerId.get(spielerWahl)?.portraitUrl} name={spielerName(spielerWahl)} /></SpielerBildLink>
        <div>
          <b><SpielerLink id={rosterCardByActivePlayerId.get(spielerWahl)?.id}>{spielerName(spielerWahl)}</SpielerLink></b>
          <span>{(() => {
            const steht = slots.find((slot) => selections[slot.key] === spielerWahl);
            return steht ? `steht heute bei ${disziplin(steht.disciplineSide)?.displayName}` : "steht noch nicht, Vorschau für den besten Platz";
          })()}</span>
        </div>
      </div>
      {ausblickBlock(spielerWahl, spielerWertSlot)}
    </div>
  ) : (
    spielerWahl ? (
      <p className="elm-leer">{`${spielerName(spielerWahl)} ist ausgewählt. Unten steht jeder Platz; für die Regeln eines Platzes auf seine Titelzeile klicken.`}</p>
    ) : teamBlock()
  );

  /* ---- Kontext: Gegner ---- */
  const duellSlots = slotsJeSeite[seite];
  const gegnerSeite = gegnerGepaart.status === "geschaetzt" ? gegnerGepaart.seiten[seite] ?? null : null;
  const gruppeEintrag = spieltagsGegner?.find((eintrag) => eintrag.disciplineSide === seite) ?? null;
  const rivalen = (dSeite?.disciplineId ? context.teamPowerWindows?.[dSeite.disciplineId]?.top8Rivals : null) ?? [];
  const formMoralTab = (() => {
    const waehle = warumId ?? fokusBesetzer ?? null;
    const a = fmVon(waehle);
    const zeilen = slotsJeSeite[seite].flatMap((slot) => {
      const aid = selections[slot.key];
      const k = aid ? rosterCardByActivePlayerId.get(aid) : null;
      const an = fmVon(aid);
      return aid && k && an ? [{ id: aid, playerId: k.id, name: k.name, platz: slotName(slot.key), a: an }] : [];
    });
    return (
      <div className="fm-tab">
        {waehle && a ? (
          <>
            <h3 style={{ margin: "0 0 6px" }}><SpielerLink id={rosterCardByActivePlayerId.get(waehle)?.id}>{spielerName(waehle)}</SpielerLink></h3>
            {(() => {
              const platz = platzVonSpieler.get(waehle);
              const aw = platz ? arenaWertFuer(waehle, platz) : null;
              return aw ? <ArenaWertBlock a={aw} disziplinName={disziplinNameVon(aw.disciplineId)} /> : null;
            })()}
            <WarumBlock a={a} ursachen={ursachenVon(waehle)} disziplinName={disziplinNameVon} onProfil={() => setProfilBlatt(waehle)} />
            <hr style={{ borderColor: "var(--bc-linie)", margin: "12px 0" }} />
          </>
        ) : null}
        <FormMoralUebersicht zeilen={zeilen} onWaehle={(id) => setWarumId(id)} />
      </div>
    );
  })();

  const zusammenhaltTab = zusammenhalt ? <ZusammenhaltPanel anzeige={zusammenhalt} disziplin={disziplin(seite)?.displayName ?? null} /> : null;
  const kartenTab = (() => {
    const w = kartenWirkungJeSeite[seite];
    return w ? (
      <KartenWirkungPanel w={w} namen={(pid) => [...rosterCardByActivePlayerId.values()].find((k) => k.id === pid)?.name ?? pid} />
    ) : (
      <p className="fm-leise">Für diese Disziplin sind keine Formkarten wählbar.</p>
    );
  })();

  /* ---- Kontext: Ausruestung (Phase 2, 06.12.; Mockup ausruestung-phase2-modern-06-12 Ansicht „einsatz“) ---- */
  const ausruestungTab = (() => {
    const aid = fokusBesetzer || (hoverZeile?.id ?? "");
    const k = aid ? rosterCardByActivePlayerId.get(aid) ?? null : null;
    const diszId = fokusSlot?.disciplineId ?? null;
    if (!gs || !eigenTeamId || !k || !diszId) {
      return <p className="fm-leise" data-testid="elm-ausr-leer">Wähle einen Spieler auf einem Platz: hier steht die Rechnung seiner Ausrüstung in dieser Disziplin.</p>;
    }
    const r = einsatzRechnung(gs, eigenTeamId, k.id, diszId, { verletzt: heuteVerletztGebucht.has(k.id), matchdayId: ausruestungMatchdayId });
    const dName = disziplinNameVon(diszId);
    const teamSumme = slotsJeSeite[fokusSlot!.disciplineSide].reduce((summe, slot) => {
      const sa = selections[slot.key];
      const pid = sa ? rosterCardByActivePlayerId.get(sa)?.id : null;
      return summe + (pid ? ausruestungWirkung(gs, eigenTeamId, pid, diszId, ausruestungMatchdayId, { verletzt: heuteVerletztGebucht.has(pid) }).eignungDelta : 0);
    }, 0);
    return (
      <div className="rr ausr2-einsatz" data-testid="elm-ausruestung-tab">
        <h3 style={{ margin: "0 0 6px" }}>
          {k.name} in {dName}
        </h3>
        {!r.wirkung.aktiv ? (
          <p className="fm-leise" data-testid="elm-ausr-aus">Ausrüsten wirkt an diesem Spieltag nicht (Regel).</p>
        ) : r.teile.length === 0 ? (
          <p className="fm-leise" data-testid="elm-ausr-nichts">{k.name} trägt nichts. Im Reiter „Ausrüstung“ lässt sich anlegen.</p>
        ) : (
          <div className="ausr2-rech" data-testid="elm-ausr-rechnung">
            {r.teile.map(({ teil, zeilen }) => (
              <div key={teil.id}>
                <div className="ausr2-rz ausr2-kopf" style={{ "--sf": SELTENHEIT_FARBE[teil.seltenheit] } as React.CSSProperties}>
                  {teil.name}
                </div>
                {zeilen.map((z, i) => (
                  <div key={i} className={`ausr2-rz${z.gilt && z.gewicht > 0 ? "" : " ausr2-aus"}`} data-testid="elm-ausr-zeile">
                    <span>
                      {z.punkte > 0 ? "+" : "−"}
                      {Math.abs(z.punkte)} {ATTRIBUT_LABEL[z.attribut]}
                      {!z.gilt ? <small> · {z.grund ?? "zählt hier nicht"}</small> : z.gewicht === 0 ? <small> · zählt hier nicht</small> : null}
                    </span>
                    <b className="t">{z.gilt ? `${z.punkte > 0 ? "+" : "−"}${Math.abs(z.punkte)}` : "0"}</b>
                    <i>×</i>
                    <b className="t">{z.gewicht} %</b>
                    <i>=</i>
                    <strong className={`t ${z.beitrag > 0 ? "plus" : z.beitrag < 0 ? "minus" : "null"}`}>{beitragText(z.beitrag)}</strong>
                  </div>
                ))}
              </div>
            ))}
            <div className="ausr2-rz ausr2-sum" data-testid="elm-ausr-summe">
              <span>
                Ausrüstung in {dName}
                {r.wirkung.gedeckelt ? <small> · Deckel +{r.wirkung.deckel}</small> : null}
                {r.wirkung.verletzt ? <small> · verletzt: halb</small> : null}
              </span>
              <strong className="t">{deltaText(r.wirkung.eignungDelta)}</strong>
            </div>
          </div>
        )}
        {r.helfen.length > 0 ? (
          <div className="rr" style={{ marginTop: 10 }}>
            <div className="gk">Im Lager: was {k.name} hier noch helfen würde</div>
            {r.helfen.map(({ teil, nutzen }) => (
              <div key={teil.id} className="ausr2-vz" style={{ "--sf": SELTENHEIT_FARBE[teil.seltenheit] } as React.CSSProperties}>
                <TeilIcon familie={teil.familie} seltenheit={teil.seltenheit} />
                <span>
                  <b>{teil.name}</b>
                  <small>
                    {SELTENHEIT_LABEL[teil.seltenheit]} · {FAMILIE_BY_ID[teil.familie].name}
                  </small>
                </span>
                <strong className="t plus">{deltaText(nutzen)}</strong>
              </div>
            ))}
          </div>
        ) : null}
        <p className="fm-leise" style={{ marginTop: 10 }} data-testid="elm-ausr-team">
          Team in {dName}: <b>{deltaText(teamSumme)}</b> Stärke aus Ausrüstung. Kaderstärke und Ränge bleiben ohne Ausrüstung; eine Rundung am Ende, auf eine Nachkommastelle, die Gewichte kommen aus der Matrix.
        </p>
      </div>
    );
  })();

  const gegnerTab = (
    <EinsatzlisteGegnerTab
      gameState={gs}
      eigenesTeamId={context.team.id}
      eigenerTeamName={context.team.name}
      seasonId={context.season.id}
      matchdayId={context.matchday.id}
      seite={seite}
      disziplinId={dSeite?.disciplineId ?? null}
      disziplinName={dSeite?.displayName ?? ""}
      plaetze={duellSlots.map((slot) => {
        const eigenId = selections[slot.key] ?? null;
        const k = eigenId ? rosterCardByActivePlayerId.get(eigenId) ?? null : null;
        return {
          key: slot.key,
          slotIndex: slot.slotIndex,
          rolle: rollenName(slotRoleByKey.get(slot.key)?.label ?? `Platz ${slot.slotIndex + 1}`),
          eigenName: k?.name ?? null,
          eigenPortrait: k?.portraitUrl ?? null,
          eigenSpielerId: k?.id ?? null,
          eigenWert: eigenId ? eignung(eigenId, seite) : null,
        };
      })}
      gegner={gegnerGepaart}
      bestenPaarung={paarSeiten[seite]}
      gruppe={gruppeEintrag}
      rivalen={rivalen.map((r) => ({ teamId: r.teamId, teamName: r.teamName, rank: r.rank }))}
      onOpenPlayer={(playerId, activePlayerId) => onOpenPlayer(playerId, activePlayerId)}
      onOpenTeam={onOpenTeam}
    />
  );

  /* ---- Kontext: Prüfung ---- */
  const pruefTab = (
    <>
      {pruefsaetze.map((s) => (
        <div key={s.id}>
          {s.slotKey || s.ziel ? (
            <button type="button" className={`elm-pr is-${s.ton === "fehler" ? "fe" : s.ton === "warnung" ? "wa" : s.ton === "hinweis" ? "hi" : "ok"}`} onClick={() => (s.slotKey ? springe(s.slotKey) : s.ziel && springeZiel(s.ziel))}>
              <span className="ik">{s.ton === "fehler" ? "!" : s.ton === "warnung" ? "!" : s.ton === "hinweis" ? "i" : "✓"}</span>
              <span>{s.satz}{s.code ? <code>{s.code}</code> : null}</span>
              <span className="geh">{s.slotKey ? "Zum Platz ›" : s.ziel ? pruefZielText(s.ziel) : ""}</span>
            </button>
          ) : (
            <div className={`elm-pr is-${s.ton === "fehler" ? "fe" : s.ton === "warnung" ? "wa" : s.ton === "hinweis" ? "hi" : "ok"}`}>
              <span className="ik">{s.ton === "fehler" ? "!" : s.ton === "warnung" ? "!" : s.ton === "hinweis" ? "i" : "✓"}</span>
              <span>{s.satz}{s.code ? <code>{s.code}</code> : null}</span>
              <span />
            </div>
          )}
        </div>
      ))}
    </>
  );

  /* ---- Einsatzliste ---- */
  const formSteuerung = formCardControlsBySide?.[seite] ?? null;
  const formWartet = formCardSavePendingSide?.[seite] ?? false;
  const strategieVorlagen = getDisciplineStrategie && onUpdateDisciplineStrategie ? strategieVorlagenFuer(dSeite?.disciplineId ?? null) : [];
  const powerSteuerung = teamPowerControlsBySide?.[seite] ?? null;
  const captainEintraege = captainSelectEntriesBySide[seite] ?? [];
  const captainInfo = new Map((captainInfoBySide[seite] ?? []).map((info) => [info.activePlayerId, info] as const));

  // Feld als Raster (Umbau 22.12.): Einzel-Duelle mit hoechstens vier Plaetzen stehen Platz gegen Platz, sonst eigene Karten im Raster, Gegner kompakt darunter.
  const platzZahlSeite = slotsJeSeite[seite].length;
  const rasterSpalten = platzZahlSeite <= 3 ? Math.max(1, platzZahlSeite) : platzZahlSeite === 4 ? 2 : platzZahlSeite <= 6 ? 3 : 4;
  const gegnerImFeld = slotsJeSeite[seite].map((slot) => gegnerPlatz(slot));
  // „Erwartete Aufstellung der X“ meint den Duell-Gegner. In der großen Staffel fahren alle Teams ein Rennen, und eine
  // Vierergruppe kann ihn gar nicht enthalten: dann gibt es diesen einen Gegner nicht.
  const feldGegnerIds = spieltagsGegner?.find((x) => x.disciplineSide === seite && x.art === "pod")?.gegnerTeamIds ?? null;
  const einGegnerZaehlt = !feldGegnerIds || (feldGegnerIds.length <= 3 && gegner.status === "geschaetzt" && feldGegnerIds.includes(gegner.gegnerTeamId));
  const duellAnsicht = props.wertungsModusBySide?.[seite]?.modus === "solo" && platzZahlSeite <= 4 && gegnerImFeld.some(Boolean);

  const kulisse = kulisseBySide?.[seite] ?? null;
  // Spielfläche (PixelLab, 18.11.): je Disziplin ein ruhiges Bild unter den Linien; fehlt die Datei, bleibt der Vollton.
  const flaecheId = dSeite?.disciplineId ?? null;
  const flaecheUrl = flaecheId && !flaechenFehler.includes(flaecheId) ? `/sprites/einsatzliste-flaechen/${flaecheId}.jpg` : null;
  const ges = (seitenSumme.d1.summe ?? 0) + (seitenSumme.d2.summe ?? 0);
  const gesamtOffen = seitenSumme.d1.summe == null && seitenSumme.d2.summe == null;

  // Pause-Hinweis (07.12., Chris): die Statuszeile in der Mitte entfaellt, der Text haengt als Tooltip an der Spieltag-Anzeige im Kopf.
  const pauseHinweis = (() => {
    const pause = context?.belastungsPause ?? null;
    if (!pause) return null;
    const md = context.matchday.index;
    if (pause.gebucht ? md > pause.nachSpieltag + 2 : md > pause.nachSpieltag) return null;
    if (pause.gebucht) {
      const schnitt = pause.eintraege && pause.eintraege.length ? pause.eintraege.reduce((a, e) => a + (e.fatigueVorher - e.fatigueNachher), 0) / pause.eintraege.length : null;
      return `Pause nach Spieltag ${pause.nachSpieltag}: alle haben einen spielfreien Spieltag regeneriert${schnitt != null ? `, im Kader Ø −${f1(schnitt)} Erschöpfung` : ""}. Zählte nicht als Spieltag (Sperren, Training).`;
    }
    const rest = pause.nachSpieltag - md + 1;
    return `Pause nach Spieltag ${pause.nachSpieltag}${md === pause.nachSpieltag ? " (gleich nach diesem Spieltag)" : ""}: alle regenerieren einen spielfreien Spieltag (Bank-Erholung mit Reha-Zentrum und Trainingsmodus${md <= pause.nachSpieltag ? `, noch ${rest} Spieltag${rest === 1 ? "" : "e"} bis dahin` : ""}).`;
  })();

  // DERBY (26.12., Spur Menschen M4): vor dem Spiel ankuendigen, mit derselben Erkennung wie die Buchung.
  const derbySchild = gs != null && menschenTeilAktiv(gs, "derby", context.matchday.id) && derbyGegnerAm(gs, context.team.id, context.matchday.id) != null;
  const derbyHinweis = derbySchild ? derbyAnsage(gs, context.team.id, derbyGegnerAm(gs, context.team.id, context.matchday.id), context.matchday.id) : undefined;

  return (
    <div className={`bc elm${ruettel ? " bc-ruettel" : ""}`} data-testid="lineup-modern">
      <EinsatzlisteKopf
        kulisseUrl={einsatzlisteKulisseBild(disziplin(seite)?.disciplineId, kulisse?.varianteId)}
        wappen={getStaticTeamLogoUrl(context.team.id) ?? context.team.logoPath ?? null}
        teamId={context.team.id}
        teamName={context.team.name}
        unterzeile={
          <span data-testid="elm-dach" data-bc-tip={pauseHinweis ?? undefined}>
            {spieltagName(context.matchday)}
            {gegner.status === "geschaetzt" ? <> gegen <b>{gegner.gegnerName}</b></> : null}
            {derbySchild ? <span className="bc-marke is-gelb elm-dach__derby" data-testid="elm-derby-schild" title={derbyHinweis}>{derbyBezeichnung(gs!, context.team.id, derbyGegnerAm(gs!, context.team.id, context.matchday.id)!)}</span> : null}
            {pauseHinweis ? <i className="elm-dach__p"> · Pause</i> : null}
          </span>
        }
        formKopf={<TeamFormKopf anzeigen={slots.flatMap((slot) => (selections[slot.key] ? [fmVon(selections[slot.key])] : [])).filter((a): a is FormMoralAnzeige => a != null)} />}
        kacheln={SEITEN.flatMap((s) => {
          const d = disziplin(s);
          if (!d) return [];
          const liste = slotsJeSeite[s];
          const zusammen = seitenSumme[s].summe;
          const besetzt = liste.filter((slot) => selections[slot.key]).length;
          const punkte = context.gameState ? gebuchteSiegPunkte(context.gameState, context.matchday.id, d.disciplineId, liste.length) : 2;
          const modus = props.wertungsModusBySide?.[s] ?? null;
          const format = formatJeSeite[s];
          const w = kartenWirkungJeSeite[s];
          return [{
            seite: s,
            aktiv: seite === s,
            onClick: () => waehleSeite(s),
            name: d.displayName,
            ikonSrc: getDisciplineIconSrc(d.disciplineId, d.displayName) ?? null,
            farbe: diszFarbeVon((s === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2)?.category),
            titel: `${format?.tipp ? `${format.tipp} · ` : `${d.displayName}: `}${besetzt} von ${liste.length} Plätzen besetzt`,
            format: format ? (
              <small data-testid={`elm-format-${s}`} data-marke={format.marke} className={format.variante ? "elm-fv is-v" : "elm-fv"}>
                {format.kurzName}
              </small>
            ) : null,
            feld: feldVon(s),
            marken: (
              <>
                {istPlayoffSpieltagId(context.matchday.id) ? (
                  <span className="elm-mk">{liste.length} Plätze · Best of 3, 2 Siege</span>
                ) : (
                  <span className={`elm-mk${punkte === 3 ? " is-gross" : ""}`}>{liste.length} Plätze · Sieg {formatPunkte(punkte)} Punkte</span>
                )}
                {modus ? (
                  <span className={`elm-mk elm-wm is-${modus.modus}`} data-testid={`elm-wertungsmodus-${s}`} data-modus={modus.modus} data-bc-tip={`${modus.erklaerung} ${modus.remis}`}>
                    {wertungsWortEinsatzliste(modus.marke)}
                  </span>
                ) : null}
                {besetzt < liste.length ? <span className="elm-mk is-offen">{besetzt} von {liste.length} besetzt</span> : null}
                {istVierergruppe(s) ? null : rangMarke(s === "d1" ? diszRangD1 : diszRangD2, (s === "d1" ? d1Rank : d2Rank) ?? null, gegnerRaengeJeSeite[s])}
              </>
            ),
            wert: zusammen != null ? f0(zusammen) : "–",
            wertNote: !w ? "echte Stärke" : w.karten.length === 0 ? "echte Stärke · ohne Karte" : w.buchung.gebucht ? `echte Stärke · Karten ${vz(w.teamSumme)}` : "echte Stärke · Karte zählt hier nicht",
          }];
        })}
        tun={
          <>
            <div className="elm-kopf__reihe">
              <button type="button" className="bc-btn bc-btn--klein" disabled={!kannVerteilen || !onApplyAssignments} onClick={() => verteile("auffuellen")} data-bc-tip={festgelegt ? festHinweis : `Offene Plätze in ${dSeite?.displayName ?? "der gewählten Disziplin"} mit den besten freien Spielern füllen (A)`}>
                <BcIcon name="zauber" /> Lücken füllen
              </button>
              <button type="button" className="bc-btn bc-btn--klein" disabled={!kannVerteilen || !onApplyAssignments} onClick={() => verteile("optimieren")} data-bc-tip={festgelegt ? festHinweis : "Beste Verteilung über beide Disziplinen, jeder Spieler nur einmal (O)"}>
                <BcIcon name="krone" /> Beste Aufstellung
              </button>
              <button type="button" className="bc-btn bc-btn--klein" disabled={!undoInfo} onClick={onUndo} data-bc-tip={undoInfo ? `Zurück: ${undoInfo.label} (Z)` : "Nichts zurückzunehmen"} aria-label="Rückgängig">
                <BcIcon name="zurueck" />
              </button>
            </div>
            <div className="elm-kopf__reihe is-neben">
              <button type="button" className="bc-btn bc-btn--klein" onClick={() => setSteuerungOffen(true)} data-bc-tip="Team oder Spieltag wechseln, KI-Vorschlag, Sammelabgabe, Nach dem Spieltag">
                <BcIcon name="team" /> Mehr
              </button>
            </div>
          </>
        }
      />

      {gs != null && context.saveId ? (
        <ReiseZeile gameState={gs} saveId={context.saveId} teamId={context.team.id} matchdayId={context.matchday.id} gesperrt={!kannBedienen} />
      ) : null}

      <div className="elm-work">
        {/* ------------ Kader ------------ */}
        <BcSheet
          offen={blatt === "kader"}
          onSchliessen={() => setBlatt(null)}
          className="elm-kader"
          data-testid="elm-kader"
          titel="Kader"
          kopfInhalt={
            <label className="elm-such">
              <BcIcon name="suche" />
              <input type="search" value={playerFilter} onChange={(e) => onPlayerFilterChange(e.target.value)} placeholder="Spieler suchen" aria-label="Kader durchsuchen" autoComplete="off" />
            </label>
          }
        >
          <div className="elm-kaderleiste" style={{ "--pc": fokusFarbe } as React.CSSProperties}>
            <div
              className={`elm-fuer${platzWahl || spielerWahl ? " is-gewaehlt" : ""}`}
              data-testid="elm-fuer"
              style={{ "--pc": fokusFarbe } as React.CSSProperties}
            >
              {platzWahl ? (
                <>
                  <span>Werte für</span>
                  <BcMarke farbe={fokusFarbe}>
                    <DisziplinIkon disciplineId={platzWahl.disciplineId} label={disziplin(platzWahl.disciplineSide)?.displayName} size="13px" rand="4px" />
                    {rollenZeile(platzWahl.key)}
                  </BcMarke>
                </>
              ) : spielerWahl ? (
                <>
                  <span>Ausgewählt</span>
                  <b><SpielerLink id={rosterCardByActivePlayerId.get(spielerWahl)?.id}>{spielerName(spielerWahl)}</SpielerLink></b>
                </>
              ) : (
                <span>Werte wie auf den Karten, sonst bester Platz</span>
              )}
              {platzWahl || spielerWahl ? (
                <button type="button" className="elm-fuer__zu" aria-label="Auswahl aufheben" data-bc-tip="Auswahl aufheben (Esc)" onClick={() => klick({ typ: "leeren" })}>×</button>
              ) : null}
            </div>
            <div className="elm-chips">
              {(
                [
                  ["alle", "Alle"],
                  ["frei", "Frei"],
                  ["gesetzt", "Im Einsatz"],
                  ["gesperrt", "Nicht einsetzbar"],
                ] as const
              ).map(([id, label]) => {
                const anzahl = kaderZeilen.filter((z) => (id === "alle" ? true : id === "frei" ? !z.platz && !z.sperre : id === "gesetzt" ? z.platz : z.sperre)).length;
                // „Nicht einsetzbar 0“ nimmt nur Platz weg; der Filter erscheint, sobald jemand gesperrt ist.
                if (id === "gesperrt" && anzahl === 0 && kaderFilter !== id) return null;
                return (
                  <BcChip key={id} gedrueckt={kaderFilter === id} onClick={() => setKaderFilter(id)}>
                    {label} <b>{anzahl}</b>
                  </BcChip>
                );
              })}
            </div>
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}
            onDragOver={(event) => zieht?.von && kannBedienen && event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (zieht?.von) onClearSlot(zieht.von);
              setZieht(null);
            }}
            onMouseLeave={() => setHoverId(null)}
          >
            <BcTable
              spalten={spalten.filter((spalte) => !KADER_AUSGEBLENDET[kaderBreite].includes(spalte.key))}
              zeilen={sichtbar}
              zeilenKey={(z) => z.id}
              zeilenKlasse={(z) => [z.sperre ? "is-aus" : "", z.gold ? "is-gold" : "", spielerWahl === z.id ? "is-spieler" : "", zieht?.id === z.id ? "is-zieht" : ""].filter(Boolean).join(" ")}
              zeilenProps={(z) => ({
                "aria-pressed": spielerWahl === z.id,
                draggable: kannBedienen && !z.sperre,
                onMouseEnter: () => setHoverId(z.id),
                onFocus: () => setHoverId(z.id),
                onDragStart: (event: React.DragEvent) => {
                  event.dataTransfer.setData("text/plain", z.id);
                  event.dataTransfer.effectAllowed = "move";
                  setZieht({ id: z.id, von: null });
                },
                onDragEnd: () => setZieht(null),
                title: z.sperre ? `Nicht einsetzbar: ${z.sperre}` : "Klick: nur ansehen. Zum Einsetzen auf einen Platz ziehen",
              })}
              onZeile={(z) => {
                klick({ typ: "spieler", id: z.id });
                setBlatt(null);
              }}
              leer={<p className="elm-leer">{rosterShortfall ? `${rosterShortfall.headline} ${rosterShortfall.detail}` : "Keine Spieler in dieser Auswahl."}</p>}
            />
          </div>
          <div className="elm-kf">
            <span data-bc-tip="Goldrand um das Bild: Auf dem gewählten Platz gehört dieser Spieler zur besten Verteilung des ganzen Kaders."><i />Bestbesetzung</span>
          </div>
        </BcSheet>

        {/* ------------ Feld ------------ */}
        <BcPanel className="elm-feld" data-testid="elm-feld">
          <div className="elm-taktikzeile" style={{ "--dk": diszFarbeVon(dSeite?.category) } as React.CSSProperties}>
          <div className="elm-tak" data-testid="elm-taktik">
            <div>
              <span className="bc-gk">Einsatz · {dSeite?.displayName}</span>
              <BcSeg
                ariaLabel={`${seite.toUpperCase()} Einsatz`}
                wert={stufe}
                gesperrt={!kannBedienen}
                onWahl={(id) => onUpdateDisciplineIntensity(seite, id)}
                optionen={STUFEN.map((st) => ({
                  ...st,
                  titel: seitenSumme[seite].summe != null
                    ? `${st.label}: echte Stärke zusammen ${f1(seitenSumme[seite].summe! + (ARENA_EINSATZ_PUNKTE[EINSATZ_STUFE[st.id]] - ARENA_EINSATZ_PUNKTE[EINSATZ_STUFE[stufe]]) * seitenSumme[seite].anzahl)}`
                    : st.label,
                }))}
              />
            </div>
            {captainEintraege.length > 0 ? (
              <div>
                <span className="bc-gk" data-bc-tip={`Noch ${captainDraftRemaining} von ${captainSeasonLimit} Kapitänen in dieser Saison`}>Kapitän{captainEintraege.some((e) => captainInfo.get(e.activePlayerId)?.captainBonusText) ? ` ${KAPITAEN_ANZEIGE_TEXT}` : ""} · {captainDraftRemaining} von {captainSeasonLimit} frei</span>
                <select
                  id={`elm-capwahl-${seite}`}
                  className="elm-capwahl"
                  aria-label={`Kapitän ${seite.toUpperCase()} wählen`}
                  disabled={!kannBedienen}
                  value={captains[seite] ?? ""}
                  onChange={(e) => onUpdateCaptain(seite, e.target.value)}
                >
                  <option value="">Kein Kapitän</option>
                  {captainEintraege.map((entry) => {
                    const info = captainInfo.get(entry.activePlayerId);
                    return (
                      <option key={entry.activePlayerId} value={entry.activePlayerId}>
                        {entry.name}
                        {info?.moraleReward != null ? ` · ♥+${f1(info.moraleReward)}` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : null}
            {powerSteuerung && (powerSteuerung.options.length > 0 || powerSteuerung.selectedId) ? (
              <div>
                <span className="bc-gk">Team-Power{powerSteuerung.sourceLabel ? ` · ${powerSteuerung.sourceLabel}` : ""}</span>
                <select
                  className="elm-capwahl"
                  aria-label={`${seite.toUpperCase()} Team-Power wählen`}
                  data-bc-tip={powerSteuerung.title}
                  disabled={!kannBedienen}
                  value={powerSteuerung.selectedId ?? ""}
                  onChange={(e) => onAssignTeamPower?.(seite, e.target.value || null)}
                >
                  <option value="">— {powerSteuerung.emptyLabel} —</option>
                  {powerSteuerung.options.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
                {powerSteuerung.selectedSummary ? <small>{powerSteuerung.selectedSummary}</small> : null}
              </div>
            ) : null}
            {strategieVorlagen.length > 0 && getDisciplineStrategie && onUpdateDisciplineStrategie ? (
              (() => {
                const gewaehlt = normalisiereStrategie(dSeite?.disciplineId ?? null, getDisciplineStrategie(seite));
                const def = strategieVorlagenFuer(dSeite?.disciplineId ?? null);
                const defensiv = def.find((v) => v.stufe === "defensiv");
                const offensiv = def.find((v) => v.stufe === "offensiv");
                const knoepfe = [
                  ...(defensiv ? [{ id: defensiv.id as string, label: defensiv.name }] : []),
                  { id: "__normal", label: "Normal" },
                  ...(offensiv ? [{ id: offensiv.id as string, label: offensiv.name }] : []),
                ];
                const aktiv = def.find((v) => v.id === gewaehlt) ?? null;
                return (
                  <div>
                    <span className="bc-gk">Spielweise</span>
                    <BcSeg
                      ariaLabel={`${seite.toUpperCase()} Spielweise`}
                      wert={gewaehlt ?? "__normal"}
                      gesperrt={!kannBedienen}
                      onWahl={(id) => onUpdateDisciplineStrategie(seite, id === "__normal" ? null : id)}
                      optionen={knoepfe}
                    />
                    {aktiv ? <small>{aktiv.satz}</small> : null}
                  </div>
                );
              })()
            ) : null}
            {breakingWaffen && dSeite?.disciplineId === BREAKING_DISCIPLINE_ID && breakingWaffen.aktiv ? (() => {
              // Waffenplan (22.11.), Darstellung seit 06.12.: sechs Zeilen mit Erklärtext sprengten den Einsatz-Block (bei 1920x1080 blieb dem
              // Feld nichts). In der Zeile steht nur die Zusammenfassung, der Plan selbst klappt als Blatt über dem Feld auf. Die Daten
              // (`waffen` im Aufstellungseintrag) bleiben unberührt: gezeigt = gebucht.
              const waffenSpieler = breakingWaffen.spieler(seite);
              const gesetzt = waffenSpieler.reduce((n, sp) => n + [0, 1, 2].filter((g) => Boolean(breakingWaffen.folge(seite, sp.activePlayerId)[g])).length, 0);
              const gesamt = waffenSpieler.length * 3;
              const offen = waffenOffen === seite;
              const hinweis = "Jeder Spieler nutzt in jedem Gang genau eine Waffe und darf sie von Gang zu Gang wechseln. Nur Slot 1 beginnt im Ring; wer danach eingewechselt wird, entscheidet die Wechsel-KI (Umlauf-Regel, Standzeit, Schutz). „KI“ wählt die Waffe, die beim aktuellen Gegner am schwächsten gedeckt ist.";
              return (
                <div className={`elm-waffen${offen ? " is-offen" : ""}`} data-testid={`elm-waffen-${seite}`}>
                  <span className="bc-gk">Waffen je Gang</span>
                  <button
                    type="button"
                    className="elm-waffen__knopf"
                    aria-expanded={offen}
                    data-testid={`elm-waffen-knopf-${seite}`}
                    data-bc-tip={offen ? undefined : hinweis}
                    onClick={() => setWaffenOffen(offen ? null : seite)}
                  >
                    <b>{gesetzt} von {gesamt}</b> gewählt, Rest KI <i aria-hidden="true">{offen ? "▾" : "▴"}</i>
                  </button>
                  {offen ? (
                    <div className="elm-waffen__blatt" role="group" aria-label="Waffen je Gang">
                      <div className="elm-waffen__kopf">
                        <span className="bc-gk">Waffen je Gang</span>
                        <button type="button" className="elm-waffen__zu" onClick={() => setWaffenOffen(null)}>Fertig</button>
                      </div>
                      <small>{hinweis}</small>
                      <div className="elm-waffen__raster">
                        {waffenSpieler.map((sp) => {
                          const folge = breakingWaffen.folge(seite, sp.activePlayerId);
                          return (
                            <div className="elm-waffen-zeile" key={sp.activePlayerId}>
                              <span className="elm-waffen-name"><b>{sp.slotNr}</b> <SpielerLink id={rosterCardByActivePlayerId.get(sp.activePlayerId)?.id}>{sp.name}</SpielerLink></span>
                              {[0, 1, 2].map((gang) => (
                                <label key={gang} className="elm-waffen-gang">
                                  <i>{gang + 1}</i>
                                  <select
                                    aria-label={`${sp.name}, Gang ${gang + 1}`}
                                    data-testid={`elm-waffe-${seite}-${sp.slotNr}-${gang + 1}`}
                                    disabled={!kannBedienen}
                                    value={folge[gang] ?? ""}
                                    onChange={(e) => breakingWaffen.setze(seite, sp.activePlayerId, gang, e.target.value || null)}
                                  >
                                    <option value="">KI</option>
                                    {BREAKING_WAFFEN.map((w) => (
                                      <option key={w.id} value={w.id} title={w.profil}>{w.name}</option>
                                    ))}
                                  </select>
                                </label>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })() : null}
            {anweisungen && anweisungen.aktiv && dSeite && ANWEISUNG_DISZIPLINEN.has(dSeite.disciplineId) ? (() => {
              // Anweisungen (23.12.): gleiches Muster wie der Waffenplan: in der Zeile die Zusammenfassung, die Wahl klappt als Blatt auf.
              const spieler = anweisungen.spieler(seite);
              const gesetzt = spieler.filter((sp) => Boolean(anweisungen.wahl(seite, sp.activePlayerId))).length;
              const offen = anweisungOffen === seite;
              const hinweis = "Sag jedem Spieler, was er tun soll. „Automatisch“ wählt nach Rolle und Charakter. Eigensinnige hören nicht immer und machen dann ihr Ding.";
              return (
                <div className={`elm-waffen elm-anweisungen${offen ? " is-offen" : ""}`} data-testid={`elm-anweisungen-${seite}`}>
                  <span className="bc-gk">Anweisungen</span>
                  <button
                    type="button"
                    className="elm-waffen__knopf"
                    aria-expanded={offen}
                    data-testid={`elm-anweisungen-knopf-${seite}`}
                    data-bc-tip={offen ? undefined : hinweis}
                    onClick={() => setAnweisungOffen(offen ? null : seite)}
                  >
                    <b>{gesetzt} von {spieler.length}</b> gewählt, Rest automatisch <i aria-hidden="true">{offen ? "▾" : "▴"}</i>
                  </button>
                  {offen ? (
                    <div className="elm-waffen__blatt" role="group" aria-label="Anweisungen">
                      <div className="elm-waffen__kopf">
                        <span className="bc-gk">Anweisungen</span>
                        <button type="button" className="elm-waffen__zu" onClick={() => setAnweisungOffen(null)}>Fertig</button>
                      </div>
                      <small>{hinweis}</small>
                      <div className="elm-waffen__raster">
                        {spieler.map((sp) => {
                          const gewaehlt = anweisungen.wahl(seite, sp.activePlayerId);
                          return (
                            <div className="elm-waffen-zeile elm-anweisung-zeile" key={sp.activePlayerId}>
                              <span className="elm-waffen-name"><b>{sp.slotNr}</b> <SpielerLink id={rosterCardByActivePlayerId.get(sp.activePlayerId)?.id}>{sp.name}</SpielerLink></span>
                              <select
                                aria-label={`${sp.name}, Anweisung`}
                                data-testid={`elm-anweisung-${seite}-${sp.slotNr}`}
                                disabled={!kannBedienen}
                                value={gewaehlt ?? ""}
                                onChange={(e) => anweisungen.setze(seite, sp.activePlayerId, e.target.value || null)}
                              >
                                <option value="">Automatisch</option>
                                {ANWEISUNGEN.map((a) => (
                                  <option key={a.id} value={a.id} title={a.profil}>{a.name}</option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })() : null}
          </div>
          </div>

          <div className="elm-fk">
            <div className="elm-waage" data-testid="elm-waage">
              <div className="elm-waage__z bc-t" data-testid="elm-waage-wir" data-bc-tip="Groß: der Schnitt der reinen Stärke, auf beiden Seiten gleich gerechnet. Darunter euer Schnitt mit Form, Karten, Kapitän und Rolle; beim Gegner kennt man das noch nicht.">
                <small>Wir · Ø Stärke</small>
                {f0(waage.vorschau ?? waage.eigenSchnitt)}
                <small className="elm-waage__boni">mit Karten und Boni {f0(waage.echtVorschau ?? waage.echtSchnitt)}</small>
              </div>
              <div>
                {(() => {
                  const wir = waage.vorschau ?? waage.eigenSchnitt;
                  const g = waage.gMid;
                  if (wir == null || g == null || wir + g === 0) return <div className="elm-waage__bar" style={{ background: "rgba(255,255,255,.12)" }} />;
                  const anteil = (wir / (wir + g)) * 100;
                  const lo = waage.gMax != null ? (wir / (wir + waage.gMax)) * 100 : anteil;
                  const hi = waage.gMin != null ? (wir / (wir + waage.gMin)) * 100 : anteil;
                  return (
                    <div className="elm-waage__bar" role="img" aria-label={`Nur Stärke: wir ${f0(wir)} gegen Gegner ${f0(g)}`} data-bc-tip="Der Balken vergleicht nur die Stärke: Form, Karten, Kapitän und Rolle des Gegners kennt man nicht. Schraffierte Fläche = Schwankungsbreite der Schätzung.">
                      <i style={{ width: `${anteil}%` }} />
                      <u style={{ left: `${lo}%`, width: `${Math.max(0, hi - lo)}%` }} />
                    </div>
                  );
                })()}
                <div className="elm-waage__txt">
                  {waage.vorschau != null && hoverZeile ? (
                    <span className="elm-vor">Vorschau: {hoverZeile.karte.name} auf {rollenZeile(platzWahl?.key ?? "")}</span>
                  ) : (
                    <span>
                      {gegner.status !== "geschaetzt" ? (
                        <span data-bc-tip={gegner.grund}>Gegner noch unbekannt</span>
                      ) : podGegnerNamen.length > 3 ? (
                        // Große Staffel: 15 bis 19 Namen sprengen die Zeile, sie stehen im Hover.
                        <span data-bc-tip={podGegnerNamen.join(" · ")}>gegen <b>{podGegnerNamen.length} Teams</b> · Schnitt aller</span>
                      ) : (
                        <>gegen <b>{podGegnerNamen.length > 1 ? podGegnerNamen.join(" · ") : gegner.gegnerName}</b></>
                      )}
                    </span>
                  )}
                </div>
              </div>
              <div className="elm-waage__z is-g bc-t">
                <small>Gegner · Ø Stärke</small>
                {waage.gMin != null && waage.gMax != null ? `${f0(waage.gMin)}–${f0(waage.gMax)}` : "–"}
                <small className="elm-waage__boni">Boni noch unbekannt</small>
              </div>
            </div>
            {props.wertungsModusBySide?.[seite] ? <WertungsartMarke modus={props.wertungsModusBySide[seite]!} /> : null}
            <div className="elm-hinw bc-tip-links" tabIndex={0} aria-label="Spielregel dieser Disziplin" data-bc-tip={`${form.definition.kopfzeile}${kulisse ? ` · Platz: ${kulisse.label}` : ""}`}><BcIcon name="info" /></div>
          </div>

          <div className="elm-pitchw">
            <div style={{ "--dk": diszFarbeVon(dSeite?.category) } as React.CSSProperties} className={`elm-feld__box${flaecheUrl ? " has-bild" : ""}`} data-feld={form.definition.feld} data-flaeche={flaecheId ?? undefined} data-bild={duellAnsicht ? "duell" : "raster"} data-n={platzZahlSeite}>
              {flaecheUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="elm-feld__bild" src={flaecheUrl} alt="" decoding="async" onError={() => setFlaechenFehler((alt) => (flaecheId && !alt.includes(flaecheId) ? [...alt, flaecheId] : alt))} />
              ) : null}
              {duellAnsicht ? (
                <div className="elm-duelle">
                  {slotsJeSeite[seite].map((slot) => (
                    <div className="elm-duell" key={slot.key}>
                      {platzKarte(slot)}
                      {gegnerPlatz(slot) ?? <span className="elm-geist is-leer">Gegner noch offen</span>}
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="elm-raster" style={{ "--sp": rasterSpalten } as React.CSSProperties}>{slotsJeSeite[seite].map((slot) => platzKarte(slot))}</div>
                </>
              )}
              {/* Fuss des Feldes: erwartete Gegner; die Vorschau-Leiste liegt an DERSELBEN Stelle, so verdeckt sie weder Karten noch Formkarten. */}
              <div className="elm-fuss">
                {!duellAnsicht && einGegnerZaehlt && gegnerImFeld.some(Boolean) ? (
                  <div className={`elm-gegnerreihe${vorschauId && rosterCardByActivePlayerId.get(vorschauId) ? " is-verdeckt" : ""}`}>
                    <h4 className="elm-vermutet" title={GEGNER_ECHT_HINWEIS} data-testid="elm-gegner-vermutet">{gegnerVermutetText(gegner, Boolean(gs && duelleNachLeistung(gs, dSeite?.disciplineId, context.matchday.id)))}</h4>
                    <div className="elm-raster is-gegner" style={{ "--sp": rasterSpalten } as React.CSSProperties}>{gegnerImFeld.map((g, i) => g ?? <span key={i} />)}</div>
                  </div>
                ) : null}
                {duellAnsicht && gegner.status === "geschaetzt" && gegnerImFeld.some(Boolean) ? (
                  <p className="elm-vermutet is-duell" title={GEGNER_ECHT_HINWEIS} data-testid="elm-gegner-vermutet">{gegnerVermutetText(gegner)}</p>
                ) : null}
                {vorschauLeiste("feld")}
              </div>
            </div>
          </div>

          <div className="elm-unten" style={{ "--dk": diszFarbeVon(dSeite?.category) } as React.CSSProperties}>
          {formSteuerung && kartenWirkungJeSeite[seite] ? (
            <EinsatzlisteKartenHand
              w={kartenWirkungJeSeite[seite]!}
              colorLabel={formSteuerung.colorLabel}
              minuskarten={props.minuskarten ?? null}
              primaryId={formSteuerung.primarySelectedId}
              secondaryId={formSteuerung.secondarySelectedId}
              primaryFrei={new Set(formSteuerung.primaryOptions.map((o) => o.id))}
              secondaryFrei={new Set(formSteuerung.secondaryOptions.map((o) => o.id))}
              gesperrt={!kannBedienen}
              wartet={formWartet}
              onWahl={(art, id) => onAssignDisciplineFormCard?.(seite, art, id, formSteuerung.disciplineId)}
            />
          ) : null}
          </div>
        </BcPanel>

        {/* ------------ Kontext ------------ */}
        <BcSheet offen={blatt === "kontext"} onSchliessen={() => setBlatt(null)} className="elm-kontext" data-testid="elm-kontext">
          <div className="elm-ktabs" role="tablist">
            <button type="button" role="tab" aria-selected={kontextTab === "rolle"} className={kontextTab === "rolle" ? "is-an" : ""} onClick={() => setKontextTab("rolle")}>Rolle</button>
            <button type="button" role="tab" aria-selected={kontextTab === "gegner"} className={kontextTab === "gegner" ? "is-an" : ""} onClick={() => setKontextTab("gegner")}>Gegner</button>
            <button type="button" role="tab" aria-selected={kontextTab === "karten"} className={kontextTab === "karten" ? "is-an" : ""} onClick={() => setKontextTab("karten")} data-testid="elm-tab-karten" title="Karten-Wirkung">Karten</button>
            <button type="button" role="tab" aria-selected={kontextTab === "ausruestung"} className={kontextTab === "ausruestung" ? "is-an" : ""} onClick={() => setKontextTab("ausruestung")} data-testid="elm-tab-ausruestung">Ausrüstung</button>
            <button type="button" role="tab" aria-selected={kontextTab === "formmoral"} className={kontextTab === "formmoral" ? "is-an" : ""} onClick={() => setKontextTab("formmoral")} data-testid="elm-tab-formmoral" title="Form und Moral">Form</button>
            {zusammenhalt ? (
              <button type="button" role="tab" aria-selected={kontextTab === "zusammenhalt"} className={kontextTab === "zusammenhalt" ? "is-an" : ""} onClick={() => setKontextTab("zusammenhalt")} data-testid="elm-tab-zusammenhalt" title="Zusammenhalt" aria-label="Zusammenhalt">
                <BcIcon name="team" />
                {zusammenhalt.paare.length > 0 ? <span className="pkt zh-pkt">{zusammenhalt.paare.length}</span> : null}
              </button>
            ) : null}
            <button type="button" role="tab" aria-selected={kontextTab === "pruefung"} className={kontextTab === "pruefung" ? "is-an" : ""} onClick={() => setKontextTab("pruefung")}>
              Prüfung
              {fehlerAnzahl + warnAnzahl > 0 ? <span className="pkt">{fehlerAnzahl + warnAnzahl}</span> : <span className="pkt is-gut">✓</span>}
            </button>
          </div>
          {vorschauLeiste("rand")}
          <div className="elm-kb">{kontextTab === "rolle" ? rolleTab : kontextTab === "gegner" ? gegnerTab : kontextTab === "formmoral" ? formMoralTab : kontextTab === "karten" ? kartenTab : kontextTab === "ausruestung" ? ausruestungTab : kontextTab === "zusammenhalt" && zusammenhaltTab ? zusammenhaltTab : pruefTab}</div>
        </BcSheet>
      </div>

      <div className="elm-phonebar bc-nurphone">
        <button type="button" className="bc-btn bc-btn--klein" onClick={() => setBlatt("kader")}><BcIcon name="team" /> Kader</button>
        <button type="button" className="bc-btn bc-btn--klein" disabled={!kannVerteilen || !onApplyAssignments} onClick={() => verteile("auffuellen")}><BcIcon name="zauber" /> Lücken füllen</button>
        <button type="button" className="bc-btn bc-btn--klein" onClick={() => setBlatt("kontext")}><BcIcon name="info" /> Rolle</button>
      </div>

      <BcSheet modal titel="Form & Moral" offen={profilBlatt != null} onSchliessen={() => setProfilBlatt(null)} className="elm-profilblatt" data-testid="elm-profilblatt">
        {profilBlatt && fmVon(profilBlatt) ? (
          <FormMoralProfil name={spielerName(profilBlatt)} a={fmVon(profilBlatt)!} ursachen={ursachenVon(profilBlatt)} disziplinName={disziplinNameVon} />
        ) : null}
      </BcSheet>

      <div className="bc-dock" data-testid="elm-dock">
        <div className="elm-stat">
          <span className={`bc-lampe ${fehlerAnzahl > 0 ? "is-fe" : warnAnzahl > 0 ? "is-wa" : ""}`} />
          <b>{abgegeben ? "ABGEGEBEN" : gesperrt ? "NICHT ABGABEBEREIT" : "ABGABEBEREIT"}</b>
          <span>
            {abgabeFest
              ? "Für diesen Spieltag festgelegt. Aufstellung, Kapitän und Formkarten lassen sich nicht mehr ändern."
              : abgegeben
              ? lineupSaveCta.detail
              : gesperrt
                ? (pruefsaetze.find((s) => s.ton === "fehler")?.satz ?? lineupSaveCta.detail)
                : warnAnzahl > 0
                  ? `${warnAnzahl} Warnung${warnAnzahl === 1 ? "" : "en"}, kein Hindernis`
                  : "Alles in Ordnung"}
          </span>
        </div>
        <div className="elm-ges bc-nurdesk">
          <strong className="bc-t">{gesamtOffen ? "–" : f0(ges)}</strong>
          <small>echte Stärke zusammen</small>
        </div>
        <span className="elm-leeren bc-nurdesk" role="group" aria-label="Taktik leeren" data-testid="elm-leeren">
          <button type="button" className="bc-btn" disabled={!kannVerteilen || !onApplyAssignments} onClick={() => leeren(seite)} data-testid="elm-leeren-seite" data-bc-tip={festgelegt ? festHinweis : "Nur die gerade gewählte Disziplin leeren"}>
            {disziplin(seite)?.displayName ?? seite.toUpperCase()} leeren
          </button>
          <button type="button" className="bc-btn" disabled={!kannVerteilen || !onApplyAssignments} onClick={() => leeren("alle")} data-testid="elm-leeren-alle" data-bc-tip={festgelegt ? festHinweis : "Beide Disziplinen leeren"}>
            Beide leeren
          </button>
        </span>
        {zurArena ? null : (
          // Der Weg in die Arena bleibt sichtbar, auch solange der Knopf noch "Abgeben" heißt:
          // Wer hier steht, soll wissen, wohin die Abgabe führt (Gameplay-Smoke prüft das).
          <span className="elm-weg" data-testid="elm-arena-weg">
            {abgegeben ? "Arena öffnet zum Spieltag" : "Danach: Arena"}
          </span>
        )}
      </div>

      <BcSheet modal offen={steuerungOffen} onSchliessen={() => setSteuerungOffen(false)} titel="Mehr" data-testid="elm-steuerung">
        <div className="elm-ctl">
          {onOpenNachDemSpieltag ? <button type="button" className="bc-btn bc-btn--klein" onClick={onOpenNachDemSpieltag} data-bc-tip="Form und Moral nach dem letzten Spieltag">Nach dem Spieltag ansehen</button> : null}
          {steuerungOffen ? controlsSlot : null}
        </div>
      </BcSheet>

      {toast ? <div className="elm-toast" role="status" data-testid="elm-toast">{toast}</div> : null}
    </div>
  );
}
