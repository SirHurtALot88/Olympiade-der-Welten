"use client";

/**
 * EINSATZLISTE MODERN (Welle 1, 17.11.) — der Broadcast-Stil für die echte Seite.
 *
 * Vorlage: public/mockups/einsatzliste-modern-17-11.html, Plan: docs/design/oly-seiten-modern-17-11.md.
 * Diese Ansicht nimmt dieselben Props wie `LineupNewLook` (die klassische bleibt daneben erreichbar,
 * `lib/lineups/einsatzliste-look.ts`) und erfindet keine Spiellogik: Platzwerte, Rollen, Kandidaten,
 * Verletzungsrisiko, Formkarten, Captains, Validierung und Speichern kommen aus den Props, die der
 * Client ohnehin berechnet. Neu gerechnet wird nur Anzeige (Gold-Raute, Gegner-Schätzung, Waage) und
 * die Verteilung für „Beste Aufstellung"/„Lücken füllen" (`einsatzliste-modern-logik.ts`).
 *
 * WAS DER PROTOTYP ERFUNDEN HATTE UND HIER FEHLT: Spieler-Form (Pfeil), Siegchance, Gruppenprognose.
 * Es gibt im Spielstand keine Spieler-Form; Erschöpfung (`fatigueCount`), Verletzung und
 * Verletzungsrisiko sind echt und stehen an deren Stelle.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { BcHero, HoverKarte, BcIcon, BcMarke, BcPanel, BcReiter, BcSeg, BcSheet, BcTable, BcChip, BcLast, NamenLink, type BcTableColumn } from "@/components/foundation/broadcast";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { getPlayerPortraitInitials, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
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
import { setzeEinsatzlisteLook } from "@/lib/lineups/einsatzliste-look";
import { einsatzVersprechenFuer, versprechenHover, versprechenSatz, type EinsatzVersprechen } from "@/lib/morale/einsatz-versprechen";
import { berechneDisziRang, berechneGegnerRaenge, type DisziRang, type GegnerRangZeile } from "@/lib/lineups/einsatzliste-diszi-rang";
import { setEinsatzlisteAbgabe } from "@/lib/foundation/einsatzliste-abgabe-store";
import { vorladeArenaDateien } from "@/lib/foundation/battle-arena/arena-vorladen";
import { formationFuerSeite, type GelegteFormation } from "@/lib/lineups/formation";
import { schaetzeGegnerAufstellung, type GegnerSchaetzung } from "@/lib/lineups/gegner-schaetzung";
import { uebersetzeLineupFehlerListe } from "@/lib/lineups/lineup-fehlertexte";
import { berechneSlotAufschlag, type MatchdayIntensityStage } from "@/lib/lineups/matchday-slot-roles";
import { VORSTELLUNG_FOOTBALL_SLOT_SKALA } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { normalisiereStrategie, strategieVorlagenFuer } from "@/lib/lineups/strategie-vorlagen";
import { BREAKING_DISCIPLINE_ID, BREAKING_WAFFEN } from "@/lib/lineups/breaking-waffen";
import { kapitaenGleichFuer, kapitaenVerletzungHalbiert } from "@/lib/resolve/kapitaen-regel";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import {
  arenaMutatorTreffer,
  arenaWertKurztext,
  kapitaenArenaZuschlagFuer,
  kapitaenArenaAnzeigeFuer,
  rechneArenaWert,
  type ArenaWertAufschluesselung,
} from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { buildFormMoralMultipliers, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import { kapitaensFormVorschau, kapitaensKarteAusAuswahl } from "@/lib/morale/kapitaens-form";
import { beitragText, deltaText, einsatzRechnung, platzTeile } from "@/lib/ausruestung/ausruestung-seite-modell";
import { ATTRIBUT_LABEL, FAMILIE_BY_ID, SELTENHEIT_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { MiniTeil, SELTENHEIT_FARBE, TeilIcon } from "@/app/foundation/ausruestung/TeilIcon";
import "@/app/foundation/ausruestung/ruhm-truhen.css";
import "@/app/foundation/ausruestung/ausruesten-ansicht.css";
import { buildMatchdayMutatorTraitsBySide } from "@/lib/lineups/legacy-lineup-modifiers";
import { baueSlotBelastungsVorschau, slotEinsatzProjektion, type SlotBelastungsVorschau } from "@/lib/lineups/einsatzliste-belastung";
import { BELASTUNGS_STUFEN_TEXT } from "@/lib/fatigue/belastung-regel";

import type { WertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";
import type { LineupNewLookProps } from "@/app/foundation/legacy-lineup-lab/LineupNewLook";
import { EinsatzlisteKartenHand, FORM_HEX } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteKartenHand";
import { EinsatzlisteGegnerTab } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteGegnerTab";
import { FeldHintergrund } from "@/app/foundation/legacy-lineup-lab/EinsatzlisteFeldHintergrund";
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
import { saisonAnzeige } from "@/lib/season/season-label";

type Props = LineupNewLookProps;
type Karte = Props["rosterCardByActivePlayerId"] extends Map<string, infer C> ? C : never;
type KandidatEintrag = Props["candidateGroups"][number]["entries"][number];

const SEITEN: readonly Seite[] = ["d1", "d2"];
const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f1 = (wert: number | null | undefined) => (wert == null || !Number.isFinite(wert) ? "–" : ZAHL.format(wert));
const f0 = (wert: number | null | undefined) => (wert == null || !Number.isFinite(wert) ? "–" : String(Math.round(wert)));
const vz = (wert: number) => `${wert > 0 ? "+" : wert < 0 ? "−" : "±"}${ZAHL.format(Math.abs(wert))}`;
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
function AusfallZeichen({ gesperrt, klasse = "", testid }: { gesperrt: boolean; klasse?: string; testid?: string }) {
  return gesperrt ? (
    <span className={`elm-aus elm-aus--karte ${klasse}`} role="img" aria-label="Gesperrt" data-bc-tip="Gesperrt (Rote Karte oder fünf Gelbe): nicht einsetzbar, Training läuft weiter" data-testid={testid} />
  ) : (
    <span className={`elm-aus elm-aus--kreuz ${klasse}`} role="img" aria-label="Verletzt" data-bc-tip="Verletzt: nicht einsetzbar" data-testid={testid}>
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
function LastZahl({ b, gross }: { b: SlotBelastungsVorschau | null; gross?: boolean }) {
  if (!b) return null;
  const titel =
    b.regel === "v2" && b.teile
      ? `Ausdauerkosten ${ZAHL.format(b.last)}: Grundkosten ${ZAHL.format(b.teile.grundlast)} (Belastung ${BELASTUNGS_STUFEN_TEXT[b.teile.stufe]}, Schwelle ${b.teile.schwelle})${b.zusatzText ? `, ${b.zusatzText}` : ""}. Erschöpfung ${Math.round(b.fatigueVorher)} → ${Math.round(b.fatigueNachher)}, Verletzungsrisiko ${ZAHL.format(b.risikoProzent)} %.`
      : `Ausdauerkosten ${ZAHL.format(b.last)} (alte Belastungsregel dieser Saison: 16 × Wesenszug × Einsatz, für jeden Platz gleich; die Staffelung nach Platz und Widerstand gilt ab der nächsten Saison). Erschöpfung ${Math.round(b.fatigueVorher)} → ${Math.round(b.fatigueNachher)}, Verletzungsrisiko ${ZAHL.format(b.risikoProzent)} %.`;
  return (
    <span className={`elm-lz is-${b.ton}${gross ? " is-gross" : ""} bc-t`} data-bc-tip={titel} data-testid="elm-last-zahl">
      {ZAHL.format(b.last)}
    </span>
  );
}

/**
 * Pixel-Figur eines Spielers auf dem Feld (PixelLab-Grundpose aus `public/sprites/figuren/`, derselbe Bestand und
 * dieselbe Zuordnung Spieler -> Figur wie in Arena und Battle Arena). Fehlt die Figur, bleibt nur das Porträt
 * der Platzkarte. Es werden keine Figuren oder Animationen neu erzeugt.
 */
function FeldFigur({ spielerId, blick, klasse }: { spielerId: string | null | undefined; blick: "east" | "west"; klasse: string }) {
  const [fehler, setFehler] = useState(false);
  const sprite = getFigurSpriteForPlayer(spielerId);
  if (!sprite || fehler) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={klasse} src={figurPoseUrl(sprite, blick)} alt="" draggable={false} loading="lazy" decoding="async" onError={() => setFehler(true)} data-testid="elm-figur" />
  );
}

/** Disziplin-Farbe nach Kategorie (Power rot, Speed grün, Mental blau, Social gelb): dieselben Farben wie Formkarten und Klassen. */
const FARBE_NAME: Record<string, string> = { red: "Rot", green: "Grün", blue: "Blau", yellow: "Gelb" };
const diszFarbeVon = (kategorie: string | null | undefined): string | undefined => {
  const f = getFormCardColorForDisciplineCategory(kategorie);
  return f ? FORM_HEX[f] : undefined;
};
/** Klassenfarbe eines Spielers (bestehendes Klassen-Schema der Formkarten, nichts Neues). */
const klassenFarbeVon = (klasse: string | null | undefined): string | undefined => {
  const f = klasse ? getPlayerClassColor({ className: klasse } as never) : null;
  return f ? FORM_HEX[f] : undefined;
};

/** Versprochene Einsaetze (22.12.): kleine Marke am Platz und oben am Kader-Bild (kostet keine Zeile), Hover nennt Rest, Frist und Herkunft. Erfuellt oder abgelaufen = keine Marke. */
function ZusageMarke({ liste, klasse = "", testid, zahl = false }: { liste: EinsatzVersprechen[] | undefined; klasse?: string; testid: string; zahl?: boolean }) {
  if (!liste?.length) return null;
  return (
    <HoverKarte<HTMLSpanElement>
      breite={260}
      inhalt={liste.map((v) => (
        <div key={v.quelle + v.bisSpieltag + v.herkunft} className="elm-zh">
          <b>{versprechenSatz(v)}</b>
          <span>
            {v.herkunft} · bisher {v.geschafft} von {v.ziel}
          </span>
          {v.erreichbar ? null : <span className="elm-zh__knapp">Nicht mehr ganz zu schaffen.</span>}
        </div>
      ))}
    >
      {(p) => (
        <span {...p} className={`elm-zusage${klasse ? ` ${klasse}` : ""}`} aria-label={versprechenHover(liste)} data-testid={testid}>
          Zusage{zahl ? ` ${liste[0]!.offen}×` : ""}
        </span>
      )}
    </HoverKarte>
  );
}

/** Kader-Spalten, die in schmalen Fenstern weichen (Karte: Formkarten-Hand; Ausrüstung, Form, Moral: rechte Reiter). */
const KADER_AUSGEBLENDET = {
  voll: [] as string[],
  mittel: ["ausr"],
  schmal: ["karte", "ausr"],
  knapp: ["karte", "ausr", "res", "form", "moral", "last"],
};

