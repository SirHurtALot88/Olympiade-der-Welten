"use client";

/**
 * SPIELER-SEITE IM NEUEN STIL (29.11.). Vorlage: public/mockups/spieler-modern-24-11.html, Erklaerung
 * docs/design/spieler-teams-modern-24-11.md (Abschnitt 6a gilt vor allem anderen), Bau docs/design/spieler-seite-bau-29-11.md.
 *
 * Loest `players-table/FoundationPlayersTableNewLook` samt Vergleichs-Overlay, Podium, Query-Chips, Streudiagramm-Kachel und
 * Ridgeline ab. Ansichten: Liste, Vergleich (2 bis 4), Streudiagramm. Sechs feste Spalten-Saetze, Filter links, alle Tabellen
 * sortierbar (Rang 1 ist der beste), Scouting-Nebel in festen Stufen (`spieler-modell.ts`).
 *
 * Mehrspieler: das aktive Team kommt aus `viewerTeamId` (= `activeManagerTeamId`), die Merkliste aus dem aktiven Besitzer.
 * Schrift nur ueber die Tokens `--bc-haus` / `--bc-zahl` (= `--schrift-haus` / `--schrift-zahl`).
 */
import type { AchsenKey } from "@/lib/foundation/achsen-schnitt";
import { bereichFarbTip, bereichLigaGrenzen, bereichRelativ, bereichSkalaFuer } from "@/lib/foundation/bereich-relativ";
import { marktwertNebelAktivFuer } from "@/lib/resolve/marktwert-nebel";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { getRaceIconSrc } from "@/app/foundation/RaceIcon";
import { getPlayerPortraitModel, getTeamLogoModel } from "@/app/foundation/foundation-page-client-exports";
import { BcFormPfeil, BcMoralGesicht, NamenLink } from "@/components/foundation/broadcast";
import { JeSpieltag, KuerzelHover, kuerzelTitel } from "@/components/ui/GameTerm";
import type { GameState } from "@/lib/data/olyDataTypes";
import { formatMwVkDifferenz } from "@/lib/foundation/teams-portrait-sell-value";
import type { TransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { MIN_SALE_FACTOR_FLOOR, SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";
import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import type { FoundationPlayerScopeRow } from "@/lib/foundation/tabs/use-foundation-cross-tab-player-directory";
import { normalisiereMerklistenBesitzer } from "@/lib/merkliste/merkliste-service";
import { istFavorit, leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { VORLIEBE_FAKTOR_LIEBLING, VORLIEBE_FAKTOR_UNGELIEBT } from "@/lib/training/trainings-vorlieben";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { PP_ZIELLINIE, gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { sortiereZeilen, type SortRichtung, type SortWert } from "@/lib/ui/tabellen-sortierung";

import {
  ATTRIBUT_SCHWELLEN,
  ATTRIBUT_SPALTEN,
  LEER_FILTER,
  MW_KLASSEN,
  NEBEL_STUFE_WORT,
  VERTRAG_KLASSEN,
  ZUSTAND_FILTER,
  baueSpielerZeilen,
  disziplinKuerzel,
  gehaltStufe,
  medianVon,
  moralSortWert,
  nebelSortWert,
  nebelText,
  passtFilter,
  streuHoehe,
  zeilenSicht,
  vertragsKlasse,
  vertragsKlasseText,
  verletzungSpieltage,
  type SpielerFilter,
  type SpielerZeile,
  type StreuAchse,
  type ZeilenFeld,
} from "./spieler-modell";
import "./spieler-modern.css";
import { VergleichNetze } from "./VergleichNetze";
import { PassendText } from "@/components/foundation/PassendText";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { VK_ANZEIGE_WEG } from "@/lib/resolve/vk-weg";
import { tastenBereich, tastenListe, tastenReiter } from "@/lib/foundation/tastatur-fenster";

export type SpielerModernProps = {
  /** Verzeichnis-Zeilen der Shell. Die Seite filtert selbst, sie setzt Umfang, Team und Klasse der Shell auf "alle". */
  rows: FoundationPlayerScopeRow[];
  gameState: GameState;
  /** Team des Betrachters (`activeManagerTeamId`): Besitz ("Mein Kader") und Scouting-Nebel. */
  viewerTeamId: string | null;
  /** Besitzer der Merkliste (aktiver Manager). */
  activeOwnerId: string | null;
  setGameState?: (updater: (current: GameState) => GameState) => void;
  playerScope: string;
  onChangeScope: (scope: "all") => void;
  playerTeamFilter: string;
  onChangeTeamFilter: (teamId: string) => void;
  playerClassFilter: string;
  onChangeClassFilter: (className: string) => void;
  openPlayerDrawerById: (playerId: string, rosterId?: string | null) => void;
  openTeamProfileById: (teamId: string) => void;
};

type Umfang = "eigeneLiga" | "andereLiga" | "alle" | "kader" | "frei" | "merk";
type Satz = "ueber" | "leist" | "eig" | "geld" | "train" | "attr";
type Ansicht = "liste" | "vergleich" | "streu";

const SAETZE: ReadonlyArray<readonly [Satz, string]> = [
  ["ueber", "Überblick"],
  ["leist", "Leistung"],
  ["eig", "Eignung"],
  ["geld", "Vertrag & Geld"],
  ["train", "Training & Entwicklung"],
  ["attr", "Attribute"],
];

const ACHSEN_KUERZEL = ["POW", "SPE", "MEN", "SOC"] as const;
const KATEGORIE_ACHSE: Record<string, number> = { power: 0, speed: 1, mental: 2, social: 3 };

const de = (wert: number, nk = 1) => wert.toFixed(nk).replace(".", ",");
const VZ = (x: number, nk = 1) => `${x > 0.049 ? "+" : x < -0.049 ? "−" : "±"}${de(Math.abs(x), nk)}`;
const klemme = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/* ------------------------------------------------------------------ kleine Bausteine */

function KlasseTag({ klasse }: { klasse: string }) {
  const f = klassenKartenfarbe(klasse);
  const ik = getClassIconSrc(klasse);
  return (
    <span className="spm-kt" style={f ? ({ "--kf": f.farbe } as CSSProperties) : undefined} title={f ? `${klasse} · Formkarte ${f.achse}` : klasse} data-klassenfarbe={f?.achse}>
      {ik ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ik} alt="" loading="lazy" />
      ) : null}
      {klasse}
    </span>
  );
}

function RasseTag({ rasse }: { rasse: string }) {
  const ik = getRaceIconSrc(rasse);
  return (
    <span className="spm-rs" title={rasse}>
      {ik ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ik} alt="" loading="lazy" />
      ) : null}
      {rasse}
    </span>
  );
}

import {
  ACHSEN_SPALTEN,
  BELASTUNG_GRENZEN_7,
  spalteAttribut,
  spalteDisziplin,
  stufe7GrenzenAusFeld,
} from "@/lib/foundation/stufen-farbe";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

function DTag({ index, namen, achsen, zusatz, nurIkon }: { index: number; namen: Array<{ kuerzel: string; name: string; id?: string }>; achsen: number[]; zusatz?: ReactNode; nurIkon?: boolean }) {
  return (
    <span className={`spm-dt a${achsen[index]}`} title={namen[index]?.name}>
      <DisziplinIkon disciplineId={namen[index]?.id} label={namen[index]?.name} size="1em" />
      {nurIkon && getDisciplineIconSrc(namen[index]?.id, namen[index]?.name) ? null : namen[index]?.kuerzel}
      {zusatz}
    </span>
  );
}

/* ------------------------------------------------------------------ Hover-Tafeln der MW-Zelle (Chris' Punkt 6, unveraendert uebernommen) */

const geld = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? "—" : `${de(x, 2)} C`);

/** Tafel, die bei Maus oder Fokus ueber der Zelle steht. `position: fixed`, damit sie aus der abgeschnittenen Zeile herausragt. */
function MwHover({ id, label, panel, children }: { id: string; label: string; panel: ReactNode; children: ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  if (!panel) return <>{children}</>;
  const oeffne = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(window.innerWidth - 340, r.right - 320)), y: Math.min(window.innerHeight - 280, r.bottom + 4) });
  };
  return (
    <span
      className="spm-hv"
      tabIndex={0}
      aria-describedby={id}
      onMouseEnter={(e) => oeffne(e.currentTarget)}
      onMouseLeave={() => setPos(null)}
      onFocus={(e) => oeffne(e.currentTarget)}
      onBlur={() => setPos(null)}
    >
      {children}
      <div id={id} role="dialog" aria-label={label} className="bc spm-hvp" hidden={!pos} style={pos ? { left: pos.x, top: pos.y } : undefined}>
        {panel}
      </div>
    </span>
  );
}

function Posten({ label, wert, notiz, ergebnis }: { label: string; wert: ReactNode; notiz?: string | null; ergebnis?: boolean }) {
  return (
    <div className={`posten${ergebnis ? " ergebnis" : ""}`}>
      <span>
        {label}
        {notiz ? <small>{notiz}</small> : null}
      </span>
      <span className="t">{wert}</span>
    </div>
  );
}

/**
 * Die Posten des Verkaufspreises. Gilt fuer JEDEN Spieler mit Kader (Chris, 16.12.): eigene wie fremde.
 * Fehlt die Zerlegung, gibt es kein Panel.
 *
 * Was die Posten wirklich sind: der Platz im Bracket (Spieler aehnlichen Marktwerts, gereiht nach Saisonleistung)
 * bestimmt BEIDES — den „Rang-Faktor" (gleichmaessig vom besten bis zum schlechtesten Platz des Brackets) und den
 * kleinen Rangbonus (nur Top 3 und letzte 3). Der „Grundfaktor" war nie ein dritter Hebel, sondern der Rang selbst.
 * Der Verkaufsfaktor wird danach noch durch Zeitpunkt, Kaderdruck und Mindestpreis angepasst; diese Rest-Anpassung
 * zeigen wir als eigene Zeile, damit die Posten aufgehen (nur Anzeige, aus denselben Zahlen abgeleitet).
 */
function verkaufsFaktorTafel(name: string, b: TransfermarktSaleFactorBreakdown | null | undefined, brutto: number | null): ReactNode {
  if (!b || b.saleFactor == null) return null;
  const vorAnpassung = b.baseFactor != null && b.rankBonus != null ? Math.max(b.baseFactor + b.rankBonus, MIN_SALE_FACTOR_FLOOR) : null;
  const anpassung = vorAnpassung != null && vorAnpassung > 0 ? b.saleFactor / vorAnpassung : null;
  return (
    <>
      <h5>Preis — {name}</h5>
      <Posten label="Saison-Marktwert" wert={geld(b.baseMarketValue)} />
      <Posten
        label="Rang-Faktor"
        wert={b.baseFactor == null ? "—" : de(b.baseFactor, 2)}
        notiz={b.rankInBracket != null && b.bracketGroupSize > 0 ? `Platz ${b.rankInBracket} von ${b.bracketGroupSize}${b.bracket != null ? ` in Bracket ${b.bracket}` : ""}` : b.bracket != null ? `Bracket ${b.bracket}` : null}
      />
      <Posten label="Rangbonus" wert={b.rankBonus == null ? "—" : `${b.rankBonus > 0 ? "+" : ""}${de(b.rankBonus, 2)}`} notiz="nur Top 3 und letzte 3" />
      {anpassung != null && Math.abs(anpassung - 1) >= 0.005 ? <Posten label="Anpassung" wert={`× ${de(anpassung, 2)}`} notiz="Zeitpunkt, Kader, Mindestpreis" /> : null}
      <Posten label="= Verkaufsfaktor" wert={de(b.saleFactor, 2)} />
      <Posten label="Preis" wert={geld(brutto ?? b.salePrice)} ergebnis />
      <p>Der Platz im Bracket kommt aus der Saisonleistung gegen Spieler ähnlichen Marktwerts und bestimmt Rang-Faktor und Rangbonus. {SAISON_MW_ERKLAERUNG}</p>
    </>
  );
}

/** Titel der MW-Zelle: VK-Rechnung (bei eigenen Spielern samt Rest-Buyout und Netto, Vertragsdaten fremder Teams bleiben privat), sonst der Hinweis auf den Marktwert. */
function mwTitel(z: SpielerZeile): string {
  const s = z.row.sellPreview;
  if (z.mwAnzeige.istVk && s) {
    const kern = `MW = aktueller Preis ${geld(s.grossSalePrice)}. ${SAISON_MW_ERKLAERUNG}`;
    if (!z.eigen) return kern;
    return (
      kern +
      (s.buyoutCost != null && s.buyoutCost > 0
        ? ` · Bei einem Verkauf JETZT geht davon noch der Rest-Buyout von ${geld(s.buyoutCost)} ab → ${geld(s.expectedSellValue)} netto.`
        : " · Kein Rest-Buyout (Vertrag läuft aus) — der Preis geht voll ins Team-Cash.") +
      (s.profitVsPurchase != null
        ? ` · Gegenüber dem gezahlten Kaufpreis (${geld(s.purchasePrice ?? 0)}) wären das netto ${s.profitVsPurchase > 0 ? "+" : ""}${geld(s.profitVsPurchase)}.`
        : "")
    );
  }
  return "Marktwert: der Wert zwischen den Klubs, immer exakt sichtbar.";
}

/* ------------------------------------------------------------------ Hauptkomponente */

/** Zuletzt gewählte Zeile der Spielerliste, über das Aus- und Einblenden der Seite hinweg. */
let letzteGewaehlteZeile: string | null = null;