/** Gegner-Rang im Kopf (21.11.): Duell „gegen Team · 3.“, Vierergruppe alle drei Gegner mit ihrem Liga-Rang (Rang 1 = bester). */
function GegnerRangKopf({ gegner }: { gegner: GegnerRangZeile[] }) {
  const pod = gegner.length > 1;
  const text = (g: GegnerRangZeile) => {
    const r = g.liga ?? g.gesamt;
    return `${g.name}: ${r != null ? `${r}.` : "ohne Rang"}${g.liga != null && g.ligaName ? ` in ${g.ligaName}` : ""}${g.gesamt != null && g.gesamtVon != null ? `, ${g.gesamt}. von ${g.gesamtVon}` : ""}`;
  };
  return (
    <span className="elm-rang__geg" data-testid="elm-gegner-rang" title={`${pod ? "Gegner der Vierergruppe" : "Gegner"}, Rang in dieser Disziplin: ${gegner.map(text).join(" · ")}`}>
      <em>{pod ? "Pod" : "gegen"}</em>
      {gegner.map((g) => {
        const r = g.liga ?? g.gesamt;
        return (
          <span key={g.teamId}>
            {pod ? g.kuerzel : g.name} <b className="bc-t">{r != null ? `${r}.` : "–"}</b>
            {g.liga != null && g.ligaName && !pod ? <span>{g.ligaName}</span> : null}
            {g.gesamt != null && g.gesamtVon != null && g.liga != null ? <small className="bc-t">· {g.gesamt}. von {g.gesamtVon}</small> : null}
          </span>
        );
      })}
    </span>
  );
}

/** Kopf-Zeile der Disziplin-Karte: „UNSER RANG · KADERSTÄRKE“, groß der Ligarang, klein der Rang unter allen. */
function RangEyebrow({ seite, rang, fallback, gegner = [], format = null, modus = null }: { seite: string; rang: DisziRang | null; fallback: number | null; gegner?: GegnerRangZeile[]; format?: ReactNode; modus?: WertungsModusAnzeige | null }) {
  // WERTUNGSMODUS (O12, 13.12.): Team-Score oder Solo-Duelle, dieselbe Marke wie Spieltagswertung/Spielplan (gezeigt = gebucht).
  const modusMarke = modus ? (
    <small className={`elm-wm is-${modus.modus}`} data-testid={`elm-wertungsmodus-${seite}`} data-modus={modus.modus} data-bc-tip={`${modus.erklaerung} ${modus.remis}`}>
      {wertungsWortEinsatzliste(modus.marke)}
    </small>
  ) : null;
  format = modusMarke ? <>{format}{modusMarke}</> : format;
  const quelle = rang?.quelle === "saison" ? "Saison" : "Kaderstärke";
  const gegnerZeile = gegner.length > 0 ? <GegnerRangKopf gegner={gegner} /> : null;
  if (!rang) return <span className="elm-rang">Disziplin-Rang {fallback ?? "–"}{format}{gegnerZeile}</span>;
  const haupt = rang.liga ?? rang.gesamt;
  const hauptText = rang.liga != null ? `Liga ${rang.ligaName?.slice(-1) ?? ""}` : "alle Teams";
  const titel = `Unser Rang in dieser Disziplin (${quelle === "Saison" ? "Saisonwertung nach Teampunkten" : "nach Kaderstärke: Summe der sechs höchsten Stärkewerte, noch keine Wertung"}): ${rang.liga != null ? `${rang.liga}. in ${rang.ligaName}, ` : ""}${rang.gesamt}. von ${rang.gesamtVon} Teams${rang.abstandVordermann != null ? `. ${rang.abstandVordermann} Punkte bis zum Vordermann` : ""}.`;
  return (
    <span className="elm-rang" data-bc-tip={titel}>
      <span className="elm-rang__ko">Disziplin-Rang · {quelle === "Saison" ? "nach Saisonwertung" : "nach Kaderstärke"}{format}</span>
      <span className="elm-rang__za">
        <b className="bc-t">{haupt}.</b>
        <span>{hauptText}</span>
        {rang.liga != null ? <small className="bc-t">· {rang.gesamt}. von {rang.gesamtVon}</small> : null}
      </span>
      {gegnerZeile}
    </span>
  );
}

/** Freier Streifen oben im Feld (px): Gold-Raute und Kapitän-Marke ragen über die Karte hinaus. */
const FELD_KOPF = 12;
/** Gegner-Kacheln stehen unter der Überschrift „Erwartete Gegner-Aufstellung“ (rechts oben), auch wenn die eigene Karte höher steht. */
const geistHoehe = (geist: HTMLElement, y: number) => Math.max(y, 34 + geist.offsetHeight / 2);
/** Anteil des Feldes (Breite) fuer die eigenen Karten bei zweireihigen Leisten mit geteiltem Feld; der Rest gehoert der erwarteten Gegner-Aufstellung. */
const ANTEIL_EIGEN_REIHIG = 0.54;

export default function EinsatzlisteModern(props: Props) {
  const {
    context,
    slots,
    selections,
    activeSlotKey,
    onActiveSlotChange,
    rosterCardByActivePlayerId,
    slotCandidateSummaryByKey,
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
    onUndo,
    undoInfo,
    isReadOnly,
    isBusy,
    isSavingLineup = false,
    matchdayPreviewCards,
    lineupFlowSummary,
    lineupSaveCta,
    lineupReadyToSave,
    lineupFinishItems,
    onSaveDraft,
    getDisciplineIntensity,
    onUpdateDisciplineIntensity,
    disciplineTacticPreviewBySide,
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
    formCardControlsBySide,
    onAssignDisciplineFormCard,
    formCardSavePendingSide,
    staffelPairGamesByKey = null,
    kulisseBySide = null,
    teamPowerControlsBySide,
    onAssignTeamPower,
    onOpenPlayer,
  } = props;

  const [seite, setSeite] = useState<Seite>("d1");
  const [kontextTab, setKontextTab] = useState<"rolle" | "gegner" | "pruefung" | "formmoral" | "karten" | "ausruestung" | "zusammenhalt">("rolle");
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
  const [steuerungOffen, setSteuerungOffen] = useState(false);
  const [sortKey, setSortKey] = useState<"platz" | "disz" | "last" | "name" | "res" | "lasthier" | "form" | "moral" | "karte">("platz");
  /** Zweiter Klick auf dieselbe Spalte dreht die Richtung (Designregel: alle Tabellen sortierbar). */
  const [sortUmgekehrt, setSortUmgekehrt] = useState(false);
  const klickSort = (key: typeof sortKey) => {
    if (key === sortKey) setSortUmgekehrt((u) => !u);
    else { setSortKey(key); setSortUmgekehrt(false); }
  };
  const [kaderFilter, setKaderFilter] = useState<"alle" | "frei" | "gesetzt" | "gesperrt">("alle");
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [profilBlatt, setProfilBlatt] = useState<string | null>(null);
  const [warumId, setWarumId] = useState<string | null>(null);
  const [zieht, setZieht] = useState<{ id: string; von: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ruettel, setRuettel] = useState(false);
  const [flaechenFehler, setFlaechenFehler] = useState<string[]>([]);
  const toastTimer = useRef<number | null>(null);
  const kannBedienen = !isReadOnly && !isBusy;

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
  const disziplin = (s: Seite) => (s === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2) ?? null;
  // FORMAT JE SPIEL (29.11., lib/resolve/format-varianten-anzeige.ts): „Hockey · Shootout“ -- dieselbe Abfrage wie Umschlag,
  // Spielplan und Arena (gezeigt = gebucht). `null`, wenn die Disziplin kein Format zeigt.
  const formatJeSeite = useMemo(() => {
    const gsF = context?.gameState ?? null;
    const md = context?.matchday?.id ?? context?.matchdayId ?? null;
    const fuer = (d: { disciplineId?: string | null; displayName?: string | null } | null | undefined) =>
      d?.disciplineId ? formatAnzeigeFuer(gsF, d.disciplineId, md, d.displayName ?? null) : null;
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

  // Aktiver Platz: der des Clients, solange er zur gewählten Seite passt, sonst der erste offene.
  const aktiverSlot = useMemo(() => {
    const gesetzt = activeSlotKey ? slots.find((slot) => slot.key === activeSlotKey) ?? null : null;
    return gesetzt && gesetzt.disciplineSide === seite ? gesetzt : null;
  }, [activeSlotKey, slots, seite]);
  const fokusSlot = aktiverSlot ?? slotsJeSeite[seite].find((slot) => !selections[slot.key]) ?? slotsJeSeite[seite][0] ?? null;

  // Der Client-Zustand folgt der Seite: eine andere Seite zu wählen heißt, ihren Platz zu fokussieren.
  const waehleSeite = useCallback(
    (naechste: Seite) => {
      setSeite(naechste);
      const ziel = slotsJeSeite[naechste].find((slot) => !selections[slot.key]) ?? slotsJeSeite[naechste][0];
      if (ziel) onActiveSlotChange(ziel.key);
    },
    [slotsJeSeite, selections, onActiveSlotChange],
  );
  const ersteSynchronisation = useRef(false);
  useEffect(() => {
    if (ersteSynchronisation.current) return;
    const slot = activeSlotKey ? slots.find((entry) => entry.key === activeSlotKey) : null;
    if (slot) {
      ersteSynchronisation.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliges Übernehmen der Client-Seite
      setSeite(slot.disciplineSide);
    }
  }, [activeSlotKey, slots]);

  /* ---------------- Gold (Bestbesetzung) und Gegner-Schätzung ---------------- */
  const verletzte = useMemo(() => {
    const ids = new Set<string>();
    for (const [id, karte] of rosterCardByActivePlayerId) {
      if (karte.availabilityBlocker === "player_injured_unavailable" || karte.injuryStatus === "injured") ids.add(id);
    }
    return ids;
  }, [rosterCardByActivePlayerId]);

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
  const platzWert = useCallback(
    (id: string, slotKey: string) => playerBestSlotSummaryByActivePlayerId.get(id)?.find((e) => e.slotKey === slotKey)?.projectedScore ?? null,
    [playerBestSlotSummaryByActivePlayerId],
  );
  const kannSpielen = useCallback(
    (id: string, slotKey: string) => {
      const slot = slots.find((entry) => entry.key === slotKey);
      if (!slot || verletzte.has(id) || platzWert(id, slotKey) == null) return false;
      const cap = captainSeite.get(id);
      return !cap || cap === slot.disciplineSide;
    },
    [slots, verletzte, platzWert, captainSeite],
  );

  /* ---------------- Belastung je Platz (Last-Vorschau, gezeigt = gebucht) ---------------- */
  const belastungsRegel = context?.belastungsRegel ?? "alt";
  const rosterRefJeAktiv = useMemo(() => {
    const jeSpieler = new Map((context?.rosterPlayers ?? []).map((ref) => [ref.id, ref] as const));
    return new Map((context?.activePlayers ?? []).map((aktiv) => [aktiv.id, jeSpieler.get(aktiv.playerId) ?? null] as const));
  }, [context?.rosterPlayers, context?.activePlayers]);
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
      });
    },
    [slots, rosterRefJeAktiv, belastungsRegel, slotRoleByKey, getDisciplineIntensity],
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

  const werteListe = useMemo(() => [...playerBestSlotSummaryByActivePlayerId.entries()], [playerBestSlotSummaryByActivePlayerId]);
  const verteile = (modus: "optimieren" | "auffuellen") => {
    if (!kannBedienen || !onApplyAssignments) return;
    const v = berechneVerteilung({
      modus,
      slots: slots.map((slot) => ({ key: slot.key, side: slot.disciplineSide })),
      selections,
      werte: werteListe,
      ausgeschlossen: verletzte,
      captainSeite,
      nameVon: spielerName,
      // „Lücken füllen“ gilt nur der gerade aktiven Disziplin (Chris 21.11.), „Beste Aufstellung“ bleibt über beide.
      nurSeite: modus === "auffuellen" ? seite : undefined,
    });
    if (v.wechsel.length === 0) {
      meldung(modus === "optimieren" ? "Das ist schon die beste Verteilung." : `In ${disziplin(seite)?.displayName ?? "dieser Disziplin"} gibt es keine Lücke zu füllen.`);
      return;
    }
    onApplyAssignments(
      v.neu,
      modus === "optimieren" ? `Beste Aufstellung gesetzt (${vz(v.gewinn)})` : `${v.wechsel.length === 1 ? "1 Lücke" : `${v.wechsel.length} Lücken`} in ${disziplin(seite)?.displayName ?? seite.toUpperCase()} gefüllt`,
      `${v.wechsel.length} Plätze geändert`,
    );
  };
  /** Leeren: nur die aktive Disziplin (`seite`) oder beide (`alle`); die andere Seite bleibt stehen. */
  const leeren = (was: Seite | "alle") => {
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

  /* ---------------- Kader ---------------- */
  const fokusWert = fokusSlot ? slotPreviewByKey.get(fokusSlot.key)?.projected.totalProjected ?? null : null;
  const fokusBesetzer = fokusSlot ? selections[fokusSlot.key] ?? "" : "";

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
    /** Last-Vorschau dieses Spielers auf dem gewählten Platz (Resistenz, Last hier). */
    hier: SlotBelastungsVorschau | null;
  };
  const kaderZeilen = useMemo<KaderZeile[]>(() => {
    const gesehen = new Map<string, KaderZeile>();
    for (const gruppe of candidateGroups) {
      for (const eintrag of gruppe.entries) {
        const id = eintrag.player.activePlayerId;
        if (!id || gesehen.has(id)) continue;
        const asc = eintrag.activeSlotCandidate;
        const wert = fokusSlot ? (platzWert(id, fokusSlot.key) ?? asc?.projectedScore ?? null) : null;
        const grund = asc?.blockReason ?? null;
        const hart = grund && grund !== "already_assigned_other_discipline" ? (grund === "player_injured_unavailable" && eintrag.player.gesperrt ? "gesperrt (Karte)" : (SPERRTEXT[grund] ?? "gesperrt")) : null;
        gesehen.set(id, {
          id,
          karte: eintrag.player,
          wert,
          delta: wert != null && fokusWert != null && fokusBesetzer && fokusBesetzer !== id ? Number((wert - fokusWert).toFixed(1)) : null,
          sperre: hart,
          ausfall: grund === "player_injured_unavailable",
          platz: platzVonSpieler.get(id) ?? null,
          disz: fokusSlot ? eignung(id, fokusSlot.disciplineSide) : null,
          last: eintrag.player.fatigueCount ?? null,
          gold: fokusSlot ? (gold.kostenVon(id, fokusSlot.key) ?? Infinity) <= GOLD_TOLERANZ : false,
          hier: fokusSlot ? belastungFuer(id, fokusSlot.key) : null,
        });
      }
    }
    return [...gesehen.values()];
  }, [candidateGroups, fokusSlot, fokusWert, fokusBesetzer, platzVonSpieler, platzWert, eignung, gold, belastungFuer]);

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
  /** Wessen Werte die Plätze gerade als Vorschau zeigen: der gezogene Spieler, sonst der unter der Maus im Kader. */
  const vorschauId = zieht?.id ?? hoverId ?? null;

  /* ---------------- Vierergruppe: alle drei Gegner (21.11.) ---------------- */
  const podEintrag = spieltagsGegner?.find((x) => x.disciplineSide === seite && x.art === "pod") ?? null;
  const podGegnerNamen = podEintrag?.gegnerNamen ?? [];
  // Jeder der drei Mitspieler einzeln geschätzt; die Waage vergleicht gegen ihren Schnitt, nicht gegen den
  // Duell-Gegner des Spielplans (der gehört zur anderen Disziplin des Spieltags).
  const podSchnitt = useMemo(() => {
    const id = (seite === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2)?.disciplineId ?? null;
    const ids = podEintrag?.gegnerTeamIds ?? [];
    if (!context || !id || ids.length < 2) return null;
    const slotCount = slots.filter((slot) => slot.disciplineSide === seite).length;
    const spannen = ids.flatMap((gegnerTeamId) => {
      try {
        const s = schaetzeGegnerAufstellung({
          gameState: context.gameState,
          eigenesTeamId: context.team.id,
          seasonId: context.season.id,
          matchdayId: context.matchday.id,
          seiten: [{ seite, disciplineId: id, slotCount }],
          gegnerTeamId,
        });
        const schnitt = s.status === "geschaetzt" ? s.seiten[seite]?.schnitt ?? null : null;
        return schnitt ? [schnitt] : [];
      } catch {
        return [];
      }
    });
    if (spannen.length === 0) return { min: null, max: null };
    const mittel = (zahlen: number[]) => zahlen.reduce((a, b) => a + b, 0) / zahlen.length;
    return { min: mittel(spannen.map((x) => x.min)), max: mittel(spannen.map((x) => x.max)) };
  }, [context, slots, seite, podEintrag]);

  /* ---------------- Waage ---------------- */
  const waage = useMemo(() => {
    const liste = slotsJeSeite[seite];
    const eigen = liste.flatMap((slot) => {
      const id = selections[slot.key];
      const wert = id ? eignung(id, seite) : null;
      return wert != null ? [{ slot, wert }] : [];
    });
    const sum = (zahlen: number[]) => zahlen.reduce((a, b) => a + b, 0);
    let eigenSchnitt = eigen.length ? sum(eigen.map((e) => e.wert)) / eigen.length : null;
    let vorschau: number | null = null;
    if (hoverZeile && fokusSlot && hoverZeile.disz != null && eigenSchnitt != null) {
      const ohne = eigen.filter((e) => e.slot.key !== fokusSlot.key && selections[e.slot.key] !== hoverZeile.id);
      const mit = [...ohne.map((e) => e.wert), hoverZeile.disz];
      vorschau = sum(mit) / mit.length;
    } else if (hoverZeile && fokusSlot && hoverZeile.disz != null && eigenSchnitt == null) {
      vorschau = hoverZeile.disz;
    }
    if (eigenSchnitt == null && vorschau == null) eigenSchnitt = null;
    const gegnerSeite = gegner.status === "geschaetzt" ? gegner.seiten[seite] ?? null : null;
    const spannen = gegnerSeite?.slots.flatMap((s) => (s.spanne ? [s.spanne] : [])) ?? [];
    const gMin = podSchnitt ? podSchnitt.min : spannen.length ? sum(spannen.map((s) => s.min)) / spannen.length : gegnerSeite?.schnitt?.min ?? null;
    const gMax = podSchnitt ? podSchnitt.max : spannen.length ? sum(spannen.map((s) => s.max)) / spannen.length : gegnerSeite?.schnitt?.max ?? null;
    return { eigenSchnitt, vorschau, gMin, gMax, gMid: gMin != null && gMax != null ? (gMin + gMax) / 2 : null };
  }, [slotsJeSeite, seite, selections, eignung, hoverZeile, fokusSlot, gegner, podSchnitt]);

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
  const abgabeKlick = () => {
    if (abgegeben) {
      if (arenaReady && onNavigateArena) onNavigateArena();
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
  const abgabeLabel = isSavingLineup && !isReadOnly ? "Speichert …" : isReadOnly ? "Nur ansehen" : abgegeben ? (arenaReady && onNavigateArena ? "Zur Arena" : "Abgegeben") : gesperrt ? "Abgabe gesperrt" : "Abgeben";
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
  const gs = context?.gameState ?? null;
  // Rang des EIGENEN Teams je Disziplin (Kopf): vor der Wertung Kaderstärke, danach Saisonrang; Liga groß, alle klein.
  const eigenTeamId = context?.team.id ?? null;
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
  const disziplinNameVon = (id: string) => (gs?.disciplines ?? []).find((d) => d.id === id)?.name ?? id;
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
  // Karte je Spieler (Spalte „Karte“ der Kaderliste, Mockup form-moral-modern): Farbe und Wert der Karte, die er trägt; gelegte Karten markiert.
  const spielerKarten = useMemo(() => {
    const karten = new Map<string, { farbe: string; wert: number; gewaehlt: boolean; passt: boolean }>();
    for (const sd of SEITEN) {
      for (const k of kartenWirkungJeSeite[sd]?.vergleich ?? []) {
        const alt = karten.get(k.spielerName);
        if (!alt || (k.gewaehlt && !alt.gewaehlt)) karten.set(k.spielerName, { farbe: k.farbe, wert: k.wert, gewaehlt: k.gewaehlt, passt: k.passt });
      }
    }
    return karten;
  }, [kartenWirkungJeSeite]);
  /** Sortierung nach Form, Moral, Karte und Richtungswechsel; gesperrte Spieler bleiben unten. */
  const sichtbar = useMemo(() => {
    const frei = sichtbarBasis.filter((z) => !z.sperre);
    const gesperrt = sichtbarBasis.filter((z) => z.sperre);
    if (sortKey === "form" || sortKey === "moral" || sortKey === "karte") {
      const wertVon = (z: KaderZeile): number | null =>
        sortKey === "form"
          ? formMoralVon.get(z.id)?.form ?? null
          : sortKey === "moral"
            ? formMoralVon.get(z.id)?.moral ?? null
            : spielerKarten.get(z.karte.name)?.wert ?? null;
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
  }, [sichtbarBasis, sortKey, sortUmgekehrt, formMoralVon, spielerKarten]);
  const kartenFuerSpieler = (sd: Seite, playerId: string | undefined) =>
    playerId ? kartenWirkungJeSeite[sd]?.spieler.find((x) => x.playerId === playerId)?.zerlegung ?? null : null;

  /* ---------------- Arena-Wert je Platz (29.11., docs/design/verletzung-transparenz-28-11.md) ---------------- */
  // Dieselbe Rechnung wie die Adapter, die den Motor fuettern (`rechneArenaWert`): Basis -> Form -> Moral -> Formkarte -> Captain
  // -> Verletzung -> Mutator. Die Einsatzliste rechnet mit der AKTUELLEN Auswahl (auch ungespeichert); die Verletzung dieses
  // Spieltags erst, wenn sie gebucht ist (vorher haengt der Wurf an der Aufstellung und wird nicht verraten, s. Risiko-Zahl).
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
        .filter((e) => e.matchdayId === matchdayId && e.teamId === eigenTeamId && e.result === "injured")
        .map((e) => e.playerId),
    );
  }, [gs, eigenTeamId, context?.matchday?.id, context?.matchdayId]);
  // AUSRUESTUNG (Phase 2, 06.12.): der flache Eignungs-Aufschlag der getragenen Teile, aus DERSELBEN Funktion, die der Arena-Adapter in den
  // Formkanal bucht (`ausruestungWirkung`, gleicher Spieltag, gleiche Verletzungs-Halbierung). Ohne Teile 0: nichts aendert sich.
  const ausruestungMatchdayId = context?.matchday?.id ?? context?.matchdayId ?? null;
  const ausruestungVon = (playerId: string, disziplinId: string) =>
    gs && eigenTeamId && gs.ausruestung
      ? ausruestungWirkung(gs, eigenTeamId, playerId, disziplinId, ausruestungMatchdayId, { verletzt: heuteVerletztGebucht.has(playerId) })
      : null;
  // SAISON-KAPITAEN (07.12., lib/morale/kapitaens-form.ts): Spielplan + Nervenstaerke als Form, aus DERSELBEN Rechnung wie der Arena-Adapter,
  // hier mit der aktuellen (auch ungespeicherten) Auswahl und Kartenwahl. Regel "alt": null, nichts aendert sich.
  const kapitaensFormJeSeite = useMemo(() => {
    const ergebnis = {} as Record<Seite, ReturnType<typeof kapitaensFormVorschau>>;
    const md = ausruestungMatchdayId;
    const karte = kapitaensKarteAusAuswahl(
      {
        d1: [formCardControlsBySide?.d1?.primarySelectedId, formCardControlsBySide?.d1?.secondarySelectedId],
        d2: [formCardControlsBySide?.d2?.primarySelectedId, formCardControlsBySide?.d2?.secondarySelectedId],
      },
      context?.formCards ?? [],
    );
    for (const sd of SEITEN) {
      const d = (sd === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2) ?? null;
      const aufgestellt = slots
        .filter((slot) => slot.disciplineSide === sd)
        .map((slot) => selections[slot.key])
        .filter((aid): aid is string => Boolean(aid))
        .map((aid) => rosterCardByActivePlayerId.get(aid)?.id)
        .filter((id): id is string => Boolean(id));
      ergebnis[sd] = gs && eigenTeamId && md && d ? kapitaensFormVorschau({ gameState: gs, teamId: eigenTeamId, matchdayId: md, disciplineId: d.disciplineId, side: sd, aufgestellt, karte }) : null;
    }
    return ergebnis;
  }, [gs, eigenTeamId, ausruestungMatchdayId, formCardControlsBySide, context, slots, selections, rosterCardByActivePlayerId]);
  const arenaWertFuer = (aid: string | null | undefined, slotKey: string | null | undefined): ArenaWertAufschluesselung | null => {
    if (!aid || !slotKey || !gs) return null;
    const slot = slots.find((entry) => entry.key === slotKey);
    const ref = rosterRefJeAktiv.get(aid);
    const spieler = ref ? gs.players.find((p) => p.id === ref.id) : null;
    const basis = slot && spieler ? spieler.disciplineRatings?.[slot.disciplineId] : null;
    if (!slot || !spieler || typeof basis !== "number" || !Number.isFinite(basis)) return null;
    const heuteVerletzt = heuteVerletztGebucht.has(spieler.id);
    const w = kartenWirkungJeSeite[slot.disciplineSide];
    const z = kartenFuerSpieler(slot.disciplineSide, spieler.id);
    const kapitaen = kapitaenArenaZuschlagFuer({ gameState: gs, isCaptain: captains[slot.disciplineSide] === aid, eignung: basis, disciplineId: slot.disciplineId, heuteVerletzt, matchdayId: context?.matchday?.id ?? context?.matchdayId ?? null });
    const kapitaenAnzeige = kapitaenArenaAnzeigeFuer({ gameState: gs, isCaptain: captains[slot.disciplineSide] === aid, eignung: basis, disciplineId: slot.disciplineId, heuteVerletzt, matchdayId: context?.matchday?.id ?? context?.matchdayId ?? null });
    return rechneArenaWert({
      disciplineId: slot.disciplineId,
      basis,
      formMoral: formMoralSignale?.get(spieler.id) ?? null,
      heuteVerletzt,
      formkarte: w?.buchung.gebucht && z ? z.summe : 0,
      kapitaen,
      kapitaenAnzeige,
      kapitaenHalbiert: heuteVerletzt && kapitaenVerletzungHalbiert(gs),
      kapitaenGleich: kapitaenGleichFuer(gs, context?.matchday?.id ?? context?.matchdayId ?? null),
      mutatorTreffer: arenaMutatorTreffer(spieler, mutatorWurf?.[slot.disciplineSide] ?? null),
      ausruestung: ausruestungVon(spieler.id, slot.disciplineId)?.eignungDelta ?? 0,
      saisonKapitaen: kapitaensFormJeSeite[slot.disciplineSide]?.jeSpieler.get(spieler.id)?.summe ?? 0,
      // Rollenpassung (07.12.): derselbe Slot-Aufschlag, den der Motor selbst auf die Eignung legt (Football x 0,35).
      rolle: (() => {
        const rolle = slotRoleByKey.get(slot.key) ?? null;
        if (!rolle) return null;
        const skala = slot.disciplineId === "football" ? VORSTELLUNG_FOOTBALL_SLOT_SKALA : 1;
        return { label: rollenName(rolle.label), aufschlag: berechneSlotAufschlag(rolle, rosterCardByActivePlayerId.get(aid)?.attributeStats ?? null, skala), skala };
      })(),
    });
  };

  // Entzerrung (18.11.): Platzkarten, die sich auf dem Feld überdecken würden, werden auseinandergeschoben (Pixelrechnung am
  // echten Feld, nur Anzeige: die Plätze selbst bleiben, wie sie sind). Basiswerte stehen in data-bx/data-by der Karte.
  const feldBoxRef = useRef<HTMLDivElement | null>(null);
  const entzerre = useCallback(() => {
    const box = feldBoxRef.current;
    if (!box) return;
    // Zweireihige Leisten (Platzkarten ohne data-bx, Position per CSS-Prozent): zwei Reihen untereinander, ohne Figuren, die Karten
    // so weit verkleinert, dass die untere Reihe die obere nicht ueberdeckt (Ausruestung 06.12.: Safe Lift / Grip Anchor ueber Amarie / Zynara).
    // GEGNER-SCHILDCHEN (22.12.): sie duerfen weder einander noch eine eigene Karte verdecken. Geteiltes Feld: links die eigenen Karten,
    // rechts daneben die Schildchen im selben Raster; reicht die Breite nicht fuer drei Karten (1710), werden es zwei Spalten. Sonst
    // (Wettessen) sitzt das Schildchen direkt unter der eigenen Karte.
    const reihige = Array.from(box.querySelectorAll<HTMLElement>(".elm-slot:not([data-bx])"));
    if (reihige.length >= 2) {
      box.dataset.eng = "1";
      reihige.forEach((k) => k.style.setProperty("--z", "1"));
      const hoehe = box.clientHeight;
      const breite = box.clientWidth;
      const hn = Math.max(...reihige.map((k) => k.offsetHeight));
      const kw = Math.max(...reihige.map((k) => k.offsetWidth));
      if (!hoehe || !hn) return;
      const links = box.dataset.links === "1";
      const geister = reihige.map((k) => box.querySelector<HTMLElement>(`.elm-geist[data-gsk="${k.dataset.sk}"]`));
      const unten = !links && geister.some(Boolean);
      let sp = Math.ceil(reihige.length / 2);
      if (links && sp * kw + (sp - 1) * 8 > breite * 0.58) sp = 2;
      const zeilen = Math.ceil(reihige.length / sp);
      if (unten) geister.forEach((g) => { if (g) g.style.maxWidth = `${kw}px`; });
      const extra = unten ? Math.max(0, ...geister.map((g) => g?.offsetHeight ?? 0)) + 4 : 0;
      const hinw = (box.querySelector<HTMLElement>(".elm-hinw")?.offsetHeight ?? 0) + 6;
      const frei = hoehe - hinw - FELD_KOPF - 4;
      const z = Math.max(0.6, Math.min(1, (frei - (zeilen - 1) * 6 - zeilen * extra) / (zeilen * hn)));
      const ch = hn * z;
      const cw = kw * z;
      // Die Spalte der Gegner-Schildchen beginnt rechts neben der rechtesten eigenen Karte.
      const gegnerAb = 6 + sp * cw + (sp - 1) * 8 + 8;
      const spalte = (breite - 6 - gegnerAb - (sp - 1) * 6) / sp;
      reihige.forEach((k, i) => {
        const y = FELD_KOPF + ch / 2 + Math.floor(i / sp) * (ch + extra + 6);
        k.style.top = `${y}px`;
        k.style.setProperty("--z", String(z));
        const geist = geister[i];
        if (links) {
          k.style.left = `${6 + cw / 2 + (i % sp) * (cw + 8)}px`;
          if (geist) {
            geist.style.maxWidth = `${Math.floor(Math.min(spalte, cw))}px`;
            geist.style.left = `${gegnerAb + spalte / 2 + (i % sp) * (spalte + 6)}px`;
            geist.style.top = `${geistHoehe(geist, y)}px`;
          }
        } else if (geist) {
          geist.style.left = `${k.offsetLeft}px`;
          geist.style.top = `${y + ch / 2 + 4 + geist.offsetHeight / 2}px`;
        }
      });
      return;
    }
    const karten = Array.from(box.querySelectorAll<HTMLElement>(".elm-slot[data-bx]"));
    if (karten.length < 2) return;
    const W = box.clientWidth;
    const H = box.clientHeight;
    // Naturgroesse messen (ohne Verkleinerung), dann je Versuch mit Faktor z rechnen.
    karten.forEach((k) => k.style.setProperty("--z", "1"));
    const w = Math.max(...karten.map((k) => k.offsetWidth));
    const h = Math.max(...karten.map((k) => k.offsetHeight));
    if (!W || !H || !w || !h) return;
    const links = box.dataset.links === "1";
    const hatFigur = karten.some((k) => k.querySelector(".elm-slot__fig"));
    const figNatur = hatFigur ? Math.max(80, Math.min(300, Math.min(0.13 * W, 0.2 * H))) : 0; // wie --fh in einsatzliste-optik.css
    const hinwEl = box.querySelector<HTMLElement>(".elm-hinw");
    const hinwBox = hinwEl ? { l: hinwEl.offsetLeft, t: hinwEl.offsetTop, r: hinwEl.offsetLeft + hinwEl.offsetWidth, b: hinwEl.offsetTop + hinwEl.offsetHeight } : null;
    const versuch = (mitFigur: boolean, z: number, schutz = false) => {
      const cw = w * z;
      const ch = h * z;
      const figH = mitFigur ? figNatur * z : 0;
      const luecke = 6;
      const rh = ch + figH * 0.55; // die Figur steht auf der Karte und gehört zu ihrem Platz: Nachbarkarten bleiben frei davon
      const kopf = Math.max(figH * 0.82 + ch / 2, FELD_KOPF + ch / 2);
      const maxX = links ? Math.max(cw / 2 + 4, W * 0.5 - cw / 2 - 4) : W - cw / 2 - 4;
      const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, hi < lo ? lo : v));
      const pos = karten.map((k) => ({ x: Number(k.dataset.bx) * W, y: Number(k.dataset.by) * H }));
      const begrenze = () => pos.forEach((q) => {
        q.x = klemme(q.x, cw / 2 + 4, maxX);
        q.y = klemme(q.y, kopf, H - ch / 2 - 8 - (schutz && hinwBox ? H - hinwBox.t + 2 : 0));
      });
      begrenze();
      let rest = false;
      for (let runde = 0; runde < 120; runde += 1) {
        let bewegt = false;
        for (let i = 0; i < pos.length; i += 1) {
          for (let j = i + 1; j < pos.length; j += 1) {
            const dx = pos[j]!.x - pos[i]!.x;
            const dy = pos[j]!.y - pos[i]!.y;
            const ox = cw + luecke - Math.abs(dx);
            const oy = rh + luecke - Math.abs(dy);
            if (ox <= 0.5 || oy <= 0.5) continue;
            bewegt = true;
            // Zuerst entlang der kleineren Überlappung schieben; stecken die Karten dabei am Rand fest, weicht es nach oben/unten aus.
            if (oy <= ox || runde >= 12) {
              const r = (dy === 0 ? (j % 2 ? 1 : -1) : Math.sign(dy)) * (oy / 2 + 0.5);
              pos[i]!.y -= r; pos[j]!.y += r;
            } else {
              const r = (dx === 0 ? (j % 2 ? 1 : -1) : Math.sign(dx)) * (ox / 2 + 0.5);
              pos[i]!.x -= r; pos[j]!.x += r;
            }
          }
        }
        begrenze();
        rest = bewegt;
        if (!bewegt) break;
      }
      return { pos, rest, mitFigur, z, ch, cw };
    };
    // Erst mit Figuren in voller Größe; reicht der Platz nicht, ohne Figuren, dann Karten schrittweise kleiner.
    const reihe: Array<[boolean, number]> = [[true, 1], [false, 1], [false, 0.86], [false, 0.74], [false, 0.64]];
    // Beschriftung am unteren Rand (07.12., Breaking bei 2560x1440: unterste Karte der Kette lag darueber): deckt ein Ergebnis die
    // Beschriftung, laeuft die Suche noch einmal mit freigehaltenem Streifen; sonst bleibt alles wie zuvor.
    const deckt = (e: { pos: Array<{ x: number; y: number }>; ch: number; cw: number }) => !!hinwBox && e.pos.some((q) => q.x + e.cw / 2 > hinwBox.l && q.x - e.cw / 2 < hinwBox.r && q.y + e.ch / 2 > hinwBox.t && q.y - e.ch / 2 < hinwBox.b);
    const suche1 = (schutz: boolean) => {
      let e = versuch(reihe[0]![0], reihe[0]![1], schutz);
      for (const [fig, z] of reihe.slice(1)) {
        if (!e.rest) break;
        e = versuch(fig, z, schutz);
      }
      return e;
    };
    let ergebnis = suche1(false);
    if (!ergebnis.rest && deckt(ergebnis)) ergebnis = suche1(true);
    // Letzter Ausweg (06.12., Breaking bei 1920x1080: Folter-Kette aus sechs Karten in 260 px Höhe): bleiben auch die kleinsten Karten
    // überlappt, liegen sie als Raster (Lesereihenfolge der Plätze), die größte Kartenform, die ins Feld passt; die Beschriftung am
    // unteren Rand bleibt frei.
    let raster: { pos: Array<{ x: number; y: number }>; z: number } | null = null;
    if (ergebnis.rest) {
      const hinwH = (box.querySelector<HTMLElement>(".elm-hinw")?.offsetHeight ?? 0) + 6;
      const Wn = links ? W * 0.5 : W;
      const n = karten.length;
      const lueck = 6;
      suche: for (const z of [1, 0.92, 0.84, 0.76, 0.7, 0.64, 0.58]) {
        const cw = w * z;
        const ch = h * z;
        for (let zl = 1; zl <= n; zl += 1) {
          const sp = Math.ceil(n / zl);
          if (sp * cw + (sp - 1) * lueck > Wn - 8 || zl * ch + (zl - 1) * lueck > H - hinwH - FELD_KOPF - 4) continue;
          const dx = sp > 1 ? (Wn - 8 - cw) / (sp - 1) : 0;
          const dy = zl > 1 ? Math.min(ch + lueck + 14, (H - hinwH - FELD_KOPF - 4 - ch) / (zl - 1)) : 0;
          const x0 = sp > 1 ? 4 + cw / 2 : Wn / 2;
          const yRest = H - hinwH - FELD_KOPF - 4 - (zl - 1) * dy - ch;
          const y0 = FELD_KOPF + ch / 2 + Math.max(0, yRest / 2);
          raster = { z, pos: karten.map((_, i) => ({ x: x0 + (i % sp) * Math.min(dx, cw * 1.7), y: y0 + Math.floor(i / sp) * dy })) };
          break suche;
        }
      }
    }
    if (raster) {
      ergebnis = { pos: raster.pos, rest: false, mitFigur: false, z: raster.z, ch: 0, cw: 0 };
    }
    box.dataset.eng = ergebnis.mitFigur ? "0" : "1";
    box.dataset.z = String(ergebnis.z);
    karten.forEach((k, i) => {
      // Pixelposition direkt setzen (schlägt die CSS-Begrenzung der Basisregel, die von der ungekleinerten Karte ausgeht).
      k.style.left = `${ergebnis.pos[i]!.x}px`;
      k.style.top = `${ergebnis.pos[i]!.y}px`;
      k.style.setProperty("--z", String(ergebnis.z));
      if (links) {
        // Gegner-Platz gegenüber auf der rechten Hälfte, auf Höhe des eigenen Platzes (Duell Platz gegen Platz).
        const geist = box.querySelector<HTMLElement>(`.elm-geist[data-gsk="${k.dataset.sk}"]`);
        if (geist) {
          geist.style.left = `${Math.min(W - 70, ergebnis.pos[i]!.x + W * 0.5)}px`;
          geist.style.top = `${geistHoehe(geist, ergebnis.pos[i]!.y)}px`;
          // Gegner-Kachel höchstens so breit wie die Karte gegenüber, Nachbarn überdecken sich nicht.
          geist.style.maxWidth = `${Math.max(72, Math.round(w * ergebnis.z))}px`;
        }
      } else if (box.dataset.feld === "tafel") {
        // Wettessen: Gegner direkt unter der eigenen Karte, sonst verschwindet das Schildchen dahinter (22.12.).
        const geist = box.querySelector<HTMLElement>(`.elm-geist[data-gsk="${k.dataset.sk}"]`);
        if (geist) {
          geist.style.maxWidth = `${Math.round(w * ergebnis.z)}px`;
          geist.style.left = `${ergebnis.pos[i]!.x}px`;
          geist.style.top = `${ergebnis.pos[i]!.y + (h * ergebnis.z) / 2 + 4 + geist.offsetHeight / 2}px`;
        }
      }
    });
  }, []);
  useEffect(() => {
    entzerre();
  });
  // Waffen-Blatt (Breaking): Escape oder Klick daneben schliesst es.
  useEffect(() => {
    if (!waffenOffen) return undefined;
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") setWaffenOffen(null); };
    const klick = (e: PointerEvent) => { if (!(e.target as HTMLElement | null)?.closest?.(".elm-waffen")) setWaffenOffen(null); };
    document.addEventListener("keydown", taste);
    document.addEventListener("pointerdown", klick);
    return () => { document.removeEventListener("keydown", taste); document.removeEventListener("pointerdown", klick); };
  }, [waffenOffen]);
  useEffect(() => {
    const box = feldBoxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return undefined;
    const beobachter = new ResizeObserver(() => entzerre());
    beobachter.observe(box);
    return () => beobachter.disconnect();
  }, [entzerre, context]);

  if (!context) {
    return (
      <div className="bc elm" data-testid="lineup-modern">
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
  const eigenPos = (slot: (typeof slots)[number]) => {
    const platz = form.plaetze.find((p) => p.slotIndex === slot.slotIndex);
    let x = platz?.x ?? 0.5;
    let y = platz?.y ?? 0.5;
    // Viele Plätze auf einer Leiste (Bühne, Tafel, Staffel): zwei Reihen, damit die Karten nicht überlappen.
    const reihig = (form.definition.anordnung === "nach-index" || form.definition.anordnung === "verschraenkt") && slotsJeSeite[seite].length > 3;
    const spaltenZahl = reihig ? Math.ceil(slotsJeSeite[seite].length / 2) : 0;
    if (reihig) {
      const i = slotsJeSeite[seite].findIndex((entry) => entry.key === slot.key);
      x = ((i % spaltenZahl) + 0.5) / spaltenZahl;
      y = i < spaltenZahl ? 0.27 : 0.73;
    }
    // Eigene Karten links, die erwartete Gegner-Aufstellung rechts (Chris 18.11.): nur wo der Gegner auf dem Feld steht.
    // Zweireihige Leisten (mehr als drei Plaetze je Seite) bekommen 54 % statt 44 % des Feldes: drei Karten brauchen mindestens 3 x 150 px
    // (Mindestbreite der Karte); bei schmalem Feld (Ausruestung verbreitert die Kader-Spalte, 06.12.) ueberdeckten sie sich sonst.
    if (geteiltFeld) x = 0.03 + x * (reihig ? ANTEIL_EIGEN_REIHIG : 0.44);
    return { platz, x, y, reihig, spaltenZahl };
  };
  /** Gegner-Platz: bei geteiltem Feld rechts, auf derselben Höhe wie der eigene Platz (Duell Platz gegen Platz). */
  const geisterPos = (slot: (typeof slots)[number], g: { x: number; y: number }) => {
    if (!geteiltFeld) return g;
    const e = eigenPos(slot);
    if (e.reihig) return { x: 0.57 + ((e.x - 0.03) / ANTEIL_EIGEN_REIHIG) * 0.43, y: e.y };
    return { x: e.x + 0.5, y: e.y };
  };
  const platzKarte = (slot: (typeof slots)[number]) => {
    const { x, y, reihig, spaltenZahl } = eigenPos(slot);
    const x2 = form.definition.gegner === "spiegel-x" ? Math.min(0.88, Math.max(0.12, x * 2)) : x;
    const id = selections[slot.key] ?? "";
    const karte = id ? rosterCardByActivePlayerId.get(id) ?? null : null;
    const vorschau = slotPreviewByKey.get(slot.key) ?? null;
    const farbe = slotFarbe(slot.slotIndex);
    const meta = id ? getSelectedOptionMeta(id) : null;
    const last = meta?.fatigueCount ?? karte?.fatigueCount ?? null;
    const issues = slotIssuesByKey.get(slot.key) ?? [];
    const hatFehler = issues.some((i) => i.tone === "blocked" && i.label !== "Hier weiter" && i.label !== "Offen") || (id !== "" && verletzte.has(id));
    const kosten = id ? gold.kostenVon(id, slot.key) : null;
    const istGold = id !== "" && kosten != null && kosten <= GOLD_TOLERANZ;
    const verschenkt = id !== "" && kosten != null && kosten > GOLD_TOLERANZ;
    const bester = !id ? slotCandidateSummaryByKey.get(slot.key)?.topCandidates[0] ?? null : null;
    const ist = fokusSlot?.key === slot.key;
    const paar = staffelPaar.get(slot.key);
    const eigeneLast = id ? belastungFuer(id, slot.key) : null;
    // Arena-Wert (29.11.): dieselbe Rechnung wie die Adapter; der Captain-Zuschlag ist darin der Schritt "kapitaen" (gezeigt = gebucht).
    const arenaWert = id ? arenaWertFuer(id, slot.key) : null;
    // Rollenpassung: wo die Arena-Rechnung sie kennt, ihr Aufschlag (derselbe wie in der Aufschlüsselung), sonst die Prognose des Platzes.
    const rollenAufschlag = arenaWert?.rolle?.aufschlag ?? vorschau?.projected.roleModifier ?? null;
    const glyphe = rollenAufschlag != null && id ? passungsGlyphe(rollenAufschlag) : null;
    const captainArena = arenaWert ? arenaWert.schritte.find((schritt) => schritt.art === "kapitaen")?.delta || null : null;
    const heuteVerletzt = Boolean(arenaWert?.verletzt);
    // Unter v2 hängt das Risiko am Platz (gezeigt = gebucht), sonst die platzunabhängige Projektion.
    const risiko =
      belastungsRegel === "v2" && eigeneLast
        ? { riskPercent: eigeneLast.risikoProzent }
        : meta?.injuryRiskProjection?.[getDisciplineIntensity(slot.disciplineSide)] ?? null;
    const vsKarte = vorschauId ? rosterCardByActivePlayerId.get(vorschauId) ?? null : null;
    const vsLast = vorschauId ? belastungFuer(vorschauId, slot.key) : null;
    const vsWert = vorschauId ? platzWert(vorschauId, slot.key) : null;
    const vsSpielbar = vorschauId ? kannSpielen(vorschauId, slot.key) : false;
    const klassen = ["elm-slot", id ? "" : "is-offen", ist ? "is-gew" : "", zieht && kannBedienen ? "is-ziel" : "", hatFehler ? "is-fehl" : "", id !== "" && verletzte.has(id) ? "is-verl" : "", vorschauId ? "has-vs" : ""].filter(Boolean).join(" ");
    return (
      <div
        key={slot.key}
        id={`lineup-slot-${slot.key}`}
        role="button"
        tabIndex={0}
        className={klassen}
        style={{ "--x": x, "--y": y, "--x2": x2, "--pc": farbe, ...(reihig ? { "--w": `calc(${(geteiltFeld ? ANTEIL_EIGEN_REIHIG * 100 : 100) / spaltenZahl}% - 14px)` } : {}) } as React.CSSProperties}
        data-testid={`elm-slot-${slot.key}`}
        data-sk={slot.key}
        data-bx={reihig ? undefined : x}
        data-by={reihig ? undefined : y}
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
        onClick={() => {
          onActiveSlotChange(slot.key);
          setKontextTab("rolle");
          if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) setBlatt("kader");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onActiveSlotChange(slot.key);
          }
        }}
      >
        {id !== "" && verletzte.has(id) ? <AusfallZeichen gesperrt={Boolean(karte?.gesperrt)} klasse="elm-aus--slot" testid={`elm-ausfall-${slot.key}`} /> : null}
        {istGold ? <i className="elm-slot__raute" data-bc-tip="Bestbesetzung: So stellt die beste Verteilung des ganzen Kaders diesen Platz." /> : null}
        {verschenkt ? <i className="elm-slot__raute is-leer" data-bc-tip={`Besser möglich: Mit einer anderen Verteilung wäre der ganze Kader zusammen um ${f1(kosten)} stärker.`} /> : null}
        {karte && !porträtUrlFuer(karte.id, karte.portraitUrl) ? <FeldFigur spielerId={karte.id} blick="east" klasse="elm-slot__fig" /> : null}
        {id && captains[slot.disciplineSide] === id ? (
          <span className={`elm-slot__cap${captainArena != null ? " has-zahl" : ""}`} data-bc-tip={captainArena != null ? `Kapitän: +${f1(captainArena)} Stärke in der Arena${heuteVerletzt ? " (verletzt: aus der halben Stärke)" : ""}` : "Kapitän"}>
            C{captainArena != null ? ` +${f1(captainArena)}` : ""}
          </span>
        ) : null}
        {paar ? <span className="elm-slot__lf" data-bc-tip={`Übernimmt den Stab von ${paar.geber}`}>{paar.spiele}× eingespielt</span> : null}
        {karte ? <ZusageMarke liste={versprochen.get(karte.id)} klasse="elm-zusage--slot" zahl testid={`elm-zusage-slot-${slot.key}`} /> : null}
        {heuteVerletzt ? (
          <span className="elm-slot__verl" data-testid={`elm-verletzt-${slot.key}`} data-bc-tip="Hat sich an diesem Spieltag verletzt: tritt mit 50 % von Stärke und Attributen an (Arena und Wertung gleich). Danach gesperrt.">
            verletzt · ×50 %
          </span>
        ) : null}
        <span className="elm-slot__ro">
          <i className="elm-slot__pf" aria-hidden="true" />
          <span>{rollenZeile(slot.key)}</span>
        </span>
        {karte ? (
          <>
            <SpielerKreis klasse="elm-slot__por" spielerId={karte.id} url={karte.portraitUrl} name={karte.name} />
            <PassendText mindest={0.6} className="elm-slot__nm" data-bc-tip={karte.name}>
              <NamenLink als="span" onOpen={() => onOpenPlayer(karte.id, karte.activePlayerId)} titel={`${karte.name} · Spielerprofil öffnen`} testId="elm-slot-name">
                {karte.name}
              </NamenLink>
            </PassendText>
            <span className="elm-slot__ze bc-t">
              <strong>{f1(vorschau?.projected.totalProjected)}</strong>
              {glyphe ? <span className={`pg ${GLYPHEN_TON[glyphe]}`} data-bc-tip={`Rollenpassung ${rollenAufschlag != null ? `${rollenAufschlag > 0 ? "+" : ""}${f1(rollenAufschlag)}` : ""} Punkte (Aufschlag der Rolle, steht in der Aufschlüsselung Form & Moral)`}>{glyphe}</span> : null}
              {last != null ? <BcLast wert={last} titel={`Erschöpfung ${Math.round(last)} von 100`} /> : null}
              {eigeneLast ? <LastZahl b={eigeneLast} /> : null}
              {fmVon(id) ? (
                <button type="button" className="fm-wz" data-testid={`fm-marke-${slot.key}`} onClick={(event) => { event.stopPropagation(); setWarumId(id); setKontextTab("formmoral"); setBlatt("kontext"); }} data-bc-tip="Warum? Form und Moral dieses Spielers">
                  <FormMoralMarke a={fmVon(id)!} />
                </button>
              ) : null}
              {(() => {
                const z = kartenFuerSpieler(seite, karte?.id);
                const w = kartenWirkungJeSeite[seite];
                return z && w?.buchung.gebucht ? <KartenMarke alle={z.alle} traeger={z.traeger} form={z.form} gegen={z.gegen ?? 0} farbe={w.karten[0]?.farbe ?? null} grund={w.spieler.find((s) => s.playerId === karte?.id)?.farbGrund} /> : null;
              })()}
              {risiko ? <span className={risiko.riskPercent >= 8 ? "bc-minus" : "bc-null"} data-bc-tip="Verletzungsrisiko dieses Einsatzes" style={{ fontSize: 12, fontWeight: 700 }}>{f1(risiko.riskPercent)}%</span> : null}
              {arenaWert ? (
                <button
                  type="button"
                  className={`elm-aw${heuteVerletzt ? " is-verl" : ""}`}
                  data-testid={`elm-arenawert-${slot.key}`}
                  data-bc-tip={`Echte Stärke (was die Arena einsetzt): ${arenaWertKurztext(arenaWert)}. Klick: Aufschlüsselung.`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setWarumId(id);
                    setKontextTab("formmoral");
                    setBlatt("kontext");
                  }}
                >
                  A {f1(arenaWert.rolle?.eignungImSlot ?? arenaWert.arenaWert)}
                </button>
              ) : null}
            </span>
            {kannBedienen ? (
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
          </>
        ) : (
          <>
            <span className="elm-slot__por" style={{ borderStyle: "dashed" }}><BcIcon name="plus" /></span>
            <span className="elm-slot__nm" style={{ color: "var(--bc-leise)" }}>Offen</span>
            {bester ? (
              <button
                type="button"
                className="elm-slot__tipp"
                disabled={!kannBedienen}
                data-bc-tip={`Beste Besetzung: ${bester.name} ${f1(bester.projectedScore)}. ${bester.fitDetail}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onAssignPlayer(slot.key, bester.activePlayerId);
                }}
              >
                <span className="elm-slot__tz bc-t">{f1(bester.projectedScore)}</span> <b>{bester.name}</b>
              </button>
            ) : (
              <span className="elm-slot__tipp">Kein Spieler mit Wert</span>
            )}
          </>
        )}
        {vorschauId && vsKarte && vorschauId !== id ? (
          <span
            className={`elm-vs${vsSpielbar ? "" : " is-aus"}`}
            data-testid={`elm-vs-${slot.key}`}
            data-bc-tip={`${vsKarte.name} auf ${slotName(slot.key)}${vsSpielbar ? `: Stärke ${f1(vsWert)}, Ausdauerkosten ${vsLast ? ZAHL.format(vsLast.last) : "–"}${vsLast?.zusatzText ? ` (${vsLast.zusatzText})` : ""}` : ": nicht einsetzbar"}`}
          >
            {vsSpielbar ? (
              <>
                <span className="elm-vs__w bc-t"><small>Stärke</small>{f1(vsWert)}</span>
                <span className="elm-vs__l bc-t"><small>Ausdauer</small><LastZahl b={vsLast} /></span>
                {vsLast?.teile && vsLast.teile.zusatz !== 0 ? (
                  <span className={`elm-vs__t is-${vsLast.ton} bc-t`}>{vz(vsLast.teile.zusatz)}</span>
                ) : null}
              </>
            ) : (
              <span className="elm-vs__t">nicht einsetzbar</span>
            )}
          </span>
        ) : null}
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
          <Por klasse="elm-kz__por" url={z.karte.portraitUrl} name={z.karte.name} />
          <ZusageMarke liste={versprochen.get(z.karte.id)} klasse="elm-zusage--kader" testid={`elm-zusage-kader-${z.id}`} />
          {z.ausfall ? <AusfallZeichen gesperrt={Boolean(z.karte.gesperrt)} klasse="elm-aus--kader" testid={`elm-kader-ausfall-${z.id}`} /> : null}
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
            {z.sperre ? <BcMarke ton="rot">{z.sperre}</BcMarke> : null}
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
      kopf: <span className="elm-kopf2" data-bc-tip="Stärke auf dem gewählten Platz. Formkarten, Kapitän und Ausrüstung sind in dieser Zahl noch nicht eingerechnet. Die kleine Zahl vergleicht grob mit dem Spieler, der dort gerade steht.">Echte Stärke</span>,
      breite: "46px",
      rechts: true,
      onKopf: () => klickSort("platz"),
      aktiv: sortKey === "platz",
      render: (z) => (
        <span className="elm-kz__sw bc-t">
          <strong>{f1(z.wert)}</strong>
          {z.delta != null ? <small className={z.delta > 0 ? "bc-delta bc-plus" : z.delta < 0 ? "bc-delta bc-minus" : "bc-delta bc-null"}>{vz(z.delta)}</small> : null}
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
      key: "karte",
      kopf: "Karte",
      onKopf: () => klickSort("karte"),
      aktiv: sortKey === "karte",
      breite: "34px",
      rechts: true,
      render: (z) => {
        const kk = spielerKarten.get(z.karte.name);
        // Gezeigt = gebucht: die Summe der Karten, die dieser Spieler im Einsatz tatsaechlich bekommt, steht im Tooltip.
        const slotSeite = z.platz ? slots.find((s) => s.key === z.platz)?.disciplineSide : null;
        const w = slotSeite ? kartenWirkungJeSeite[slotSeite] : null;
        const pid = rosterCardByActivePlayerId.get(z.id)?.id;
        const zer = slotSeite && pid ? kartenFuerSpieler(slotSeite, pid) : null;
        const grund = w?.spieler.find((s) => s.playerId === pid)?.farbGrund;
        const gebucht = zer && w?.buchung.gebucht ? ` Im Einsatz bekommt er ${vz(zer.summe)} durch Karten${grund ? ` (${grund})` : ""}.` : "";
        if (!kk) return <span className="fm-leise" data-bc-tip={`Trägt keine Karte.${gebucht}`}>–</span>;
        return (
          <span
            className={`elm-kz__kk bc-t${kk.gewaehlt ? " is-gew" : ""}${kk.wert < 0 ? " is-neg" : kk.wert > 0 ? " is-plus" : ""}`}
            style={{ "--kf": FORM_HEX[kk.farbe] ?? "#9aa7ba" } as React.CSSProperties}
            data-bc-tip={`Karte ${FARBE_NAME[kk.farbe] ?? kk.farbe} ${vz(kk.wert)}${kk.passt ? "" : " (fremde Farbe, halber Wert)"}${kk.gewaehlt ? ", gelegt" : ""}.${gebucht}`}
          >
            {vz(kk.wert)}
          </span>
        );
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
  const fokusKarte: Karte | null = fokusBesetzer ? rosterCardByActivePlayerId.get(fokusBesetzer) ?? null : hoverZeile ? rosterCardByActivePlayerId.get(hoverZeile.id) ?? null : null;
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
  const topKandidaten = fokusSlot ? slotCandidateSummaryByKey.get(fokusSlot.key)?.topCandidates.slice(0, 5) ?? [] : [];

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
              <Por klasse="por" url={fokusKarte.portraitUrl} name={fokusKarte.name} />
              <div>
                <b>
                  <NamenLink onOpen={() => onOpenPlayer(fokusKarte.id, fokusKarte.activePlayerId)} titel={`${fokusKarte.name} · Spielerprofil öffnen`} testId="elm-besetzt-name">
                    {fokusKarte.name}
                  </NamenLink>
                </b>
                <span><KlasseIkon klasse={fokusKarte.className} />{fokusKarte.className ?? ""}</span>
              </div>
            </div>
            {fokusVorschau ? (
              <div className="elm-rech bc-t" data-bc-tip="Rechenweg des Platzwerts">
                <div><small>Stärke</small><strong>{f1(fokusVorschau.baseScore)}</strong></div>
                <div><small>Rolle</small><strong>{vz(fokusVorschau.roleModifier ?? 0)}</strong></div>
                <div><small>Einsatz</small><strong>{vz((fokusVorschau.intensityModifier ?? 0) + (fokusVorschau.rivalryPressureModifier ?? 0))}</strong></div>
                <div><small>Ausdauer</small><strong>{vz(fokusVorschau.fatigueModifier ?? 0)}</strong></div>
                <div className="su"><small>Platz</small><strong>{f1(fokusVorschau.totalProjected)}</strong></div>
              </div>
            ) : null}
          </>
        ) : (
          <p style={{ color: "var(--bc-leise)", fontSize: 14.5 }}>Noch niemand gesetzt. Rechts siehst du, wer hier am besten passt.</p>
        )}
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
                <span>Verletzungsrisiko bei {f0(b.fatigueNachher)}</span><b className={b.risikoProzent > 3 ? "bc-minus" : b.risikoProzent > 0 ? "" : "bc-plus"}>{f1(b.risikoProzent)} %</b>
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

      <div className="elm-ab">
        <span className="bc-gk">Beste Kandidaten</span>
        {topKandidaten.length === 0 ? <p style={{ color: "var(--bc-leise)", fontSize: 14 }}>Keine Kandidaten.</p> : null}
        {topKandidaten.map((k, index) => (
          <button key={k.activePlayerId} type="button" className="elm-kand" disabled={!kannBedienen} onClick={() => setzeAuf(fokusSlot.key, k.activePlayerId)} data-bc-tip={k.fitDetail}>
            <span className="bc-t bc-null">{index + 1}</span>
            <Por klasse="por" url={rosterCardByActivePlayerId.get(k.activePlayerId)?.portraitUrl} name={k.name} />
            <b>
              <NamenLink als="span" onOpen={() => onOpenPlayer(rosterCardByActivePlayerId.get(k.activePlayerId)?.id ?? k.activePlayerId, k.activePlayerId)} titel={`${k.name} · Spielerprofil öffnen`} testId="elm-kandidat-name">
                {k.name}
              </NamenLink>
            </b>
            <strong className="bc-t">{f1(k.projectedScore)}</strong>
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
    </>
  ) : (
    <p className="elm-leer">Wähle einen Platz auf dem Feld.</p>
  );

  /* ---- Kontext: Gegner ---- */
  const duellSlots = slotsJeSeite[seite];
  const gegnerSeite = gegner.status === "geschaetzt" ? gegner.seiten[seite] ?? null : null;
  const gruppeEintrag = spieltagsGegner?.find((eintrag) => eintrag.disciplineSide === seite) ?? null;
  const rivalen = (dSeite?.disciplineId ? context.teamPowerWindows?.[dSeite.disciplineId]?.top8Rivals : null) ?? [];
  const formMoralTab = (() => {
    const waehle = warumId ?? fokusBesetzer ?? null;
    const a = fmVon(waehle);
    const zeilen = slotsJeSeite[seite].flatMap((slot) => {
      const aid = selections[slot.key];
      const k = aid ? rosterCardByActivePlayerId.get(aid) : null;
      const an = fmVon(aid);
      return aid && k && an ? [{ id: aid, name: k.name, platz: slotName(slot.key), a: an }] : [];
    });
    return (
      <div className="fm-tab">
        {waehle && a ? (
          <>
            <h3 style={{ margin: "0 0 6px" }}>{spielerName(waehle)}</h3>
            {(() => {
              const platz = platzVonSpieler.get(waehle);
              const aw = platz ? arenaWertFuer(waehle, platz) : null;
              return aw ? <ArenaWertBlock a={aw} disziplinName={disziplinNameVon(aw.disciplineId)} platzWert={platz ? slotPreviewByKey.get(platz)?.projected.totalProjected ?? null : null} /> : null;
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
      gegner={gegner}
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
  const tacticVorschau = disciplineTacticPreviewBySide?.[seite] ?? null;

  const kulisse = kulisseBySide?.[seite] ?? null;
  // Spielfläche (PixelLab, 18.11.): je Disziplin ein ruhiges Bild unter den Linien; fehlt die Datei, bleibt der Vollton.
  const flaecheId = dSeite?.disciplineId ?? null;
  const flaecheUrl = flaecheId && !flaechenFehler.includes(flaecheId) ? `/sprites/einsatzliste-flaechen/${flaecheId}.jpg` : null;
  const ges = (matchdayPreviewCards.d1Projected ?? 0) + (matchdayPreviewCards.d2Projected ?? 0);
  const gesamtOffen = matchdayPreviewCards.d1Projected == null && matchdayPreviewCards.d2Projected == null;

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

  return (
    <div className={`bc elm${ruettel ? " bc-ruettel" : ""}`} data-testid="lineup-modern">
      <BcHero
        kulisseUrl={einsatzlisteKulisseBild(disziplin(seite)?.disciplineId, kulisse?.varianteId)}
        wappen={getStaticTeamLogoUrl(context.team.id) ?? context.team.logoPath ?? null}
        wappenAlt={context.team.name}
        dachzeile={<span data-testid="elm-dach" data-bc-tip={pauseHinweis ?? undefined}>Taktik · Spieltag {context.matchday.index}{pauseHinweis ? <i className="elm-dach__p"> · Pause</i> : null}</span>}
        titel={context.team.name}
        untertitel={<><b>{saisonAnzeige(context.season.name)}</b> · {lineupFlowSummary.selectedCount} von {slots.length} Plätzen besetzt</>}
        mitte={SEITEN.map((s) => {
          const d = disziplin(s);
          if (!d) return null;
          const liste = slotsJeSeite[s];
          const projiziert = s === "d1" ? matchdayPreviewCards.d1Projected : matchdayPreviewCards.d2Projected;
          const ikon = getDisciplineIconSrc(d.disciplineId, d.displayName);
          return (
            <BcReiter
              key={s}
              aktiv={seite === s}
              onClick={() => waehleSeite(s)}
              eyebrow={
                <RangEyebrow
                  seite={s}
                  rang={s === "d1" ? diszRangD1 : diszRangD2}
                  fallback={(s === "d1" ? d1Rank : d2Rank) ?? null}
                  gegner={gegnerRaengeJeSeite[s]}
                  modus={props.wertungsModusBySide?.[s] ?? null}
                  // FORMAT JE SPIEL (29.11.): die Marke als Kurzform in der Kopfzeile des Reiters (der Titel ist zu eng fuer
                  // „Basketball · Dreier-Shootout“); die volle Marke steht im Tooltip und in `data-marke`.
                  format={
                    formatJeSeite[s] ? (
                      <small data-testid={`elm-format-${s}`} data-marke={formatJeSeite[s]!.marke} className={formatJeSeite[s]!.variante ? "elm-fv is-v" : "elm-fv"}>
                        {formatJeSeite[s]!.kurzName}
                      </small>
                    ) : null
                  }
                />
              }
              // Lange Disziplinnamen („Gewichtheben“) passen neben die Punktzahl nur kleiner: sonst schneidet der Reiter ab.
              titel={d.displayName.length > 10 ? <span className="elm-ti-lang">{d.displayName}</span> : d.displayName}
              symbol={ikon ? <img src={ikon} alt="" /> : d.displayName.slice(0, 2)}
              strich={liste.map((slot) => {
                const id = selections[slot.key];
                if (!id) return "leer" as const;
                return verletzte.has(id) || (slotIssuesByKey.get(slot.key) ?? []).some((i) => i.tone === "blocked" && i.label !== "Hier weiter") ? ("fe" as const) : ("an" as const);
              })}
              wert={projiziert != null ? f0(projiziert) : "–"}
              wertNote={(() => {
                const w = kartenWirkungJeSeite[s];
                if (!w) return "erwartet";
                if (w.karten.length === 0) return "erwartet · ohne Karte";
                return w.buchung.gebucht ? `erwartet · Karten ${vz(w.teamSumme)}` : "erwartet · Karte zählt hier nicht";
              })()}
              farbe={diszFarbeVon((s === "d1" ? context?.matchdayContract?.discipline1 : context?.matchdayContract?.discipline2)?.category)}
              titelAttr={`${formatJeSeite[s]?.tipp ? `${formatJeSeite[s]!.tipp} · ` : `${d.displayName}: `}${liste.filter((slot) => selections[slot.key]).length} von ${liste.length} Plätzen besetzt`}
            />
          );
        })}
        rechts={
          <>
            <TeamFormKopf anzeigen={slots.flatMap((slot) => (selections[slot.key] ? [fmVon(selections[slot.key])] : [])).filter((a): a is FormMoralAnzeige => a != null)} />
            <button type="button" className="bc-btn" onClick={() => setSteuerungOffen(true)} data-bc-tip="Team, Spieltag, KI-Vorschläge und Sammelabgabe">
              <BcIcon name="team" /> Team &amp; Spieltag
            </button>
            {onOpenNachDemSpieltag ? <button type="button" className="bc-btn bc-btn--klein" onClick={onOpenNachDemSpieltag} data-bc-tip="Form und Moral nach dem letzten Spieltag">Nach dem Spieltag</button> : null}
            <button type="button" className="bc-btn bc-btn--klein" onClick={() => setzeEinsatzlisteLook("klassisch")} data-bc-tip="Zur bisherigen Taktik wechseln" aria-label="Klassische Ansicht">
              Klassisch
            </button>
          </>
        }
      />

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
          <div
            className="elm-fuer"
            style={{ "--pc": fokusFarbe } as React.CSSProperties}
          >
            {fokusSlot ? (
              <>
                <span>Sortiert für</span>
                <BcMarke farbe={fokusFarbe}>
                  <DisziplinIkon disciplineId={fokusSlot.disciplineId} label={disziplin(fokusSlot.disciplineSide)?.displayName} size="13px" rand="4px" />
                  {rollenZeile(fokusSlot.key)}
                </BcMarke>
              </>
            ) : (
              <span>Wähle einen Platz, dann sortiert sich der Kader danach.</span>
            )}
          </div>
          <div className="elm-chips">
            {(
              [
                ["alle", "Alle"],
                ["frei", "Frei"],
                ["gesetzt", "Im Einsatz"],
                ["gesperrt", "Nicht einsetzbar"],
              ] as const
            ).map(([id, label]) => (
              <BcChip key={id} gedrueckt={kaderFilter === id} onClick={() => setKaderFilter(id)}>
                {label} <b>{kaderZeilen.filter((z) => (id === "alle" ? true : id === "frei" ? !z.platz && !z.sperre : id === "gesetzt" ? z.platz : z.sperre)).length}</b>
              </BcChip>
            ))}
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
              zeilenKlasse={(z) => [z.sperre ? "is-aus" : "", z.gold ? "is-gold" : "", zieht?.id === z.id ? "is-zieht" : ""].filter(Boolean).join(" ")}
              zeilenProps={(z) => ({
                disabled: !kannBedienen || Boolean(z.sperre) || !fokusSlot,
                draggable: kannBedienen && !z.sperre,
                onMouseEnter: () => setHoverId(z.id),
                onFocus: () => setHoverId(z.id),
                onDragStart: (event: React.DragEvent) => {
                  event.dataTransfer.setData("text/plain", z.id);
                  event.dataTransfer.effectAllowed = "move";
                  setZieht({ id: z.id, von: null });
                },
                onDragEnd: () => setZieht(null),
                title: z.sperre ? `Nicht einsetzbar: ${z.sperre}` : fokusSlot ? `In ${slotName(fokusSlot.key)} einsetzen (Klick) oder auf einen Platz ziehen` : undefined,
              })}
              onZeile={(z) => {
                if (fokusSlot) setzeAuf(fokusSlot.key, z.id);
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
          {/* WERTUNGSART (16.12., Chris: vor dem Einsetzen muss klar sein, ob Team-Summe oder 1 gegen 1 gewertet wird und was ein
              schwacher Spieler kostet). Chris-Regel 16.12.: Erklärtexte stehen NIE als feste Zeile im UI, sondern als Hover. Sichtbar
              bleibt nur die Marke mit dem Namen der Wertungsart; die Sätze (dieselben wie im Arena-HUD, `wertungsModusAnzeige`)
              erscheinen beim Darüberfahren. */}
          {props.wertungsModusBySide?.[seite] ? <WertungsartMarke modus={props.wertungsModusBySide[seite]!} /> : null}
          {vorschauId && rosterCardByActivePlayerId.get(vorschauId) ? (
            <div className="elm-vsl" data-testid="elm-vorschau-leiste">
              <span className="elm-vsl__k">
                <Por klasse="elm-vsl__por" url={rosterCardByActivePlayerId.get(vorschauId)?.portraitUrl} name={spielerName(vorschauId)} />
                <span>
                  <b>{spielerName(vorschauId)}</b>
                  <small>Stärke · Ausdauer auf jedem Platz</small>
                </span>
              </span>
              {SEITEN.map((s) => {
                const d = disziplin(s);
                if (!d) return null;
                return (
                  <span key={s} className="elm-vsl__d">
                    <em>{d.displayName}</em>
                    <span className="elm-vsl__ps">
                      {slotsJeSeite[s].map((slot) => {
                        const ok = kannSpielen(vorschauId, slot.key);
                        const b = belastungFuer(vorschauId, slot.key);
                        return (
                          <span
                            key={slot.key}
                            className={`elm-vsl__p${ok ? "" : " is-aus"}${selections[slot.key] === vorschauId ? " is-hier" : ""}`}
                            data-bc-tip={`${slotName(slot.key)}: ${ok ? `Stärke ${f1(platzWert(vorschauId, slot.key))}, Ausdauerkosten ${b ? ZAHL.format(b.last) : "–"}${b?.zusatzText ? ` (${b.zusatzText})` : ""}` : "nicht einsetzbar"}`}
                          >
                            <BcMarke farbe={slotFarbe(slot.slotIndex)}>{rollenZeile(slot.key)}</BcMarke>
                            <b className="bc-t">{ok ? f1(platzWert(vorschauId, slot.key)) : "–"}</b>
                            {ok ? <LastZahl b={b} /> : null}
                          </span>
                        );
                      })}
                    </span>
                  </span>
                );
              })}
            </div>
          ) : null}
          <div className="elm-fk">
            <div className="elm-waage" data-testid="elm-waage">
              <div className="elm-waage__z bc-t">
                <small>Wir · Ø Stärke</small>
                {f0(waage.vorschau ?? waage.eigenSchnitt)}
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
                    <div className="elm-waage__bar" role="img" aria-label={`Wir ${f0(wir)} gegen Gegner ${f0(g)}`} data-bc-tip="Schraffierte Fläche = Schwankungsbreite der Schätzung">
                      <i style={{ width: `${anteil}%` }} />
                      <u style={{ left: `${lo}%`, width: `${Math.max(0, hi - lo)}%` }} />
                    </div>
                  );
                })()}
                <div className="elm-waage__txt">
                  <span>
                    {gegner.status === "geschaetzt" ? <>gegen <b>{podGegnerNamen.length > 1 ? podGegnerNamen.join(" · ") : gegner.gegnerName}</b></> : <span data-bc-tip={gegner.grund}>Gegner noch unbekannt</span>}
                  </span>
                  <span>
                    {waage.vorschau != null && hoverZeile ? <span className="elm-vor">Vorschau: {hoverZeile.karte.name} auf {rollenZeile(fokusSlot?.key ?? "")}</span> : null}
                  </span>
                </div>
              </div>
              <div className="elm-waage__z is-g bc-t">
                <small>Gegner</small>
                {waage.gMin != null && waage.gMax != null ? `${f0(waage.gMin)}–${f0(waage.gMax)}` : "–"}
              </div>
            </div>
            <div className="elm-wz" style={{ display: "flex", gap: 6 }}>
              <button type="button" className="bc-btn bc-btn--klein" disabled={!kannBedienen || !onApplyAssignments} onClick={() => verteile("auffuellen")} data-bc-tip={`Offene Plätze in ${dSeite?.displayName ?? "der gewählten Disziplin"} mit den besten freien Spielern füllen (A)`}>
                <BcIcon name="zauber" /> Lücken füllen
              </button>
              <button type="button" className="bc-btn bc-btn--klein" disabled={!kannBedienen || !onApplyAssignments} onClick={() => verteile("optimieren")} data-bc-tip="Beste Verteilung über beide Disziplinen, jeder Spieler nur einmal (O)">
                <BcIcon name="krone" /> Beste Aufstellung
              </button>
              <button type="button" className="bc-btn bc-btn--klein" disabled={!undoInfo} onClick={onUndo} data-bc-tip={undoInfo ? `Zurück: ${undoInfo.label} (Z)` : "Nichts zurückzunehmen"} aria-label="Rückgängig">
                <BcIcon name="zurueck" />
              </button>
            </div>
          </div>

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
                  titel: tacticVorschau ? `${st.label}: projiziert ${f1(tacticVorschau[st.id])}` : st.label,
                }))}
              />
              {tacticVorschau?.[stufe] != null ? <small>erwartet {f1(tacticVorschau[stufe])} Punkte</small> : null}
            </div>
            {captainEintraege.length > 0 ? (
              <div>
                <span className="bc-gk">Kapitän · noch {captainDraftRemaining} von {captainSeasonLimit} in dieser Saison</span>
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
                        {info?.estimatedCaptainBonus != null ? ` · +${f1(info.estimatedCaptainBonus)}` : ""}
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
                              <span className="elm-waffen-name"><b>{sp.slotNr}</b> {sp.name}</span>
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
          </div>
          </div>

          <div className="elm-pitchw">
            <div ref={feldBoxRef} style={{ "--dk": diszFarbeVon(dSeite?.category) } as React.CSSProperties} data-links={geteiltFeld ? "1" : "0"} className={`elm-feld__box${flaecheUrl ? " has-bild" : ""}`} data-feld={form.definition.feld} data-flaeche={flaecheId ?? undefined}>
              {flaecheUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="elm-feld__bild" src={flaecheUrl} alt="" decoding="async" onError={() => setFlaechenFehler((alt) => (flaecheId && !alt.includes(flaecheId) ? [...alt, flaecheId] : alt))} />
              ) : null}
              <FeldHintergrund art={form.definition.feld} spuren={slotsJeSeite[seite].length} etiketten={form.etiketten} disziplinId={flaecheId} />
              <div className="elm-hinw bc-tip-oben" tabIndex={0} aria-label="Spielregel dieser Disziplin" data-bc-tip={`${form.definition.kopfzeile}${kulisse ? ` · Platz: ${kulisse.label}` : ""}`}><BcIcon name="info" /></div>
              {form.definition.gegner !== "keiner" && form.definition.gegner !== "schatten"
                ? slotsJeSeite[seite].map((slot) => {
                    const platz = form.plaetze.find((p) => p.slotIndex === slot.slotIndex);
                    const g = gegnerSeite?.slots.find((s) => s.slotIndex === slot.slotIndex);
                    if (!platz?.gegner || !g || (!g.spielerName && !geteiltFeld)) return null;
                    const gPos = geisterPos(slot, platz.gegner);
                    return (
                      <div key={`g-${slot.key}`} data-gsk={slot.key} className="elm-geist bc-t" style={{ "--x": gPos.x, "--y": gPos.y } as React.CSSProperties} data-bc-tip={`Geschätzte gegnerische Besetzung (Prognose nach Scouting) · gleicher Platz wie dein ${slotName(slot.key)}`}>
                        {geteiltFeld ? null : <FeldFigur spielerId={g.spielerId} blick="west" klasse="elm-geist__fig" />}
                        {/* Bild wie bei den eigenen Karten: Porträt, sonst Profilbild-Quelle/Figur/Initialen (SpielerKreis). Verdeckter Gegner (Scouting-Nebel): nur "?", kein Bild. */}
                        <SpielerKreis klasse="elm-geist__por" spielerId={g.spielerId ?? null} name={g.spielerName ?? "?"} blick="west" />
                        <span className="elm-geist__txt">
                          <PassendText as="b" mindest={0.72}>{g.spielerName ?? "Gegner ?"}</PassendText>
                          <small className="elm-geist__pl">{rollenZeile(slot.key)}</small>
                          {g.spanne ? <span>{g.spanne.min}–{g.spanne.max}</span> : null}
                        </span>
                      </div>
                    );
                  })
                : null}
              {slotsJeSeite[seite].map((slot) => platzKarte(slot))}
            </div>
          </div>

          <div className="elm-unten" style={{ "--dk": diszFarbeVon(dSeite?.category) } as React.CSSProperties}>
          {formSteuerung && kartenWirkungJeSeite[seite] ? (
            <EinsatzlisteKartenHand
              w={kartenWirkungJeSeite[seite]!}
              colorLabel={formSteuerung.colorLabel}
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
          <div className="elm-kb">{kontextTab === "rolle" ? rolleTab : kontextTab === "gegner" ? gegnerTab : kontextTab === "formmoral" ? formMoralTab : kontextTab === "karten" ? kartenTab : kontextTab === "ausruestung" ? ausruestungTab : kontextTab === "zusammenhalt" && zusammenhaltTab ? zusammenhaltTab : pruefTab}</div>
        </BcSheet>
      </div>

      <div className="elm-phonebar bc-nurphone">
        <button type="button" className="bc-btn bc-btn--klein" onClick={() => setBlatt("kader")}><BcIcon name="team" /> Kader</button>
        <button type="button" className="bc-btn bc-btn--klein" disabled={!kannBedienen || !onApplyAssignments} onClick={() => verteile("auffuellen")}><BcIcon name="zauber" /> Lücken füllen</button>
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
            {abgegeben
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
          <small>Spieltag erwartet</small>
        </div>
        <span className="elm-leeren bc-nurdesk" role="group" aria-label="Taktik leeren" data-testid="elm-leeren">
          <button type="button" className="bc-btn" disabled={!kannBedienen || !onApplyAssignments} onClick={() => leeren(seite)} data-testid="elm-leeren-seite" data-bc-tip="Nur die gerade gewählte Disziplin leeren">
            {disziplin(seite)?.displayName ?? seite.toUpperCase()} leeren
          </button>
          <button type="button" className="bc-btn" disabled={!kannBedienen || !onApplyAssignments} onClick={() => leeren("alle")} data-testid="elm-leeren-alle" data-bc-tip="Beide Disziplinen leeren">
            Beide leeren
          </button>
        </span>
        {abgegeben && arenaReady && onNavigateArena ? null : (
          // Der Weg in die Arena bleibt sichtbar, auch solange der Knopf noch "Abgeben" heißt:
          // Wer hier steht, soll wissen, wohin die Abgabe führt (Gameplay-Smoke prüft das).
          <span className="elm-weg" data-testid="elm-arena-weg">
            {abgegeben ? "Arena öffnet zum Spieltag" : "Danach: Arena"}
          </span>
        )}
      </div>

      <BcSheet modal offen={steuerungOffen} onSchliessen={() => setSteuerungOffen(false)} titel="Team & Spieltag" data-testid="elm-steuerung">
        <div className="elm-ctl">{steuerungOffen ? controlsSlot : null}</div>
      </BcSheet>

      {toast ? <div className="elm-toast" role="status" data-testid="elm-toast">{toast}</div> : null}
    </div>
  );
}