export default function SpielerModern(props: SpielerModernProps) {
  const { gameState, viewerTeamId, rows } = props;

  /* Die Seite filtert selbst: Umfang, Team und Klasse der Shell stehen auf "alle" (einmal je Besuch). */
  useEffect(() => {
    if (props.playerScope !== "all") props.onChangeScope("all");
    if (props.playerTeamFilter !== "ALL") props.onChangeTeamFilter("ALL");
    if (props.playerClassFilter !== "ALL") props.onChangeClassFilter("ALL");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.playerScope, props.playerTeamFilter, props.playerClassFilter]);

  const ligaAktiv = isLeagueSplitActive(gameState);
  const meineLiga = viewerTeamId ? getLeagueOf(gameState, viewerTeamId) : null;
  const meineLigaNr = meineLiga === "liga1" ? 1 : meineLiga === "liga2" ? 2 : null;
  const nebelAus = isScoutingNebelAus(gameState);
  // Stempel `scoutSpannen` (nur neue Spiele): fremde Spieler als Spanne; die Gesamt-Spalte ist dort die Stärke.
  const spannenSpiel = scoutSpannenAktivFuer(gameState);
  const gesamtName = spannenSpiel ? "Stärke" : "Gesamt";
  // Stempel `marktwertNebel`: nur dann sind Marktwerte Fremder verschleiert (alte Spielstaende zeigen sie genau).
  const mwVerdeckt = marktwertNebelAktivFuer(gameState as never);
  // VK_WEG (Stempel `vkWeg`, Chris 21.12.): kein Verkaufspreis in der Liste; die MW-Spalte zeigt nur den Marktwert, die Spalte „Wertänderung“ (VK − MW) entfällt.
  const vkWeg = VK_ANZEIGE_WEG;
  const disziplinen = useMemo(() => buildOrderedFoundationDisciplines(gameState.disciplines), [gameState.disciplines]);
  const dNamen = useMemo(() => disziplinen.map((d) => ({ kuerzel: disziplinKuerzel(d), name: d.name, id: d.id })), [disziplinen]);
  const dAchse = useMemo(() => disziplinen.map((d) => KATEGORIE_ACHSE[d.category] ?? 0), [disziplinen]);
  const saisonNr = gameState.season?.name ?? gameState.season?.id ?? "";
  void saisonNr;
  const saisonLabel = useMemo(() => {
    const n = (gameState.season?.id ?? "").match(/(\d+)\s*$/)?.[1];
    return n ? `Saison ${Number(n)}` : "Saison";
  }, [gameState.season?.id]);

  const [umfang, setUmfang] = useSeitenStand<Umfang>("spieler:umfang", ligaAktiv && meineLigaNr ? "eigeneLiga" : "alle");
  const [satz, setSatz] = useSeitenStand<Satz>("spieler:satz", "ueber");
  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("spieler:ansicht", "liste");
  const [zeitraum, setZeitraum] = useSeitenStand<"saison" | "alltime">("spieler:zeitraum", "saison");
  const [filter, setFilter] = useSeitenStand<SpielerFilter>("spieler:filter", LEER_FILTER);
  const [filterZu, setFilterZu] = useSeitenStand("spieler:filterZu", false);
  const [sort, setSort] = useSeitenStand<{ key: string; richtung: SortRichtung }>("spieler:sort", { key: "pps", richtung: "ab" });
  const [blatt, setBlatt] = useSeitenStand("spieler:blatt", 0);
  const [vgl, setVgl] = useSeitenStand<string[]>("spieler:vgl", []);
  // Gewählte Zeile (Klick in die Zeile); das Profil öffnet nur der Klick auf den Namen (Chris, 21.12.).
  // Die Wahl überlebt den Weg ins Profil und zurück (Chris, 21.12.: Zurück stellt die Seite samt Auswahl wieder her).
  const [gewaehlt, setGewaehltZustand] = useState<string | null>(letzteGewaehlteZeile);
  const setGewaehlt = (id: string | null) => {
    letzteGewaehlteZeile = id;
    setGewaehltZustand(id);
  };
  const [vglOffen, setVglOffen] = useState(false);
  // Überfahrener Spieler im Vergleich: sein Netz liegt über den Netzen der anderen.
  const [netzHover, setNetzHover] = useState<string | null>(null);
  const [streuY, setStreuY] = useSeitenStand<StreuAchse>("spieler:streuY", "pps");
  const [pro, setPro] = useState(14);
  /** Zu schmal fuer alle Spalten des Ueberblicks (MacBook 1710): die Traits-Spalte entfaellt (Entscheidung 3: nur wenn die Zeile zu breit wird). */
  const [schmal, setSchmal] = useState(false);
  const koerperRef = useRef<HTMLDivElement | null>(null);
  const wurzelRef = useRef<HTMLDivElement | null>(null);

  /* ---- Merkliste je Manager (kein Netzaufruf: der Autosave nimmt die Aenderung mit, wie in der Team-Ansicht) ---- */
  const merkBesitzer = normalisiereMerklistenBesitzer(props.activeOwnerId);
  const gemerkteIds = useMemo(
    () => leseFavoritenIds(gameState, { teamId: viewerTeamId, ownerId: merkBesitzer }),
    [gameState, viewerTeamId, merkBesitzer],
  );
  const merken = useCallback(
    (playerId: string) => {
      const sicht = { teamId: viewerTeamId, ownerId: merkBesitzer };
      props.setGameState?.((aktuell) => setzeFavorit({ ...sicht, gameState: aktuell, playerId, an: !istFavorit(aktuell, sicht, playerId) }));
    },
    [props.setGameState, viewerTeamId, merkBesitzer], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ---- Zeilen ---- */
  const zeilen = useMemo(
    () =>
      baueSpielerZeilen(rows, {
        gameState,
        viewerTeamId,
        disziplinen,
        gemerkteIds,
        mitGeld: satz === "geld" || ansicht !== "liste",
        mitTraining: satz === "train",
        mitPotenzial: satz === "train" || satz === "attr",
        zeitraum,
      }).sort((a, b) => a.name.localeCompare(b.name, "de")),
    [rows, gameState, viewerTeamId, disziplinen, gemerkteIds, satz, ansicht, zeitraum],
  );
  const byId = useMemo(() => new Map(zeilen.map((z) => [z.id, z] as const)), [zeilen]);
  /* FARBKONZEPT (Chris, 19.12., Skala „Absolut“): jede wertende Zahl im Kästchen, Grenzen je Spalte aus ALLEN Spielern, fuer jeden
     Betrachter gleich. Stärke und Potenzial teilen sich das Feld der Stärke, wie im Spielerprofil: gleiche Zahl, gleiche Farbe. */
  const ligaAchsen = useMemo(() => bereichLigaGrenzen(gameState, viewerTeamId), [gameState, viewerTeamId]);
  const grenzen = useMemo(() => {
    const g: Record<string, number[] | null> = {
      ovr: stufe7GrenzenAusFeld(zeilen.map((z) => z.ovr)),
      staerke: stufe7GrenzenAusFeld(zeilen.map((z) => potenzialAnzeigeFuer(gameState, z.id)?.staerke)),
    };
    // Spannen-Spiel: „Gesamt“ ist die Stärke, also auch ihr Feld.
    if (spannenSpiel) g.ovr = g.staerke!;
    const skala = bereichSkalaFuer(gameState);
    // POW bis SOC (Chris, 25.12.): Vergleich mit der eigenen Liga; ohne brauchbares Liga-Feld wie die übrigen Spalten.
    for (const a of ACHSEN_SPALTEN) g[a] = ligaAchsen[a] ?? stufe7GrenzenAusFeld(zeilen.map((z) => bereichRelativ(skala, z.player, a)));
    for (const d of disziplinen) g[spalteDisziplin(d.id)] = stufe7GrenzenAusFeld(zeilen.map((z) => z.player.disciplineRatings?.[d.id]));
    return g;
  }, [zeilen, disziplinen, gameState, spannenSpiel, ligaAchsen]);
  /** Maßstab eines Kästchens außerhalb der Attribute: POW bis SOC gegen die eigene Liga, alles andere gegen alle Spieler. */
  const massstab = (spalte: string) =>
    ligaAchsen[spalte as AchsenKey]
      ? { skala: "liga" as const, feldName: "deiner Liga", tip: bereichFarbTip() }
      : { skala: "absolut" as const, feldName: "Absolut", tip: undefined };
  /** Zahl im Stufen-Kästchen. Attribute auf der festen Skala 0 bis 100. Im Nebel zählt die Untergrenze (gestrichelt), nie der wahre Wert. */
  const wk = (wert: number | null | undefined, z: SpielerZeile, spalte: string, text?: ReactNode, className?: string, spanne?: { feld: ZeilenFeld; index?: number; zweizeilig?: boolean }) => {
    const fest = spalte.startsWith("a:");
    // Spannen-Spiel, fremder Spieler: die Spanne selbst; gefärbt nach der Mitte. In schmalen Zellen stehen die Grenzen untereinander.
    if (z.spannen && spanne) {
      const s = zeilenSicht(z, spanne.feld, spanne.index);
      return (
        <WertKaestchen
          wert={s.sort}
          skala={fest ? "fest" : massstab(spalte).skala}
          grenzen={fest ? undefined : grenzen[spalte]}
          nebel={!s.exakt}
          feldName={fest ? "Fest 0 bis 100" : massstab(spalte).feldName}
          tip={[s.exakt ? null : `Spanne ${s.text} aus deinem Scouting`, massstab(spalte).tip].filter(Boolean).join(" · ") || undefined}
          text={spanne.zweizeilig && !s.exakt && s.sort != null ? <span className="spm-sp2"><span>{s.von}</span><span>{s.bis}</span></span> : s.text}
          className={[className, spanne.feld === "ax" && s.text.length > 5 ? "spm-lang" : null].filter(Boolean).join(" ") || undefined}
        />
      );
    }
    const exakt = z.stufe >= 2;
    const achsStufe = spanne?.feld === "ax" ? z.achsStufen?.[spanne.index ?? 0] : null;
    if (achsStufe) {
      return <WertKaestchen wert={achsStufe.von} skala={massstab(spalte).skala} grenzen={grenzen[spalte]} nebel feldName={massstab(spalte).feldName} tip={[`Stufe: ${NEBEL_STUFE_WORT[z.stufe]}`, massstab(spalte).tip].filter(Boolean).join(" · ")} text={<span className="spm-sp2"><span>{achsStufe.von}</span><span>{achsStufe.bis}</span></span>} className={className} />;
    }
    const sichtbar = wert == null ? null : exakt ? wert : nebelSortWert(wert, z.stufe);
    return (
      <WertKaestchen
        wert={sichtbar}
        skala={fest ? "fest" : massstab(spalte).skala}
        grenzen={fest ? undefined : grenzen[spalte]}
        nebel={!exakt}
        feldName={fest ? "Fest 0 bis 100" : massstab(spalte).feldName}
        tip={[exakt ? null : `Stufe ${nebelText(wert, z.stufe)} (${NEBEL_STUFE_WORT[z.stufe]})`, massstab(spalte).tip].filter(Boolean).join(" · ") || undefined}
        text={text ?? (sichtbar == null ? "–" : exakt ? Math.round(sichtbar) : `${sichtbar}+`)}
        className={className}
      />
    );
  };

  const basis = useMemo(
    () =>
      zeilen.filter((z) => {
        switch (umfang) {
          case "alle":
            return true;
          case "kader":
            return z.eigen;
          case "frei":
            return z.frei;
          case "merk":
            return z.gemerkt;
          case "eigeneLiga":
            return z.liga != null && z.liga === meineLigaNr;
          case "andereLiga":
            return z.liga != null && meineLigaNr != null && z.liga !== meineLigaNr;
        }
      }),
    [zeilen, umfang, meineLigaNr],
  );
  const gefiltert = useMemo(() => basis.filter((z) => passtFilter(z, filter, disziplinen)), [basis, filter, disziplinen]);

  /* ---- Sortierung: Nebel-Spalten nach sichtbarer Stufe, Gleichstand nach Name (die Zeilen sind schon nach Name geordnet, die Sortierung ist stabil) ---- */
  const sortWert = useCallback(
    (z: SpielerZeile, key: string): SortWert => {
      if (/^ax\d$/.test(key)) return zeilenSicht(z, "ax", Number(key.slice(2))).sort;
      if (/^e\d+$/.test(key)) return zeilenSicht(z, "d", Number(key.slice(1))).sort;
      if (/^a\d+$/.test(key)) return zeilenSicht(z, "at", Number(key.slice(1))).sort;
      switch (key) {
        case "stern":
          return z.gemerkt ? 1 : 0;
        case "name":
          return z.name;
        case "team":
          return z.team?.name ?? "zzz";
        case "traits":
          return [...z.traitsPositiv.map(traitAnzeige), ...z.traitsNegativ.map((t) => `-${traitAnzeige(t)}`)].join(", ") || null;
        case "ov":
          return zeilenSicht(z, "ov").sort;
        case "best":
          return z.besteIdx.length ? zeilenSicht(z, "d", z.besteIdx[0]!).sort : null;
        case "pps":
          return z.eins > 0 ? z.pps : null;
        case "ppe":
          return z.ppe;
        case "topd":
          return Math.max(0, ...z.ppDisz.map((v) => v ?? 0)) || null;
        case "eins":
          return z.eins;
        case "form":
          return z.form;
        case "fv":
          return z.formVerlauf.length > 1 ? z.formVerlauf[z.formVerlauf.length - 1]! - z.formVerlauf[0]! : null;
        case "moral":
          return moralSortWert(z.moral, z.stufe);
        case "stat":
          return z.verletzt ? -1 : z.muede && z.stufe >= 1 ? 0 : 1;
        case "bel":
          return z.stufe >= 2 ? z.belastung : null;
        case "mw":
          return z.mwAnzeige.zahl;
        case "geh":
          return z.frei ? z.forderung : gehaltStufe(z.gehalt, z.stufe).sort;
        case "vt":
          return z.rest;
        case "kauf":
          return z.kauf;
        case "wert":
          return z.wertAenderung;
        case "dem":
          return z.stufe >= 2 || z.frei ? z.forderung : null;
        case "vform":
          return z.stufe >= 2 && !z.frei ? z.vertragsform ?? "balanced" : null;
        case "pl":
          return z.ppJe10;
        case "werb":
          return z.werbewert;
        case "wgeld":
          return z.werbegeld;
        case "st":
          return z.staerke;
        case "pot":
          return z.potenzial;
        case "dev":
          return z.entwicklung;
        case "ziel":
          return z.zielId ? disziplinen.find((d) => d.id === z.zielId)?.name ?? z.zielId : null;
        case "vor":
          return z.vorlieben?.lieblinge[0] ? disziplinen.find((d) => d.id === z.vorlieben!.lieblinge[0])?.name ?? null : null;
        default:
          return null;
      }
    },
    [disziplinen],
  );
  const sortiert = useMemo(() => {
    const standardAuf = ["name", "team", "ziel", "vor", "vform", "traits"].includes(sort.key);
    void standardAuf;
    return sortiereZeilen(gefiltert, { wert: (z) => sortWert(z, sort.key) }, sort.richtung);
  }, [gefiltert, sort, sortWert]);

  const klickSort = useCallback((key: string) => {
    setSort((alt) => {
      if (alt.key === key) return { key, richtung: alt.richtung === "ab" ? "auf" : "ab" };
      const auf = ["name", "team", "ziel", "vor", "vform", "traits", "geh", "dem", "kauf", "vt"].includes(key);
      return { key, richtung: auf ? "auf" : "ab" };
    });
    setBlatt(0);
  }, [setSort, setBlatt]);

  /* ---- Blattgroesse: so viele Zeilen, wie in die Hoehe passen (kein Seitenscroll) ---- */
  useEffect(() => {
    const el = koerperRef.current;
    const wurzel = wurzelRef.current;
    if (!el || !wurzel || typeof ResizeObserver === "undefined") return;
    const messe = () => {
      const px = parseFloat(getComputedStyle(wurzel).fontSize) || 14;
      setPro(Math.max(6, Math.floor(el.clientHeight / (3.05 * px))));
      setSchmal(window.innerWidth < 1800);
    };
    messe();
    const ro = new ResizeObserver(messe);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ansicht, satz, filterZu]);

  const blaetter = Math.max(1, Math.ceil(sortiert.length / pro));
  const blattNr = Math.min(blatt, blaetter - 1);
  const seite = sortiert.slice(blattNr * pro, blattNr * pro + pro);

  /* ---- Filter-Helfer ---- */
  const umschalten = <K extends "klassen" | "rassen" | "teams" | "attribute" | "zustand">(k: K, wert: K extends "attribute" ? number : string) => {
    setFilter((f) => {
      const neu = new Set(f[k] as ReadonlySet<string | number>);
      if (neu.has(wert)) neu.delete(wert);
      else neu.add(wert);
      return { ...f, [k]: neu } as SpielerFilter;
    });
    setBlatt(0);
  };
  const setzeFilter = (teil: Partial<SpielerFilter>) => {
    setFilter((f) => ({ ...f, ...teil }));
    setBlatt(0);
  };
  const waehleDisziplin = (i: number) => {
    const neu = filter.disziplin === i ? null : i;
    setFilter((f) => ({ ...f, disziplin: neu }));
    if (neu != null) {
      setSort({ key: `e${neu}`, richtung: "ab" });
      setSatz("eig");
    } else if (/^e\d+$/.test(sort.key)) setSort({ key: "pps", richtung: "ab" });
    setBlatt(0);
  };

  const zaehle = (ohne: "kl" | "ra" | "team" | "mw" | "vt", test: (z: SpielerZeile) => boolean) =>
    basis.filter((z) => passtFilter(z, filter, disziplinen, ohne) && test(z)).length;

  /* ---- Vergleich ---- */
  const vglZeilen = vgl.map((id) => byId.get(id)).filter((z): z is SpielerZeile => Boolean(z));
  const toggleVgl = (id: string) => setVgl((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length >= 4 ? v : [...v, id]));

  /* ---- Kopf-Kennzahlen der Auswahl ---- */
  const exaktN = gefiltert.filter((z) => (spannenSpiel ? !z.spannen : z.stufe >= 2)).length;
  const mwSchnitt = gefiltert.length ? gefiltert.reduce((s, z) => s + (z.mwSchnittWert ?? 0), 0) / gefiltert.length : null;
  const verletztN = gefiltert.filter((z) => z.verletzt).length;

  const umfangOptionen: Array<{ id: Umfang; text: string; n?: number }> = [
    ...(ligaAktiv && meineLigaNr
      ? ([
          { id: "eigeneLiga", text: formatLeagueTierLabel(meineLiga) ?? "Liga" },
          { id: "andereLiga", text: formatLeagueTierLabel(meineLigaNr === 1 ? "liga2" : "liga1") ?? "Andere Liga" },
        ] as Array<{ id: Umfang; text: string }>)
      : []),
    { id: "alle", text: "Alle" },
    { id: "kader", text: "Mein Kader" },
    { id: "frei", text: "Freie" },
    { id: "merk", text: "Merkliste", n: zeilen.filter((z) => z.gemerkt).length },
  ];
  const dachText =
    umfang === "alle"
      ? "alle Spieler"
      : umfang === "kader"
        ? "dein Kader"
        : umfang === "frei"
          ? "freie Spieler"
          : umfang === "merk"
            ? "deine Merkliste"
            : `Spieler der ${umfang === "eigeneLiga" ? formatLeagueTierLabel(meineLiga) : formatLeagueTierLabel(meineLigaNr === 1 ? "liga2" : "liga1")}`;

  /* ---- Filter links: Listen ---- */
  const klassenListe = useMemo(() => {
    const achseNr: Record<string, number> = { POW: 0, SPE: 1, MEN: 2, SOC: 3 };
    return [...new Set(zeilen.map((z) => z.klasse))].sort((a, b) => {
      const fa = achseNr[klassenKartenfarbe(a)?.achse ?? ""] ?? 9;
      const fb = achseNr[klassenKartenfarbe(b)?.achse ?? ""] ?? 9;
      return fa - fb || a.localeCompare(b, "de");
    });
  }, [zeilen]);
  const rassenListe = useMemo(() => [...new Set(zeilen.map((z) => z.rasse))].sort((a, b) => a.localeCompare(b, "de")), [zeilen]);
  const teamListe = useMemo(
    () =>
      [...gameState.teams].sort((a, b) => {
        const la = getLeagueOf(gameState, a.teamId) ?? "";
        const lb = getLeagueOf(gameState, b.teamId) ?? "";
        return la.localeCompare(lb) || a.name.localeCompare(b.name, "de");
      }),
    [gameState],
  );
  const mwN = MW_KLASSEN.map((k) => zaehle("mw", (z) => z.mw != null && z.mw >= k[0] && z.mw < k[1]));
  const mwMax = Math.max(1, ...mwN);

  const aktiveFilter: Array<{ id: string; text: string; weg: () => void }> = [];
  filter.klassen.forEach((k) => aktiveFilter.push({ id: `kl-${k}`, text: k, weg: () => umschalten("klassen", k) }));
  filter.rassen.forEach((k) => aktiveFilter.push({ id: `ra-${k}`, text: k, weg: () => umschalten("rassen", k) }));
  filter.teams.forEach((k) => aktiveFilter.push({ id: `tm-${k}`, text: gameState.teams.find((t) => t.teamId === k)?.name ?? k, weg: () => umschalten("teams", k) }));
  if (filter.mwKlasse != null) aktiveFilter.push({ id: "mw", text: `Marktwert ${MW_KLASSEN[filter.mwKlasse]![2]} C`, weg: () => setzeFilter({ mwKlasse: null }) });
  if (filter.vertrag != null) aktiveFilter.push({ id: "vt", text: `Vertrag: ${vertragsKlasseText(filter.vertrag, gameState)}`, weg: () => setzeFilter({ vertrag: null }) });
  if (filter.disziplin != null)
    aktiveFilter.push({
      id: "dz",
      text: filter.eignungAb ? `${dNamen[filter.disziplin]?.name} ab ${filter.eignungAb}` : `Disziplin ${dNamen[filter.disziplin]?.name}`,
      weg: () => setzeFilter({ disziplin: null, eignungAb: 0 }),
    });
  filter.attribute.forEach((i) => aktiveFilter.push({ id: `at-${i}`, text: `${ATTRIBUT_SPALTEN.find((a) => a.key === ATTRIBUT_SCHWELLEN[i]![0])?.name} ≥ ${ATTRIBUT_SCHWELLEN[i]![1]}`, weg: () => umschalten("attribute", i) }));
  filter.zustand.forEach((k) => aktiveFilter.push({ id: `zu-${k}`, text: ZUSTAND_FILTER.find((z) => z[0] === k)?.[1] ?? k, weg: () => umschalten("zustand", k) }));
  const alleZuruecksetzen = () => {
    setFilter(LEER_FILTER);
    setBlatt(0);
  };

  /* ================================================================== Zellen */

  const nebelZelle = (wert: number | null, z: SpielerZeile, gew = false, spalte = "", spanne?: { feld: ZeilenFeld; index: number }) => {
    if (wert == null && z.spannen) return <i className="nul" title="Noch nicht aufgedeckt">?</i>;
    if (wert == null) return <i className="nul" title="Dieser Wert liegt nicht vor: Attribute fremder Spieler lädt das Spielerprofil erst beim Scouting nach">?</i>;
    return <i className={gew ? "gew" : undefined}>{wk(wert, z, spalte, undefined, undefined, spanne && { ...spanne, zweizeilig: true })}</i>;
  };

  const verdeckt = (tip?: string) => (
    <span className="spm-zu" title={tip ?? "Erst nach dem Scouting sichtbar"}>
      verdeckt
    </span>
  );

  const gehaltZelle = (z: SpielerZeile) => {
    if (z.frei) {
      return z.forderung != null ? (
        <span className="spm-gh" title="Gehaltsforderung je Saison (freier Spieler)">
          <b className="t">{de(z.forderung)}</b>
          <small>{de(gehaltJeSpieltag(z.forderung) ?? 0, 2)} <JeSpieltag /></small>
        </span>
      ) : (
        <span className="spm-zu">–</span>
      );
    }
    if (z.gehalt == null) return <span className="spm-zu">–</span>;
    const g = gehaltStufe(z.gehalt, z.stufe);
    if (z.stufe >= 2)
      return (
        <span className="spm-gh" title="Gehalt: groß je Saison, klein je Spieltag">
          <b className="t">{g.text}</b>
          <small>{de(gehaltJeSpieltag(z.gehalt) ?? 0, 2)} <JeSpieltag /></small>
        </span>
      );
    const unten = g.sort ?? 0;
    return (
      <span className="spm-gh" title="Gehalt im Nebel: Stufe von vier C, je Spieltag durch 20">
        <b className="t">{g.text}</b>
        <small>
          {de(unten / 20, 1)}–{de((unten + 4) / 20, 1)} <JeSpieltag />
        </small>
      </span>
    );
  };

  const zustandZelle = (z: SpielerZeile) => {
    if (z.verletzt) {
      const angabe = verletzungsAngabeFuer(gameState, z.id);
      const n = angabe ? angabe.restSpieltage : verletzungSpieltage(gameState, z.verletztBis);
      return (
        <span className="spm-tag w" title={angabe ? `${angabe.satz} · nicht einsetzbar` : "Verletzt: nicht einsetzbar, in der Verletzungs-Disziplin nur 50 %"} data-verletzt="1">
          verletzt{n != null ? ` · ${n} ST` : ""}
        </span>
      );
    }
    if (z.muede && z.stufe >= 1)
      return (
        <span className="spm-tag a" title={`Müde: Belastung ab 60 erhöht das Verletzungsrisiko${z.stufe >= 2 && z.belastung != null ? ` (${Math.round(z.belastung)})` : ""}`}>
          müde
        </span>
      );
    return (
      <span className="spm-tag g" title="Einsetzbar">
        fit
      </span>
    );
  };

  const formZelle = (z: SpielerZeile) =>
    z.form != null ? (
      <span className="spm-fo" title={`Form ${Math.round(z.form)} (Mitte 50): ${z.fm.formWort}`}>
        <BcFormPfeil stufe={z.formStufe} />
        <b className="t">{Math.round(z.form)}</b>
      </span>
    ) : (
      <span className="spm-zu">–</span>
    );

  const moralZelle = (z: SpielerZeile) => {
    if (z.moral == null || z.stufe === 0) return <span className="spm-zu" title="Moral: erst nach Beobachtung oder Scouting sichtbar">?</span>;
    return <BcMoralGesicht wert={z.moral} groesse={20} mitZahl={z.stufe >= 2} titel={z.stufe >= 2 ? undefined : `Moral: ${z.fm.moralWort ?? ""} (beobachtet, ohne Zahl)`} />;
  };

  const vertragZelle = (z: SpielerZeile) => {
    if (z.vertragBis == null) return <span className="spm-zu">–</span>;
    const aus = z.rest != null && vertragLaeuftAus(z.rest);
    return (
      <span className="spm-pips spm-vt" title={aus ? "Vertrag läuft aus (öffentlich)" : "Letzte Vertragssaison (öffentlich)"}>
        {aus ? <i className="w" /> : null}
        <VertragsEnde saison={z.vertragBis} />
      </span>
    );
  };

  const ppZelle = (z: SpielerZeile) =>
    z.eins > 0 && z.pps != null ? (
      <span className="spm-pp">
        {zeitraum === "saison" && z.ppsRang ? <small>{z.ppsRang}.</small> : null}
        <b className="t">{de(z.pps)}</b>
      </span>
    ) : (
      <span className="spm-zu">–</span>
    );

  /** PP je Achse aus den echten Achsen-Punkten der Zeile (`row.axisPps`), nicht aus den Kernwerten. */
  const ppTitel = (z: SpielerZeile) =>
    (["pow", "spe", "men", "soc"] as const)
      .map((k, i) => `${ACHSEN_KUERZEL[i]} ${z.row.axisPps[k] != null ? de(z.row.axisPps[k] as number) : "—"}`)
      .join(" · ") + " (Player Points je Achse, Saison)";

  const balken = (wert: number, max: number, ton?: string) => (
    <span className={`spm-bal${ton ? ` ${ton}` : ""}`}>
      <i style={{ width: `${klemme((wert / max) * 100, 0, 100)}%` }} />
    </span>
  );

  const spark = (z: SpielerZeile) => {
    const v = z.formVerlauf;
    if (v.length < 2) return <span className="spm-zu">–</span>;
    const pts = v.map((f, i) => `${((i / (v.length - 1)) * 100).toFixed(1)},${(30 - (klemme(f, 5, 95) / 100) * 30).toFixed(1)}`).join(" ");
    const farbe = z.formStufe > 0 ? "var(--bc-gut)" : z.formStufe < 0 ? "var(--bc-warn)" : "var(--bc-creme)";
    return (
      <svg className="spm-spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Form-Verlauf">
        <line x1="0" y1="15" x2="100" y2="15" />
        <polyline points={pts} style={{ stroke: farbe }} />
      </svg>
    );
  };

  const traitsZelle = (z: SpielerZeile) => {
    const alle = [...z.traitsPositiv.map((t) => ({ t, neg: false })), ...z.traitsNegativ.map((t) => ({ t, neg: true }))];
    if (!alle.length) return <span className="spm-zu">–</span>;
    return (
      <span className="spm-traits" title={alle.map((a) => (a.neg ? `−${traitAnzeige(a.t)}` : traitAnzeige(a.t))).join(", ")}>
        {alle.slice(0, 3).map((a) => (
          <em key={`${a.neg}-${a.t}`} className={a.neg ? "neg" : "pos"}>
            {a.neg ? "−" : ""}
            {traitAnzeige(a.t)}
          </em>
        ))}
        {alle.length > 3 ? <small>+{alle.length - 3}</small> : null}
      </span>
    );
  };

  /* ================================================================== Spalten */

  type Spalte = {
    key: string;
    titel: ReactNode;
    breite: string;
    rechts?: boolean;
    tip?: string;
    zelle: (z: SpielerZeile) => ReactNode;
    kopf?: ReactNode;
  };

  const W = (rem: number) => `calc(${rem} * var(--spu))`;
  const sk = (key: string, label: ReactNode, titel?: string) => (
    <span key={key} className={sort.key === key ? "so" : undefined} onClick={(e) => { e.stopPropagation(); klickSort(key); }} title={titel} role="button">
      {label}
      {sort.key === key ? (sort.richtung === "ab" ? "▼" : "▲") : ""}
    </span>
  );

  const S: Record<string, Spalte> = {
    ov: { key: "ov", titel: gesamtName, breite: W(spannenSpiel ? 5 : 3.9), rechts: true, tip: spannenSpiel ? "Stärke (Mittel der zwölf Attribute). Fremde Spieler: Spanne aus deinem Scouting, sortiert nach ihrer Mitte." : "Gesamtwert (OVR). Fremde Spieler im Nebel: Stufe.", zelle: (z) => (z.ovr == null ? <span className="spm-zu">–</span> : wk(z.ovr, z, "ovr", z.stufe >= 2 ? Math.round(z.ovr) : nebelText(z.ovr, z.stufe), "spm-wk-gr", { feld: "ov" })) },
    ax: {
      key: "ax", titel: "", breite: W(spannenSpiel ? 10 : 8.4),
      kopf: <span className="ax4">{ACHSEN_KUERZEL.map((a, i) => sk(`ax${i}`, a, `Nach ${a} sortieren`))}</span>,
      zelle: (z) => (
        <span className="ax4">
          {z.ax.map((v, i) => (
            <i key={i}>{wk(v, z, ACHSEN_SPALTEN[i]!, undefined, undefined, { feld: "ax", index: i })}</i>
          ))}
        </span>
      ),
    },
    best: {
      key: "best", titel: "Beste Disziplinen", breite: W(9.6), tip: "Die drei Disziplinen mit der höchsten Eignung",
      zelle: (z) => {
        if (z.spannen) {
          // Nur die Disziplin mit der höchsten Spannen-Mitte: drei Spannen passen nicht in die Spalte.
          const i = z.besteIdx[0];
          return i == null ? <span className="spm-zu">–</span> : <DTag index={i} namen={dNamen} achsen={dAchse} zusatz={<> {wk(z.d[i], z, spalteDisziplin(disziplinen[i]!.id), undefined, undefined, { feld: "d", index: i })}</>} />;
        }
        if (z.stufe === 0) return <span className="spm-zu">unbekannt</span>;
        if (z.stufe === 1) {
          const i = z.besteIdx[0];
          return i == null ? <span className="spm-zu">–</span> : <DTag index={i} namen={dNamen} achsen={dAchse} zusatz={<> {wk(z.d[i], z, spalteDisziplin(disziplinen[i]!.id), nebelText(z.d[i], 1))}</>} />;
        }
        return <>{z.besteIdx.map((i) => <DTag key={i} nurIkon index={i} namen={dNamen} achsen={dAchse} zusatz={<> {wk(z.d[i], z, spalteDisziplin(disziplinen[i]!.id))}</>} />)}</>;
      },
    },
    pps: { key: "pps", titel: zeitraum === "alltime" ? "PP gesamt" : "PP Saison", breite: W(5.2), rechts: true, tip: zeitraum === "alltime" ? "Player Points über alle Saisons" : "Player Points dieser Saison, klein der Rang in der Liga des Spielers. Öffentlich.", zelle: (z) => <span title={ppTitel(z)}>{ppZelle(z)}</span> },
    ppe: { key: "ppe", titel: "PP / Eins.", breite: W(3.8), rechts: true, tip: "Player Points je Einsatz. Top-Spieler liegen in einer Disziplin um 5.", zelle: (z) => (z.ppe != null ? <b className="t">{de(z.ppe, 2)}</b> : <span className="spm-zu">–</span>) },
    eins: { key: "eins", titel: "Eins.", breite: W(2.8), rechts: true, tip: "Einsätze", zelle: (z) => <span className="t">{z.eins}</span> },
    form: { key: "form", titel: "Form", breite: W(4), tip: "Form 0 bis 100, Mitte 50. Öffentlich.", zelle: formZelle },
    moral: { key: "moral", titel: "Moral", breite: W(4.2), tip: "Gesicht in Farbe plus Zahl. Unbekannt: ?, beobachtet: nur das Gesicht, gescoutet: mit Zahl.", zelle: moralZelle },
    stat: { key: "stat", titel: "Zustand", breite: W(6.4), tip: "Verletzt heißt: nicht einsetzbar", zelle: zustandZelle },
    mw: {
      key: "mw", titel: vkWeg ? "MW" : "MW · VK", breite: W(5.6), rechts: true, tip: vkWeg ? "Marktwert: der Wert zwischen den Klubs. Eigene Spieler genau, bei Fremden hängt die Genauigkeit vom Scouting ab." : "Marktwert, immer exakt. Spieler mit Kader (eigene und fremde): aktueller Verkaufspreis (VK), in Klammern VK minus Marktwert; Hover zeigt den Marktwert und den Verkaufsfaktor. Freie Spieler: Marktwert.",
      zelle: (z) => {
        if (z.mwAnzeige.zahl == null) return <span className="spm-zu">–</span>;
        const d = formatMwVkDifferenz(z.mwAnzeige.differenz);
        /* Eine Tafel fuer alle mit Kader; die Aufteilung des Marktwerts nach Disziplin und Rang ist weg (Scouting-Nebel). */
        const panel = z.mwAnzeige.istVk
          ? verkaufsFaktorTafel(z.name, z.row.sellPreview?.saleFactorBreakdown ?? null, z.row.sellPreview?.grossSalePrice ?? null)
          : null;
        return (
          <span className="spm-mw" title={mwTitel(z)}>
            <MwHover id={`spm-mw-${z.id}`} label={`Marktwert ${z.name}`} panel={panel}>
              <b className="t">{z.mwSpanne && !z.mwAnzeige.istVk ? z.mwSpanne : de(z.mwAnzeige.zahl)}</b>
            </MwHover>
            {d.delta ? (
              <em className={`t ${z.mwAnzeige.differenz! > 0 ? "plus" : "minus"}`} title={`Differenz zum normalen Marktwert: ${geld(z.mwAnzeige.zahl)} − ${geld(z.mw)} Marktwert`}>
                {d.delta}
              </em>
            ) : null}
          </span>
        );
      },
    },
    geh: { key: "geh", titel: "Gehalt / Saison", breite: W(6), rechts: true, tip: "Groß je Saison, klein je Spieltag. Fremde Spieler im Nebel in Vierer-Stufen, freie Spieler: Forderung.", zelle: gehaltZelle },
    vt: { key: "vt", titel: "Vertrag", breite: W(6.4), tip: "Letzte Vertragssaison. Öffentlich.", zelle: vertragZelle },
    traits: { key: "traits", titel: "Wesenszüge", breite: `minmax(${W(7)},0.9fr)`, tip: "Positive Wesenszüge grün, negative rot (öffentlich)", zelle: traitsZelle },
    ppbar: {
      key: "ppe", titel: "PP je Einsatz · Top ≈ 5", breite: W(10), tip: "Balken bis 5 = Zielmarke der PP-Skala",
      zelle: (z) => (z.ppe != null ? <span className="spm-wb"><b className="t">{de(z.ppe, 2)}</b>{balken(z.ppe, PP_ZIELLINIE)}</span> : <span className="spm-zu">kein Einsatz</span>),
    },
    topd: {
      key: "topd", titel: "Meiste PP in", breite: W(12.5), tip: "Die drei Disziplinen, in denen der Spieler diese Saison die meisten Player Points geholt hat (Summe je Disziplin, öffentlich)",
      zelle: (z) => {
        const top = z.ppDisz
          .map((v, i) => ({ v: v ?? 0, i }))
          .filter((e) => e.v > 0)
          .sort((a, b) => b.v - a.v || a.i - b.i)
          .slice(0, 3);
        return top.length ? <>{top.map((e) => <DTag key={e.i} nurIkon index={e.i} namen={dNamen} achsen={dAchse} zusatz={<b> {de(e.v)}</b>} />)}</> : <span className="spm-zu">–</span>;
      },
    },
    fv: { key: "fv", titel: "Form-Verlauf", breite: W(7.5), tip: "Form über die gespielten Spieltage", zelle: spark },
    bel: {
      key: "bel", titel: "Belastung", breite: W(6.8), tip: "Ab 60 steigt das Verletzungsrisiko. Fremde Spieler: verdeckt bis zum Scouting.",
      zelle: (z) => (z.stufe >= 2 && z.belastung != null ? <WertKaestchen wert={z.belastung} skala="fest" grenzen={BELASTUNG_GRENZEN_7} wenigerIstBesser feldName="weniger ist besser" tip="Erschöpfung: weniger ist besser" text={Math.round(z.belastung)} /> : verdeckt()),
    },
    e20: {
      key: "e20", titel: "", breite: `minmax(${W(40)},6fr)`,
      kopf: <span className="e20">{dNamen.map((d, i) => <span key={i} className={`ac${dAchse[i]}${sort.key === `e${i}` ? " so" : ""}${filter.disziplin === i ? " gew" : ""}`} title={d.name} onClick={(e) => { e.stopPropagation(); klickSort(`e${i}`); }} role="button">{d.kuerzel}{sort.key === `e${i}` ? (sort.richtung === "ab" ? "▼" : "▲") : ""}</span>)}</span>,
      zelle: (z) => <span className="e20">{z.d.map((v, i) => <span key={i} className="zl">{nebelZelle(v, z, filter.disziplin === i, spalteDisziplin(disziplinen[i]!.id), { feld: "d", index: i })}</span>)}</span>,
    },
    a12: {
      key: "a12", titel: "", breite: `minmax(${W(30)},5fr)`,
      kopf: <span className="a12">{ATTRIBUT_SPALTEN.map((a, i) => <span key={a.key} className={`ac${a.achse}${sort.key === `a${i}` ? " so" : ""}`} title={kuerzelTitel(a.kuerzel, a.name)} onClick={(e) => { e.stopPropagation(); klickSort(`a${i}`); }} role="button"><KuerzelHover kuerzel={a.kuerzel} />{sort.key === `a${i}` ? (sort.richtung === "ab" ? "▼" : "▲") : ""}</span>)}</span>,
      zelle: (z) => <span className="a12">{z.at.map((v, i) => <span key={i} className="zl">{nebelZelle(v, z, false, spalteAttribut(ATTRIBUT_SPALTEN[i]!.key), { feld: "at", index: i })}</span>)}</span>,
    },
    kauf: { key: "kauf", titel: "Kaufpreis", breite: W(5), rechts: true, tip: "Gezahlte Ablöse. Öffentlich (Transfer-Historie).", zelle: (z) => (z.kauf ? <span className="t">{de(z.kauf)}</span> : <span className="spm-zu">–</span>) },
    wert: {
      key: "wert", titel: "Wertänderung", breite: W(5.8), rechts: true,
      tip: "Änderung gegenüber dem Marktwert. Nur eigene Spieler, fremde zeigen –.",
      zelle: (z) => {
        if (z.wertAenderung == null) return <span className="spm-zu">–</span>;
        const d = formatMwVkDifferenz(z.wertAenderung);
        if (!d.delta) return <b className="t">{VZ(z.wertAenderung)}</b>;
        return <b className={`t ${z.wertAenderung > 0 ? "plus" : "minus"}`}>{d.delta}</b>;
      },
    },
    dem: { key: "dem", titel: "Forderung", breite: W(6.2), rechts: true, tip: "Gehaltsforderung je Saison bei einem neuen Vertrag", zelle: (z) => (z.stufe >= 2 || z.frei ? (z.forderung != null ? <span className="t">{de(z.forderung)}</span> : <span className="spm-zu">–</span>) : verdeckt()) },
    vform: { key: "vform", titel: "Vertragsform", breite: W(7), tip: "Verlauf des Gehalts über die Laufzeit", zelle: (z) => (z.frei ? <span className="spm-zu">–</span> : z.stufe >= 2 ? <span>{({ front_loaded: "vorne hoch", back_loaded: "hinten hoch", balanced: "gleichmäßig" } as Record<string, string>)[z.vertragsform ?? "balanced"] ?? "gleichmäßig"}</span> : verdeckt()) },
    pl: { key: "pl", titel: "PP je 10 C", breite: W(5), rechts: true, tip: "Preis-Leistung: Player Points je 10 C Marktwert", zelle: (z) => (z.ppJe10 != null ? <b className="t">{de(z.ppJe10, 2)}</b> : <span className="spm-zu">–</span>) },
    werb: { key: "werb", titel: "Werbewert", breite: W(8), tip: "Vermarktbarkeit aus dem Marketing-Modell (nur eigener Kader und gescoutete Spieler)", zelle: (z) => (z.werbewert != null ? <span className="spm-wb"><b className="t">{Math.round(z.werbewert)}</b>{balken(z.werbewert, 100)}</span> : z.frei ? <span className="spm-zu">–</span> : verdeckt()) },
    wgeld: { key: "wgeld", titel: "Werbegeld", breite: W(6), rechts: true, tip: "Werbegeld je Saison; der Spieler-Anteil hebt die Moral", zelle: (z) => (z.werbegeld != null ? <span className="t">{de(z.werbegeld)}</span> : z.frei ? <span className="spm-zu">–</span> : verdeckt()) },
    st: { key: "st", titel: "Stärke", breite: W(5), rechts: true, tip: "Mittel der zwölf Attribute, dieselbe Skala wie das Potenzial (nicht der Gesamtwert). Nur eigener Kader und gescoutete Spieler.", zelle: (z) => (z.staerke != null ? wk(z.staerke, z, "staerke", undefined, "spm-wk-gr", { feld: "st" }) : verdeckt()) },
    pot: { key: "pot", titel: "Potenzial", breite: W(6), rechts: true, tip: "Nur für den eigenen Kader und gescoutete Spieler", zelle: (z) => (z.potenzial != null ? wk(z.potenzial, z, "staerke", undefined, "spm-wk-gr", { feld: "pot" }) : z.frei && z.stufe >= 2 ? <span className="spm-zu">–</span> : verdeckt()) },
    dev: {
      key: "dev", titel: `Entwicklung ${saisonLabel}`, breite: W(9), tip: "Attributpunkte, die der Spieler diese Saison gebucht hat (Training plus Leistung minus Abbau). Nur eigener Kader und gescoutete Spieler.",
      zelle: (z) => (z.frei ? <span className="spm-zu">–</span> : z.entwicklung != null ? <span className="spm-dv"><b className={`t ${z.entwicklung >= 0.5 ? "plus" : z.entwicklung <= -0.5 ? "minus" : "null"}`}>{VZ(z.entwicklung)}</b><small>Attr.-Punkte</small></span> : verdeckt()),
    },
    ziel: {
      key: "ziel", titel: "Trainingsziel", breite: W(8.6), tip: `Ziel-Disziplin des Trainings; Liebling wirkt ×${de(VORLIEBE_FAKTOR_LIEBLING, 2)}, ungeliebt ×${de(VORLIEBE_FAKTOR_UNGELIEBT, 2)}. Verdeckt bis zum Scouting.`,
      zelle: (z) => {
        if (z.frei) return <span className="spm-zu">–</span>;
        if (z.stufe < 2) return verdeckt();
        const i = disziplinen.findIndex((d) => d.id === z.zielId);
        if (i < 0) return <span className="spm-zu" title="Noch kein Ziel gesetzt">kein Ziel</span>;
        return (
          <>
            <DTag index={i} namen={dNamen} achsen={dAchse} />{" "}
            {z.vorliebenAktiv ? (
              z.zielArt > 0 ? <span className="spm-tag g">×{de(VORLIEBE_FAKTOR_LIEBLING, 2)}</span> : z.zielArt < 0 ? <span className="spm-tag w">×{de(VORLIEBE_FAKTOR_UNGELIEBT, 2)}</span> : <span className="spm-tag">×1,00</span>
            ) : null}
          </>
        );
      },
    },
    vor: {
      key: "vor", titel: `Vorlieben ${saisonLabel}`, breite: W(11.6), tip: "Zwei Lieblings-Disziplinen und eine ungeliebte, jede Saison neu. Beobachtet: ein Liebling, gescoutet: alle drei.",
      zelle: (z) => {
        if (z.frei && z.stufe < 2) return <span className="spm-zu">–</span>;
        const v = z.vorlieben;
        if (!z.vorliebenAktiv || !v) return <span className="spm-zu" title="In diesem Spielstand gelten die Trainingsvorlieben noch nicht (ab dem nächsten Saisonwechsel)">–</span>;
        if (z.stufe === 0 || (!v.lieblinge[0] && !v.lieblinge[1] && !v.ungeliebt)) return verdeckt();
        const idx = (id: string | null) => (id ? disziplinen.findIndex((d) => d.id === id) : -1);
        const l0 = idx(v.lieblinge[0]);
        const l1 = idx(v.lieblinge[1]);
        const u = idx(v.ungeliebt);
        return (
          <span className="spm-vl">
            <u className="h">♥</u>
            {l0 >= 0 ? <DTag index={l0} namen={dNamen} achsen={dAchse} /> : null}
            {l1 >= 0 ? <DTag index={l1} namen={dNamen} achsen={dAchse} /> : <span className="spm-zu">?</span>}
            <u className="x">✕</u>
            {u >= 0 ? <span className="unl"><DTag index={u} namen={dNamen} achsen={dAchse} /></span> : <span className="spm-zu">?</span>}
          </span>
        );
      },
    },
  };

  const SATZ: Record<Satz, string[]> = {
    ueber: ["ov", "ax", "best", "pps", "ppe", "eins", "form", "moral", "stat", "mw", "geh", "vt", "traits"],
    leist: ["eins", "pps", "ppbar", "topd", "form", "fv", "moral", "bel", "stat"],
    eig: ["ov", "e20", "pps"],
    geld: ["mw", "kauf", ...(vkWeg ? [] : ["wert"]), "geh", "dem", "vt", "vform", "pl", "werb", "wgeld"],
    train: ["ov", "st", "pot", "dev", "ziel", "vor", "bel", "form", "moral", "stat", "traits"],
    attr: ["ov", "a12", "st", "pot", "pps"],
  };
  // Im Spannen-Spiel ist die Gesamt-Spalte schon die Stärke: keine zweite Stärke-Spalte daneben.
  const spalten = SATZ[satz].filter((k) => !(schmal && k === "traits") && !(spannenSpiel && k === "st" && SATZ[satz].includes("ov"))).map((k) => S[k]!);
  const fest = [
    `calc(1.1 * var(--spu))`,
    `calc(1.2 * var(--spu))`,
    `calc(2.6 * var(--spu))`,
    `minmax(calc(10.5 * var(--spu)),2.1fr)`,
    `calc(4.6 * var(--spu))`,
  ];
  const gitter = [...fest, ...spalten.map((s) => s.breite)].join(" ");

  /* ================================================================== Tabelle */

  const kopfZelle = (key: string, text: ReactNode, tip?: string, rechts?: boolean) => (
    <span key={key} className={`k${sort.key === key ? " so" : ""}${rechts ? " r" : ""}`} title={tip} onClick={() => klickSort(key)} role="columnheader" aria-sort={sort.key === key ? (sort.richtung === "ab" ? "descending" : "ascending") : "none"}>
      {text}
      {sort.key === key ? (sort.richtung === "ab" ? " ▼" : " ▲") : ""}
    </span>
  );

  const tabelle = (
    <div className="spm-tab" data-testid="spieler-tabelle" data-satz={satz} {...tastenListe('[data-testid="spieler-zeile"]', { haupt: true })}>
      <div className="spm-th" style={{ gridTemplateColumns: gitter }} role="row">
        <span />
        {kopfZelle("stern", "★", "Merkliste")}
        <span />
        {kopfZelle("name", "Spieler")}
        {kopfZelle("team", "Team")}
        {spalten.map((s) => (s.kopf ? <span key={s.key + satz} className="k kombi" role="columnheader">{s.kopf}</span> : kopfZelle(s.key, s.titel, s.tip, s.rechts)))}
      </div>
      <div className="spm-tb" ref={koerperRef} style={{ gridTemplateRows: `repeat(${pro}, minmax(0,1fr))` }}>
        {seite.map((z) => {
          const portrait = getPlayerPortraitModel(z.player);
          const logoT = z.team ? getTeamLogoModel(z.team, { variant: "thumb" }) : null;
          const imVgl = vgl.includes(z.id);
          return (
            <div
              key={z.id}
              className={`spm-tr${z.eigen ? " ich" : ""}${z.verletzt ? " verl" : ""}${gewaehlt === z.id ? " is-gewaehlt" : ""}`}
              style={{ gridTemplateColumns: gitter }}
              role="row"
              data-testid="spieler-zeile"
              data-player-id={z.id}
              data-stufe={z.stufe}
              onClick={() => setGewaehlt(z.id)}
              title="Zeile wählen · auf den Namen klicken öffnet das Spielerprofil"
              aria-selected={gewaehlt === z.id}
            >
              <span className="c" onClick={(e) => { e.stopPropagation(); toggleVgl(z.id); }}>
                <i className={`spm-wahl${imVgl ? " an" : ""}`} role="checkbox" aria-checked={imVgl} aria-label={`${z.name} vergleichen`} title="Für den Vergleich wählen (2 bis 4)">✓</i>
              </span>
              <span className="c" onClick={(e) => e.stopPropagation()}>
                <button type="button" className={`spm-stern${z.gemerkt ? " an" : ""}`} aria-pressed={z.gemerkt} aria-label={z.gemerkt ? `${z.name} von der Merkliste nehmen` : `${z.name} merken`} title="Merkliste (je Manager)" onClick={() => merken(z.id)} disabled={!props.setGameState}>
                  ★
                </button>
              </span>
              <span className="c">
                <span className="spm-por">
                  <OptimizedMediaImage src={portrait.thumbSrc ?? portrait.src} alt="" className="" loading="eager" fallback={<b className="ersatz">{portrait.initials}</b>} />
                </span>
              </span>
              <span className="c nm">
                <PassendText as="b">
                  <NamenLink onOpen={() => props.openPlayerDrawerById(z.id, z.roster?.id ?? null)} titel={`${z.name} · Spielerprofil öffnen`} testId="spieler-name">
                    {z.name}
                  </NamenLink>
                </PassendText>
                <small>
                  <KlasseTag klasse={z.klasse} />
                  <RasseTag rasse={z.rasse} />
                </small>
              </span>
              <span className="c">
                {z.team ? (
                  <button type="button" className="spm-tm" title={`${z.team.name}${z.liga ? ` · Liga ${z.liga}` : ""} · Team öffnen`} onClick={(e) => { e.stopPropagation(); props.openTeamProfileById(z.team!.teamId); }}>
                    {logoT?.src ? <OptimizedMediaImage src={logoT.src} alt="" className="" loading="eager" fallback={<></>} /> : null}
                    <span>{z.team.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase()}</span>
                  </button>
                ) : (
                  <span className="spm-tag go">frei</span>
                )}
              </span>
              {spalten.map((s) => (
                <span key={s.key} className={`c${s.rechts ? " r" : ""}`}>
                  {s.zelle(z)}
                </span>
              ))}
            </div>
          );
        })}
        {seite.length === 0 ? (
          <div className="spm-leer" data-testid="spieler-leer">
            Keine Spieler in dieser Auswahl. {aktiveFilter.length ? "Filter links lockern oder zurücksetzen." : "Anderen Umfang oben wählen."}
          </div>
        ) : null}
      </div>
      <div className="spm-fuss">
        <span>
          <b>{gefiltert.length}</b> Spieler · Blatt {blattNr + 1} von {blaetter}
        </span>
        {!nebelAus && sort.key !== "pps" && /^(ov|best|ax\d|e\d+|a\d+|moral|geh|dem|pot|bel|dev|ziel|vor)$/.test(sort.key) ? (
          <span className="spm-tag a">{spannenSpiel ? "Spannen nach ihrer Mitte sortiert · gleiche Mitte nach Name" : "im Nebel nach Stufe sortiert · innerhalb einer Stufe nach Name"}</span>
        ) : null}
        <span className="spm-hin">{zeitraum === "alltime" ? "All-Time: Player Points und Einsätze über alle Saisons" : "PP-Rang gilt für die Liga des Spielers · orange Kante = dein Kader · Klick öffnet das Profil"}</span>
        <span className="sp" />
        <button type="button" disabled={blattNr <= 0} onClick={() => setBlatt(blattNr - 1)}>‹ zurück</button>
        <button type="button" disabled={blattNr >= blaetter - 1} onClick={() => setBlatt(blattNr + 1)}>weiter ›</button>
      </div>
    </div>
  );

  /* ================================================================== Streudiagramm */

  const streuInhalt = (() => {
    const dz = filter.disziplin ?? 9;
    const punkte = gefiltert
      .map((z) => ({ z, h: streuHoehe(z, streuY, dz) }))
      .filter((p): p is { z: SpielerZeile; h: NonNullable<ReturnType<typeof streuHoehe>> } => p.h != null && p.z.mw != null);
    const xMax = Math.max(40, Math.ceil(Math.max(1, ...punkte.map((p) => p.z.mw ?? 0)) / 20) * 20);
    const yMax = Math.max(1, ...punkte.map((p) => p.h.bis));
    // Hochachse an die Daten angepasst (PP Saison auf ein Vielfaches von 4, damit die vier Teilstriche ganze Zahlen tragen; PP je Einsatz auf ganze Zahl), nicht fest bis 10.
    const yTeiler = streuY === "pps" ? Math.max(4, Math.ceil(yMax / 4) * 4) : streuY === "ppe" ? Math.ceil(yMax) : 100;
    const yObergrenze = streuY === "ov" || streuY === "eig" ? Math.max(60, Math.ceil(yMax / 10) * 10) : Math.max(1, yTeiler);
    const med = medianVon(punkte.map((p) => p.h.wert));
    const farbe = (z: SpielerZeile) => `var(--spm-a${({ POW: 0, SPE: 1, MEN: 2, SOC: 3 } as Record<string, number>)[klassenKartenfarbe(z.klasse)?.achse ?? ""] ?? 1})`;
    // Preis-Leistung = Player Points je 10 C Marktwert (z.ppJe10), mindestens vier Einsaetze, unabhaengig von der Hochachse; gezeigt = sortiert.
    const beste = gefiltert
      .filter((z) => z.eins >= 4 && z.ppJe10 != null && z.mw != null && z.mw > 0)
      .sort((a, b) => (b.ppJe10 ?? 0) - (a.ppJe10 ?? 0) || a.name.localeCompare(b.name, "de"))
      .slice(0, 8);
    const top = new Set<string>();
    const gesetzt: Array<{ x: number; y: number }> = [];
    for (const p of [...punkte].sort((a, b) => b.h.wert - a.h.wert)) {
      if (top.size >= 8) break;
      const x = ((p.z.mw ?? 0) / xMax) * 100;
      const y = (p.h.wert / yObergrenze) * 100;
      // Namen nur setzen, wo sie sich nicht ueberdecken (Abstand in Prozent der Flaeche).
      if (gesetzt.some((g) => Math.abs(g.x - x) < 13 && Math.abs(g.y - y) < 4.5)) continue;
      gesetzt.push({ x, y });
      top.add(p.z.id);
    }
    const yFormat = (v: number) => (Number.isInteger(v) || streuY === "ov" || streuY === "eig" ? String(Math.round(v)) : de(v, 1));
    const yName = streuY === "pps" ? "PP Saison" : streuY === "ppe" ? "PP je Einsatz" : streuY === "ov" ? gesamtName : `Eignung ${dNamen[dz]?.name ?? ""}`;
    return (
      <div className="spm-streu" data-testid="spieler-streu">
        <div className="spm-sfl">
          <div className="spm-sfl-in">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={`gx${i}`}>
                <i className="lx" style={{ left: `${i * 25}%` }} />
                <b className="gx" style={{ left: `${i * 25}%` }}>{Math.round((xMax * i) / 4)}</b>
                <i className="ly" style={{ bottom: `${i * 25}%` }} />
                <b className="gy" style={{ bottom: `${i * 25}%` }}>{yFormat((yObergrenze * i) / 4)}</b>
              </span>
            ))}
            <span className="ax" style={{ right: 0, bottom: "-2.5em" }}>Marktwert in C (immer exakt) →</span>
            <span className="ax" style={{ left: 0, top: "-1.6em" }}>↑ {yName}</span>
            {med != null ? <div className="med" style={{ bottom: `${(med / yObergrenze) * 100}%` }}><span>Median {yFormat(med)}</span></div> : null}
            {punkte.map(({ z, h }) => {
              const x = ((z.mw ?? 0) / xMax) * 100;
              if (!h.exakt)
                return (
                  <i key={z.id} className="bd" style={{ left: `${x}%`, bottom: `${(h.von / yObergrenze) * 100}%`, height: `${((h.bis - h.von + 1) / yObergrenze) * 100}%`, color: farbe(z) }} title={z.spannen ? `${z.name}: ${h.von}–${h.bis} (Spanne)` : `${z.name}: ${nebelText(h.wert, z.stufe)} (${NEBEL_STUFE_WORT[z.stufe]})`} onClick={() => props.openPlayerDrawerById(z.id, z.roster?.id ?? null)} />
                );
              return (
                <span key={z.id}>
                  <i className={`pt${z.eigen ? " ich" : ""}${top.has(z.id) ? " top" : ""}`} style={{ left: `${x}%`, bottom: `${(h.wert / yObergrenze) * 100}%`, background: farbe(z) }} title={`${z.name} · MW ${de(z.mw ?? 0)} · ${yName} ${yFormat(h.wert)}`} onClick={() => props.openPlayerDrawerById(z.id, z.roster?.id ?? null)} />
                  {top.has(z.id) ? <em className="nmz" style={{ left: `${x}%`, bottom: `${(h.wert / yObergrenze) * 100}%` }}>{z.name}</em> : null}
                </span>
              );
            })}
          </div>
        </div>
        <aside className="spm-sr">
          <h4>Hochachse</h4>
          <div className="spm-chips">
            {([["pps", "PP Saison"], ["ppe", "PP je Einsatz"], ["ov", gesamtName], ["eig", "Eignung"]] as Array<[StreuAchse, string]>).map(([k, t]) => (
              <button key={k} type="button" className={streuY === k ? "an" : undefined} aria-pressed={streuY === k} onClick={() => setStreuY(k)}>{t}</button>
            ))}
          </div>
          {streuY === "eig" ? <small className="spm-hin">Disziplin links im Filter wählen (jetzt: {dNamen[dz]?.name}).</small> : null}
          <h4>Bestes Preis-Leistungs-Verhältnis</h4>
          <small className="spm-hin">Player Points je 10 C Marktwert, mindestens vier Einsätze.</small>
          {beste.map((z, i) => (
            <div key={z.id} className="pl" onClick={() => props.openPlayerDrawerById(z.id, z.roster?.id ?? null)}>
              <span>{i + 1}</span>
              <span className="spm-por kl">
                <OptimizedMediaImage src={getPlayerPortraitModel(z.player).thumbSrc ?? getPlayerPortraitModel(z.player).src} alt="" className="" loading="eager" fallback={<b className="ersatz">{getPlayerPortraitModel(z.player).initials}</b>} />
              </span>
              <span><b>{z.name}</b><small><KlassenFarbTag className={z.klasse} mitAchse={false} /> · MW {de(z.mw ?? 0)} C</small></span>
              <strong className="t" title="Player Points je 10 C Marktwert">{de(z.ppJe10 ?? 0, 2)}<small> PP/10 C</small></strong>
            </div>
          ))}
          {beste.length === 0 ? <small className="spm-hin">Keine exakt bekannten Punkte in dieser Auswahl.</small> : null}
          <div className="spm-leg" aria-label="Legende">
            {(["POW", "SPE", "MEN", "SOC"] as const).map((a, i) => (
              <span key={a}><i style={{ background: `var(--spm-a${i})` }} />{a}-Klassen</span>
            ))}
            <span><i className="ich" />dein Kader</span>
            <span><i className="bdl" />{spannenSpiel ? "verdeckt: Spanne" : "im Nebel: Stufe"}</span>
          </div>
          <small className="spm-hin">{punkte.length} Punkte · gestrichelte Balken stehen für verdeckte Werte (über ihre Stufe) · orange Ring = dein Kader</small>
        </aside>
      </div>
    );
  })();

  /* ================================================================== Vergleich */

  type Zelle = { text: ReactNode; von?: number | null; bis?: number | null; sieg?: boolean };
  const siegerIndex = (zs: Zelle[], kleinerIstBesser = false): number | null => {
    if (zs.length < 2 || zs.some((c) => c.von == null || c.bis == null)) return null;
    for (let i = 0; i < zs.length; i += 1) {
      const ok = zs.every((c, j) => (j === i ? true : kleinerIstBesser ? zs[i]!.bis! < c.von! : zs[i]!.von! > c.bis!));
      if (ok) return i;
    }
    return null;
  };
  const vr = (label: string, zs: Zelle[], kleinerIstBesser = false, key?: string) => {
    const s = siegerIndex(zs, kleinerIstBesser);
    return (
      <div key={key ?? label} className="vr" style={{ ["--n" as string]: zs.length } as CSSProperties}>
        <span>{label}</span>
        {zs.map((c, i) => (
          <span key={i} className={s === i ? "sieg" : undefined}>{c.text}</span>
        ))}
      </div>
    );
  };
  const num = (wert: number | null | undefined, z: SpielerZeile, exaktImmer = false, spalte = "", spanne?: { feld: ZeilenFeld; index?: number }): Zelle => {
    if (z.spannen && spanne) {
      const s = zeilenSicht(z, spanne.feld, spanne.index);
      return { text: s.sort == null ? "?" : <b className="w nb">{wk(s.sort, z, spalte, undefined, undefined, spanne)}</b>, von: s.von, bis: s.bis };
    }
    if (wert == null) return { text: "–", von: null, bis: null };
    const farbig = spalte.startsWith("a:") || grenzen[spalte] != null;
    if (exaktImmer || z.stufe >= 2) return { text: farbig ? <b className="w">{wk(wert, z, spalte, Math.round(wert))}</b> : <b className="w">{Math.round(wert)}</b>, von: wert, bis: wert };
    const achsStufe = spanne?.feld === "ax" ? z.achsStufen?.[spanne.index ?? 0] : null;
    if (achsStufe) return { text: <b className="w nb">{wk(wert, z, spalte, undefined, undefined, spanne)}</b>, von: achsStufe.von, bis: achsStufe.bis };
    const breite = z.stufe === 1 ? 5 : 10;
    const { von, bis } = nebelKorb(wert, breite);
    return { text: farbig ? <b className="w nb">{wk(wert, z, spalte, nebelText(wert, z.stufe))}</b> : <b className="w nb">{nebelText(wert, z.stufe)}</b>, von, bis };
  };
  const exaktZahl = (wert: number | null | undefined, nk = 1): Zelle => (wert == null ? { text: "–", von: null, bis: null } : { text: <b className="w">{de(wert, nk)}</b>, von: wert, bis: wert });

  const vergleichInhalt = (
    <div className="spm-vgl" data-testid="spieler-vergleich" role="dialog" aria-modal="true" aria-label="Spieler vergleichen">
      <header className="spm-vgl-kopf">
        <h2>Vergleich</h2>
        <small>Gold nur, wenn der beste Wert feststeht: überschneiden sich zwei {spannenSpiel ? "Spannen" : "Nebel-Stufen"}, gibt es keinen Sieger.</small>
        <span className="sp" />
        <button type="button" onClick={() => setVglOffen(false)}>Schließen ✕</button>
      </header>
      <div className="spm-vgl-in">
        <div className="vr kopfz" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}>
          <span />
          {vglZeilen.map((z) => {
            const p = getPlayerPortraitModel(z.player);
            return (
              <span key={z.id} className="vk" onMouseEnter={() => setNetzHover(z.id)} onMouseLeave={() => setNetzHover(null)}>
                <button type="button" className="raus" aria-label={`${z.name} entfernen`} onClick={() => setVgl((v) => v.filter((x) => x !== z.id))}>✕</button>
                <span className="spm-por gross">
                  <OptimizedMediaImage src={p.previewSrc ?? p.src} alt="" className="" loading="eager" fallback={<b className="ersatz">{p.initials}</b>} />
                </span>
                <h3>{z.name}</h3>
                <span className="zl"><KlasseTag klasse={z.klasse} /><RasseTag rasse={z.rasse} /></span>
                <span className="zl">{z.team?.name ?? "frei"} · {z.spannen ? "als Spanne" : NEBEL_STUFE_WORT[z.stufe]}</span>
              </span>
            );
          })}
        </div>
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Werte</span></div>
        {vr(gesamtName, vglZeilen.map((z) => num(z.ovr, z, false, "ovr", { feld: "ov" })))}
        {ACHSEN_KUERZEL.map((a, i) => vr(a, vglZeilen.map((z) => num(z.ax[i], z, false, ACHSEN_SPALTEN[i]!, { feld: "ax", index: i }))))}
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Disziplinen</span></div>
        {vglOffen && vglZeilen.length >= 2 ? (
          <VergleichNetze gameState={gameState} viewerTeamId={viewerTeamId} zeilen={vglZeilen} disziplinen={disziplinen} hover={netzHover} setHover={setNetzHover} />
        ) : null}
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Attribute</span></div>
        {vglZeilen.some((z) => z.at.some((v) => v != null)) ? (
          ATTRIBUT_SPALTEN.map((a, i) => vr(a.name, vglZeilen.map((z) => num(z.at[i], z, false, spalteAttribut(a.key), { feld: "at", index: i })), false, a.key))
        ) : (
          <div className="vr" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}>
            <span>zwölf Attribute</span>
            <span style={{ gridColumn: "2 / -1" }} className="spm-zu">Attribute fremder Spieler lädt das Spielerprofil erst beim Scouting nach</span>
          </div>
        )}
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Leistung</span></div>
        {vr("PP Saison", vglZeilen.map((z) => exaktZahl(z.eins > 0 ? z.pps : null)))}
        {vr("PP je Einsatz", vglZeilen.map((z) => exaktZahl(z.ppe, 2)))}
        {vr("Einsätze", vglZeilen.map((z) => exaktZahl(z.eins, 0)))}
        {vr("Form", vglZeilen.map((z) => (z.form != null ? { text: <span className="spm-fo"><BcFormPfeil stufe={z.formStufe} /><b className="w">{Math.round(z.form)}</b></span>, von: z.form, bis: z.form } : { text: "–", von: null, bis: null })))}
        {vr("Moral", vglZeilen.map((z) => ({ text: moralZelle(z) })))}
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Vertrag und Geld</span></div>
        {vr("Marktwert", vglZeilen.map((z) => (z.mwSpanne ? { text: <b className="w">{z.mwSpanne}</b>, von: z.mw, bis: z.mw } : exaktZahl(z.mw))))}
        {vr("Gehalt / Saison", vglZeilen.map((z) => ({ text: gehaltZelle(z) })))}
        {vr("Vertrag", vglZeilen.map((z) => ({ text: vertragZelle(z) })))}
        {vr("Zustand", vglZeilen.map((z) => ({ text: zustandZelle(z) })))}
        <div className="vr grp" style={{ ["--n" as string]: vglZeilen.length } as CSSProperties}><span>Training</span></div>
        {vr("Vorlieben", vglZeilen.map((z) => ({ text: S.vor!.zelle(z) })))}
      </div>
      <footer className="spm-vgl-fuss">
        <span>{vglZeilen.length} / 4 gewählt</span>
        <span className="sp" />
        <button type="button" onClick={() => { setVgl([]); setVglOffen(false); }}>Vergleichsauswahl aufheben</button>
      </footer>
    </div>
  );

  /* ================================================================== Seite */

  const chip = (an: boolean, text: ReactNode, onClick: () => void, titel?: string) => (
    <button key={typeof text === "string" ? text : titel} type="button" className={`spm-fc${an ? " an" : ""}`} aria-pressed={an} onClick={onClick} title={titel}>
      {text}
    </button>
  );

  return (
    <div className={`bc spm${spannenSpiel ? " spm--spannen" : ""}`} ref={wurzelRef} data-testid="spieler-modern" data-ansicht={ansicht} data-nebel={nebelAus ? "aus" : "an"}>
      <header className="spm-kopf">
        <span className="spm-dach">Team › {dachText}</span>
        <nav className="spm-reiter" aria-label="Umfang" {...tastenReiter()}>
            {umfangOptionen.map((u) => (
              <button key={u.id} type="button" role="tab" aria-selected={umfang === u.id} className={umfang === u.id ? "is-an" : undefined} data-testid={`spieler-umfang-${u.id}`} onClick={() => { setUmfang(u.id); setBlatt(0); }}>
                {u.text}
                {u.n != null ? <small>{u.n}</small> : null}
              </button>
            ))}
          </nav>
        <div className="spm-kpis" data-testid="spieler-kennzahlen">
            <div><small>In der Auswahl</small><strong className="bc-t">{gefiltert.length}</strong><span>Spieler</span></div>
            <div title="Spieler, deren Werte du exakt siehst: eigener Kader und gescoutete Spieler"><small>Exakt bekannt</small><strong className="bc-t">{exaktN}</strong><span>{nebelAus ? "Nebel aus" : "gescoutet, eigen"}</span></div>
            <div title={mwVerdeckt && spannenSpiel ? "Schnitt der Auswahl. Fremde Spieler zählen mit der Mitte ihrer Spanne." : "Marktwert ist immer exakt sichtbar"}><small>Ø Marktwert</small><strong className="bc-t">{mwSchnitt != null ? de(mwSchnitt) : "–"}</strong><span>C</span></div>
            <div title="Verletzte sind nicht einsetzbar"><small>Verletzt</small><strong className="bc-t">{verletztN}</strong><span>nicht einsetzbar</span></div>
          </div>
      </header>

      <div className={`spm-koerper${filterZu ? " fzu" : ""}`}>
        {!filterZu ? (
          <aside className="spm-filter" data-testid="spieler-filter" aria-label="Filter" {...tastenBereich()}>
            <header>
              <h2>Filter</h2>
              <button type="button" onClick={alleZuruecksetzen}>zurücksetzen</button>
            </header>
            <div className="spm-fin">
              <section>
                <h4>Schnellfilter</h4>
                <div className="ch">{ZUSTAND_FILTER.map(([k, t]) => chip(filter.zustand.has(k), t, () => umschalten("zustand", k)))}</div>
              </section>
              <section>
                <h4>Klasse <small>in Klassenfarbe · POW, SPE, MEN, SOC</small></h4>
                <div className="kli">
                  {klassenListe.map((k) => {
                    const f = klassenKartenfarbe(k);
                    const ik = getClassIconSrc(k);
                    return (
                      <button key={k} type="button" className={filter.klassen.has(k) ? "an" : undefined} style={{ ["--kf" as string]: f?.farbe ?? "var(--bc-leise)" } as CSSProperties} aria-pressed={filter.klassen.has(k)} title={k} onClick={() => umschalten("klassen", k)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {ik ? <img src={ik} alt={k} /> : k.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </section>
              <section>
                <h4>Rasse</h4>
                <div className="rai">
                  {rassenListe.map((r) => {
                    const ik = getRaceIconSrc(r);
                    return (
                      <button key={r} type="button" className={filter.rassen.has(r) ? "an" : undefined} aria-pressed={filter.rassen.has(r)} title={r} onClick={() => umschalten("rassen", r)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {ik ? <img src={ik} alt={r} /> : r.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </section>
              <section>
                <h4>Team <small>oben Liga 1, unten Liga 2</small></h4>
                <div className="tli" style={{ ["--tli-spalten" as string]: Math.max(1, Math.ceil(teamListe.length / 2)) }}>
                  {teamListe.map((t) => {
                    const l = getTeamLogoModel(t, { variant: "thumb" });
                    return (
                      <button key={t.teamId} type="button" className={`${filter.teams.has(t.teamId) ? "an" : ""}${t.teamId === viewerTeamId ? " ich" : ""}`} aria-pressed={filter.teams.has(t.teamId)} title={`${t.name} · ${formatLeagueTierLabel(getLeagueOf(gameState, t.teamId)) ?? ""}`} onClick={() => umschalten("teams", t.teamId)}>
                        {l.src ? <OptimizedMediaImage src={l.src} alt={t.name} className="" loading="eager" fallback={<span>{l.initials}</span>} /> : <span>{l.initials}</span>}
                      </button>
                    );
                  })}
                </div>
              </section>
              <section>
                <h4>Disziplin-Eignung <small>{filter.disziplin == null ? "Disziplin wählen" : dNamen[filter.disziplin]?.name}</small></h4>
                <div className="dli">
                  {dNamen.map((d, i) => (
                    <button key={i} type="button" className={`a${dAchse[i]}${filter.disziplin === i ? " an" : ""}`} aria-pressed={filter.disziplin === i} title={d.name} onClick={() => waehleDisziplin(i)}><DisziplinIkon disciplineId={d.id} label={d.name} size="1.5em" />{d.id ? null : d.kuerzel}</button>
                  ))}
                </div>
                <div className="ch">
                  {[0, 50, 60, 70, 80].map((e) => chip(filter.eignungAb === e && (e === 0 || filter.disziplin != null), e ? `ab ${e}` : "egal", () => setzeFilter({ eignungAb: e, disziplin: e && filter.disziplin == null ? 9 : filter.disziplin })))}
                </div>
              </section>
              <section>
                <h4>Preis <small>Marktwert in C · Balken klicken</small></h4>
                <div className="hist">
                  {MW_KLASSEN.map((k, i) => (
                    <button key={k[2]} type="button" className={filter.mwKlasse === i ? "an" : undefined} aria-pressed={filter.mwKlasse === i} onClick={() => setzeFilter({ mwKlasse: filter.mwKlasse === i ? null : i })}>
                      <b>{mwN[i]}</b>
                      <i style={{ height: `${Math.max(3, Math.round((mwN[i]! / mwMax) * 100))}%` }} />
                    </button>
                  ))}
                </div>
                <div className="histx">{MW_KLASSEN.map((k) => <span key={k[2]}>{k[2]}</span>)}</div>
              </section>
              <section>
                <h4>Vertrag <small>Vertragsende</small></h4>
                <div className="ch">
                  {VERTRAG_KLASSEN.map(([v]) => [v, vertragsKlasseText(v, gameState)] as const).map(([v, t]) => chip(filter.vertrag === v, <>{t} <small>{zaehle("vt", (z) => vertragsKlasse(z.rest) === v)}</small></>, () => setzeFilter({ vertrag: filter.vertrag === v ? null : v }), t))}
                </div>
              </section>
              <section>
                <h4>Attribut <small>Wert ab Schwelle</small></h4>
                <div className="ch">
                  {ATTRIBUT_SCHWELLEN.map(([key, ab], i) => chip(filter.attribute.has(i), `${ATTRIBUT_SPALTEN.find((a) => a.key === key)?.name} ≥ ${ab}`, () => umschalten("attribute", i)))}
                </div>
              </section>
              <span className="sp" />
              <section className="nebelhin" data-testid="spieler-nebelhinweis">
                <span>
                  {nebelAus ? (
                    <><b>Nebel ist ausgeschaltet</b> (Einstellung): alle Werte exakt.</>
                  ) : spannenSpiel ? (
                    <><b>Scouting:</b> eigene Spieler exakt, fremde als Spanne wie im Profil. Sortiert und gefiltert wird nach der Mitte der Spanne{mwVerdeckt ? " (Marktwert: nach dem unteren Wert)" : ""}. <b>{mwVerdeckt ? "PP, Form, Verletzung, Vertragsende" : "Marktwert, PP, Form, Verletzung, Vertragsende"}</b> sieht jeder{mwVerdeckt ? ", den Marktwert Fremder nur als Spanne" : ""}.</>
                  ) : (
                    <><b>Nebel:</b> unbekannt 10er-, beobachtet 5er-Stufe, gescoutet exakt. Sortiert und gefiltert wird nach der Stufe. <b>{mwVerdeckt ? "PP, Form, Verletzung, Vertragsende" : "Marktwert, PP, Form, Verletzung, Vertragsende"}</b> sieht jeder{mwVerdeckt ? ", den Marktwert Fremder nur als Spanne (sortiert und gefiltert wird nach dem unteren Wert)" : ""}.</>
                  )}
                </span>
              </section>
            </div>
          </aside>
        ) : null}

        <section className="spm-liste">
          <div className="spm-fl">
            <button type="button" className="spm-knopf" onClick={() => setFilterZu((v) => !v)} aria-pressed={!filterZu} title="Filter ein- oder ausblenden" data-testid="spieler-filter-knopf">
              ☰{filterZu ? " Filter" : ""}
            </button>
            <input
              className="spm-such"
              placeholder="Name, Klasse, Rasse oder Team"
              aria-label="Spieler suchen"
              value={filter.such}
              onChange={(e) => setzeFilter({ such: e.target.value })}
              data-testid="spieler-suche"
            />
            <span className="spm-seg" title="Zeitraum der Leistungswerte">
              {([["saison", saisonLabel], ["alltime", "All-Time"]] as const).map(([k, t]) => (
                <button key={k} type="button" className={zeitraum === k ? "an" : undefined} aria-pressed={zeitraum === k} onClick={() => setZeitraum(k)}>{t}</button>
              ))}
            </span>
            <span className="spm-gk">Spalten</span>
            {SAETZE.map(([k, t]) => chip(satz === k && ansicht === "liste", t, () => { setSatz(k); setAnsicht("liste"); if (/^e\d+$/.test(sort.key) && k !== "eig") setSort({ key: "pps", richtung: "ab" }); setBlatt(0); }))}
            <span title="Farben der Zahlen: POW, SPE, MEN und SOC verglichen mit deiner Liga, die übrigen mit allen Spielern im Spiel. Attribute: feste Grenzen 0 bis 100."><SkalaSchild skala="absolut" name={ligaAchsen.pow ? "Absolut · POW bis SOC Liga" : undefined} /></span>
            <span className="sp" />
            <span className="spm-seg">
              <button type="button" className={ansicht !== "streu" ? "an" : undefined} aria-pressed={ansicht !== "streu"} onClick={() => setAnsicht("liste")}>Tabelle</button>
              <button type="button" className={ansicht === "streu" ? "an" : undefined} aria-pressed={ansicht === "streu"} onClick={() => setAnsicht("streu")} data-testid="spieler-streu-knopf">Streudiagramm</button>
            </span>
            <button type="button" className={`spm-knopf${vgl.length >= 2 ? " haupt" : ""}`} disabled={vgl.length < 2} onClick={() => setVglOffen(true)} data-testid="spieler-vergleichen">
              Vergleichen {vgl.length} / 4
            </button>
          </div>
          <div className="spm-fl">
            <span className="spm-gk">Aktive Filter</span>
            {aktiveFilter.length ? (
              aktiveFilter.map((a) => (
                <button key={a.id} type="button" className="spm-akt" onClick={a.weg} title="Filter entfernen">{a.text} ✕</button>
              ))
            ) : (
              <span className="spm-hin">keine · links wählen oder oben suchen</span>
            )}
            <span className="sp" />
            {vgl.length ? <button type="button" className="spm-akt" onClick={() => setVgl([])}>Vergleichsauswahl aufheben ✕</button> : null}
          </div>
          {ansicht === "streu" ? streuInhalt : tabelle}
        </section>
      </div>

      {vglOffen && vglZeilen.length >= 2 ? (
        <>
          <div className="spm-schleier" onClick={() => setVglOffen(false)} aria-hidden="true" />
          {vergleichInhalt}
        </>
      ) : null}
    </div>
  );
}
