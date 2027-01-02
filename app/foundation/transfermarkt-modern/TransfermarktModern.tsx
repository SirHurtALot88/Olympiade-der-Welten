"use client";

import { SpielerHintergrund } from "@/app/foundation/shared/SpielerHintergrund";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { Fragment, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { laufenderSpieltag, vereinslosSofortFensterLage } from "@/lib/market/vereinslos-sofort-lage";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import {
  baueLigaStaerken,
  bereiteTeamVor,
  rangGegenLiga,
  wirkungMitKandidat,
  wirkungOhneSpieler,
  type RangWirkung,
  type StaerkeSpieler,
} from "@/lib/market/transfermarkt-kaderstaerke";
import {
  baueSpielerSicht,
  bauWege,
  erwartetePp,
  erwartetePpSpanne,
  MARKT_ACHSEN,
  sortiereNachSicht,
  type MarktAchse,
  type SpielerSicht,
} from "@/lib/market/transfermarkt-sicht";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";
import { getTransfermarktPortraitModel } from "@/lib/market/transfermarkt-lab";
import { besteEignungMitPp } from "@/lib/market/verhandlung-eignung";

import { istGrosseDisziplin } from "@/lib/resolve/drei-punkte";
import { KuerzelHover } from "@/components/ui/GameTerm";
import { bedarfUrteil, schnittVorkommen, sortiereDisziplinen, slotsKurz, spielplanKurz, spielplanLang, type StaerkeSortModus } from "@/lib/market/transfermarkt-disziplin-bedarf";
import { erfuelltFitSchwelle, FIT_AUS, fitSortWert, istFitSichtbar, naechsteFitSchwelle, zaehleFitAusgeblendet } from "@/lib/market/transfermarkt-fit";

import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { baueTransferChronik } from "@/lib/foundation/transfer-chronik";
import { BcIcon, BcReiter, BcReiterKachel, BcReiterZeile } from "@/components/foundation/broadcast";
import { KennzahlHover } from "@/components/foundation/broadcast/Kennzahl";
import { achseDerDisziplin, ACHSEN_FARBE_HEX, DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import VerlaengerungsTischHost from "@/app/foundation/transfermarkt-modern/VerlaengerungsTischHost";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { ENTWICKLUNGS_ALTER_MAX, entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import WeitereFilterPanel, { GeschlechtChips } from "./WeitereFilterPanel";
import { BEKANNT_FILTER_TEXT, BekanntBlock, BekanntZeichen, useKaderBekannte } from "@/app/foundation/shared/KaderBekannte";
import { vertragsEndeFarbe } from "@/app/foundation/shared/VertragsEnde";
import {
  erfuelltFilter,
  LEERE_FILTER,
  mindestAchsenZahlLabel,
  naechsteMindestNote,
  zaehleAktiveFilter,
  type WeitereFilter,
} from "@/lib/market/transfermarkt-weitere-filter";
import { nameKlickAuswahlUndProfil } from "@/app/foundation/shared/klickregel";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { LeidenMarken } from "@/components/foundation/leiden";
import { KasseBlock, MeinKaderListe, WirkungAufKader } from "@/app/foundation/shared/MeinKaderPanel";
import { baueKasseMarkt, kandidatSpanne, type EigenerSpieler, type KandidatEintrag, type KasseAnsicht } from "@/app/foundation/shared/mein-kader-daten";
import { filterSchluessel, useGemerkterFilter } from "@/app/foundation/shared/filter-gedaechtnis";
import type { Bekannter } from "@/lib/beziehungen/kader-bekannte";
import { usePortraetVorschau, type VorschauDaten } from "@/app/foundation/shared/PortraetVorschau";
import SpaltenGriff from "@/app/foundation/shared/SpaltenGriff";
import { einpassen, gridVorlage, mindestBreiteU, useSpaltenLayout, type SpaltenDef } from "@/app/foundation/shared/spalten-layout";
import { GrossesProfil } from "@/app/foundation/shared/GrossesProfil";
import { brauchtKlubVerhandlung, KlubVerhandlung } from "@/app/foundation/transfermarkt-modern/KlubVerhandlung";
import type { AngebotWeg } from "@/app/foundation/spielerprofil/TabVertrag";
import { LigaVergleichTafel } from "@/app/foundation/shared/LigaVergleichTafel";
import { baueLigaVergleich } from "@/lib/market/liga-vergleich";
import { FitZelle } from "@/app/foundation/shared/FitMarke";
import KaderAnsichten from "./KaderAnsichten";
import { abloeseFuerKauf, forderungAnzeige, marktKaufEinstieg, teamAnzeige, vertragAnzeige } from "./tm-team";
import GeldFreigabeTafel, { type GeldZiel } from "./GeldFreigabeTafel";
import type { AngleichPlan, KaufPruefung } from "@/lib/market/transfermarkt-geld-freigabe";
import VergleichDialog from "./VergleichDialog";
import { anzeigeText, potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { TalentReifeHinweis } from "@/app/foundation/shared/TalentReifeHinweis";
import { potenzialFarbKlasse } from "@/lib/scouting/potenzial-farbe";
import VerhandlungsTisch from "./VerhandlungsTisch";
import { postJson, schreibKontext, useMarktFeed } from "./tm-daten";
import VormerkListe from "./VormerkListe";
import MuedeKasten from "./MuedeKasten";
import "./markt-skizze.css";
import { baueMuedeVorschau, heutigeErschoepfung } from "@/lib/market/transfermarkt-muede-vorschau";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { KonkurrenzKasten } from "@/app/foundation/shared/KonkurrenzKasten";
import { konkurrenzVormerkung, type Konkurrenz } from "@/lib/market/konkurrenz";
import { naechstesVerkaufsFenster, transferImmerAktiv, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";
import { pronomen } from "@/lib/text/pronomen";
import { ZUGESAGT_ANDERSWO_GRUND, zusageWannSatz, type ZusageVertrag } from "@/lib/market/kauf-zusage";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import { useWunschGehaelter, type MarktZeileMitWunsch } from "./wunsch-gehalt";
import { betragC, begrenze, de, gehaltSpanneText, jeSpieltag, mwSortWert, mwSpanneText, mwVerschleiert, rangText } from "./tm-format";
import type { TransfermarktModernProps } from "./tm-typen";
import "./transfermarkt-modern.css";
import { WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { spalteDisziplin, stufeFuer } from "@/lib/foundation/stufen-farbe";
import { bereichFarbTip } from "@/lib/foundation/bereich-relativ";
import { PassendText } from "@/components/foundation/PassendText";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { tastenBereich, tastenListe, tastenReiter } from "@/lib/foundation/tastatur-fenster";
import { bisEinschlText, laufzeitAuswahlText, neuerVertragEndSaison } from "@/lib/contracts/vertragsende";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { verletztHinweis } from "@/lib/verletzung/verletzungs-anzeige";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { leseUnterzustand, useHistorienUnterzustand } from "@/lib/foundation/history-unterzustand";
import { leseMarktReiterWunsch, vergissMarktReiterWunsch } from "@/lib/foundation/markt-ansicht-wunsch";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type { TransfermarktModernProps } from "./tm-typen";

type Ansicht = "markt" | "verkauf" | "vertraege" | "vorgemerkt" | "draft";
/** Land-Knopf unter „Wird angeboten“: Klubs ohne Land sind unsere Liga. */
const UNSERE_LIGA = "liga";
function passtZumAngebotsLand(info: { land: { name: string } | null }, wahl: string) {
  if (!wahl) return true;
  return wahl === UNSERE_LIGA ? info.land == null : info.land?.name === wahl;
}

type SortKey = "eignung" | "hebt" | "abloese" | "schnaeppchen" | "gehalt" | "potenzial" | "value" | "pow" | "spe" | "men" | "soc" | "fit" | "marketability" | "name" | "alter" | "team" | "vertrag";
type Zeile = { item: TransfermarktFreeAgentItem; sicht: SpielerSicht };

/** Zeilen je Blatt, solange die Höhe der Liste noch nicht gemessen ist. */
const SEITE_START = 9;
/** Niedrigste Zeilenhöhe der Liste (in u); daraus folgt, wie viele Zeilen auf ein Blatt passen (kein Rollen in der Liste). */
const ZEILE_MIN_U = 4.8;
const SORT_LABEL: Record<SortKey, string> = {
  eignung: "Eignung",
  hebt: "Rang-Wirkung",
  abloese: "Zu zahlen",
  schnaeppchen: "Schnäppchen",
  gehalt: "Gehalt",
  potenzial: "Potenzial",
  value: "Wert/Gehalt",
  pow: "POW",
  spe: "SPE",
  men: "MEN",
  soc: "SOC",
  fit: "Fit",
  marketability: "Marketability",
  name: "Name",
  alter: "Alter",
  team: "Team",
  vertrag: "Vertrag",
};
/** Sortierungen im Filter-Fenster; Name, Klub, Alter, Disziplin, Passt, Ablöse, Gehalt und Vertrag sortiert man auch über die Spaltenköpfe. */
const SORT_KNOEPFE: SortKey[] = ["eignung", "hebt", "abloese", "schnaeppchen", "gehalt", "alter", "potenzial", "value", "fit", "marketability", "pow", "spe", "men", "soc"];
const ACHSEN_LABEL: Record<MarktAchse, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
const DISZIPLINEN = [...DISZIPLINEN_GEORDNET] as string[];
/** Sortierung der Kaderstärke-Liste: Wichtigkeit, Reihenfolge im Spielplan (Chris, 19.11.) oder feste Standardreihenfolge (Standard seit 19.12., Chris). */
type StaerkeSort = StaerkeSortModus;
const STAERKE_SORTEN: Array<{ id: StaerkeSort; text: string; titel: string }> = [
  { id: "liste", text: "Standard", titel: "Feste Standardreihenfolge nach Achsen (POW, SPE, MEN, SOC), wie überall in der App" },
  { id: "wichtigkeit", text: "Wichtigkeit", titel: "Wichtigste zuerst (Auftritte × Slots)" },
  { id: "spielplan", text: "Spielplan", titel: "In der Reihenfolge, in der die Disziplinen in dieser Saison drankommen" },
  { id: "staerke", text: "Stärke", titel: "Nach Kaderstärke, die schwächsten zuerst. Nochmal klicken dreht die Richtung." },
  { id: "rang", text: "Rang", titel: "Nach Liga-Rang, die schlechtesten zuerst. Nochmal klicken dreht die Richtung." },
];
/** Mehr als 6 Einsatz-Slots je Disziplin gibt es nicht; 6 = Balken voll. */

/** Spalten der Markt-Liste (Skizze 02.01.; Breiten in u), per Ziehen anpassbar und je Benutzer gespeichert (Chris 19.11.). */
export const TM_SPALTEN: SpaltenDef[] = [
  { id: "por", standard: 4.2, min: 1.6, max: 9, zeilenAb: 2.7 },
  { id: "nm", standard: 10, min: 8.4, max: 24, flex: true },
  { id: "alt", standard: 2.8, min: 2.4, max: 6 },
  { id: "eg", standard: 9, min: 8, max: 20 },
  { id: "ax", standard: 13.2, min: 11.6, max: 20 },
  { id: "fit", standard: 3.4, min: 2.7, max: 8 },
  { id: "abl", standard: 6, min: 3.8, max: 11 },
  { id: "geh", standard: 5, min: 3.9, max: 10 },
  { id: "vt", standard: 3.4, min: 3.1, max: 8 },
  { id: "stern", standard: 2.4, min: 2.4, max: 3, fest: true },
];
/** Bildstufen zum Anklicken (Chris 22.12.), Porträtbreite in u, „Mittel“ ist Standard; dazwischen geht es per Ziehen am Spaltengriff. */
export const TM_BILDSTUFEN = [
  { id: "klein", text: "Klein", u: 2.7 },
  { id: "mittel", text: "Mittel", u: 4.2 },
  { id: "gross", text: "Groß", u: 6.2 },
] as const;
/** Größere Bilder nehmen zuerst der Namensspalte Platz (Klasse und Weg brechen dann um), damit keine Spalte wegfällt. */
export function breitenMitBild(breiten: Record<string, number>, defs: SpaltenDef[]): Record<string, number> {
  const por = defs.find((d) => d.id === "por");
  const nm = defs.find((d) => d.id === "nm");
  const ab = por?.zeilenAb ?? por?.standard;
  if (!por || !nm || ab == null || breiten.por <= ab || breiten.nm !== nm.standard) return breiten;
  return { ...breiten, nm: Math.max(nm.min, Math.round((nm.standard - (breiten.por - ab)) * 100) / 100) };
}
/** Reicht der Platz nicht, geben diese Spalten der Reihe nach nach, damit „Vertrag“ und „Merken“ rechts nicht abgeschnitten werden. */
const TM_EINPASSEN = [
  { id: "eg", boden: 8 },
  { id: "ax", boden: 11.6 },
  { id: "nm", boden: 8.4 },
  { id: "geh", boden: 3.9 },
  { id: "abl", boden: 3.8 },
  { id: "por", boden: 2.7 },
] as const;

function rangGegenLigaFuer(staerken: Record<string, Record<string, number>>, teamId: string, disziplinId: string): number {
  return rangGegenLiga(staerken, teamId, disziplinId, staerken[teamId]?.[disziplinId] ?? 20);
}

function bildUrlVon(item: TransfermarktFreeAgentItem): string | null {
  return getTransfermarktPortraitModel(item).src;
}

function eignungText(sicht: SpielerSicht, disziplinId: string): string {
  const wert = sicht.disziplinen[disziplinId];
  return wert ? wert.text : "—";
}

function vorschauDaten(it: TransfermarktFreeAgentItem, sicht: SpielerSicht, bild: string | null, grenzen: Readonly<Record<string, readonly number[]>> | undefined): VorschauDaten {
  return {
    bild,
    name: it.name,
    klasse: it.className,
    rasse: it.race,
    achsen: MARKT_ACHSEN.map((a) => {
      const s = sicht.achsen[a];
      const farbe = grenzen?.[a] ? stufeFuer({ wert: s.summe, skala: "liga", grenzen: grenzen[a] })?.farbe : null;
      return { label: ACHSEN_LABEL[a], anzeige: s.anzeige, exakt: s.exakt, stufe: farbe ? `sf-${farbe}` : "" };
    }),
  };
}

function Stern({ an, onClick, titel }: { an: boolean; onClick: () => void; titel: string }) {
  return (
    <button type="button" className={`st${an ? " an" : ""}`} title={titel} aria-label={titel} aria-pressed={an} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      ★
    </button>
  );
}

function RangAnzeige({ w }: { w: RangWirkung }) {
  const klasse = w.nachherBest < w.vorher ? "auf" : w.nachherSchlecht > w.vorher ? "ab" : "gl";
  return (
    <span className="rg t" title="Kaderrang in der Liga: heute → mit dem Zugang">
      <s>{w.vorher}.</s>
      <u>→</u>
      <b className={klasse}>{rangText(w.nachherBest, w.nachherSchlecht)}</b>
    </span>
  );
}

type KaufVormerkAntwort = {
  success?: boolean;
  error?: string;
  regelAktiv?: boolean;
  fensterZurMitteOffen?: boolean;
  mittelFensterLiegtVoraus?: boolean;
  /** Fenster, das eine Vormerkung jetzt ausführen würde (Stempel transferMitte / transferWechsel). */
  naechstesFenster?: "mitte" | "wechsel" | null;
  vormerkungen?: Array<{ playerId: string; zusage?: unknown; bestaetigung?: "offen" }>;
  /** ABSCHLUSS_BESTAETIGUNG: nach der Einigung kommt noch „Akzeptieren“ oder „Abbrechen“. */
  abschlussRegel?: boolean;
  /** KAUF_ZUSAGE: verhandeln geht auch ohne offenes Fenster; `zusageFenster` sagt, wann er dann kommt. */
  zusageFenster?: { fenster: "mitte" | "wechsel"; nachSpieltag: number | null } | null;
  anderswoZugesagt?: string[];
};

const KAUF_VORMERK_GRUND: Record<string, string> = {
  regel_aus: "Vorab planen ist in diesem Spielstand nicht eingeschaltet.",
  fenster_offen_direkt_kaufen: "Das Fenster ist offen: Du kannst direkt verhandeln.",
  kein_kauffenster_mehr_in_dieser_saison: "In dieser Saison kommt kein Kauffenster mehr. Gekauft wird wieder zum Saisonstart.",
  spieler_nicht_frei: "Der Spieler ist nicht mehr frei.",
  schon_vorgemerkt: "Der Spieler ist schon eingeplant.",
  unverkaeuflich: "Unverkäuflich: Project Suicide gibt Nula nie her.",
  player_sold_this_season_unavailable: "Der Spieler ist nach dem Abgang noch gesperrt, bis das Fenster der nächsten Saison offen ist.",
  budget_reicht_nicht: "Das Budget reicht nicht: Preis von heute, abzüglich dessen, was für andere Zusagen und Pläne schon reserviert ist.",
  [ZUGESAGT_ANDERSWO_GRUND]: "Er hat sich schon mit einem anderen Klub geeinigt.",
};

/** Das Gehalt zum Wunschvertrag ist noch unterwegs (`useWunschGehaelter`). */
function gehaltOffen(item: TransfermarktFreeAgentItem) {
  return Boolean((item as MarktZeileMitWunsch).gehaltOffen);
}

/** Unter dem Gehalt im Kasten: weichen die Vertragsjahre ab (vorne oder hinten schwer), stehen beide Zahlen da. */
function gehaltZeile(item: TransfermarktFreeAgentItem, gameState: GameState | null) {
  if (gehaltOffen(item)) return "wird berechnet";
  if (item.gehaltSpanne) return "C je Saison · genau nach dem Pick";
  const wunsch = (item as MarktZeileMitWunsch).wunsch;
  if (wunsch && Math.abs(wunsch.erstesJahr - wunsch.jeSaison) >= 0.05) return `1. Saison · Ø ${de(wunsch.jeSaison, 1)} C ${bisEinschlText(neuerVertragEndSaison(gameState, wunsch.laufzeit))}`;
  return `je Saison · ${de(jeSpieltag(item.salary) ?? 0, 2)} C je Spieltag`;
}

function wunschHinweis(item: TransfermarktFreeAgentItem, gameState: GameState | null) {
  const wunsch = (item as MarktZeileMitWunsch).wunsch;
  if (!wunsch) return undefined;
  return `Wunschvertrag: ${laufzeitAuswahlText(gameState, wunsch.laufzeit)}, je Saison ${wunsch.plan.map((wert) => de(wert, 1)).join(" / ")} C. So wird gebucht, wenn du nichts änderst.`;
}

export default function TransfermarktModern(props: TransfermarktModernProps) {
  const {
    defaultSaveId,
    defaultSeasonId,
    teams,
    rosterRows = [],
    manageableTeamIds = [],
    source = "sqlite",
    transferWindow,
  } = props;
  // Das aktive Team (`activeManagerTeamId`) reicht die Shell als `defaultTeamId`; nie „das erste Team“ (Mehrspieler).
  const teamId = props.defaultTeamId ?? manageableTeamIds[0] ?? "";
  const team = teams.find((t) => t.teamId === teamId) ?? null;
  const darfVerwalten = Boolean(teamId && manageableTeamIds.includes(teamId));
  const controlMode = props.teamControlModesByTeamId?.[teamId] ?? null;
  // Vormerkungen (samt Kasse) gibt der Server nur fuer selbst gefuehrte Teams heraus; bei KI-Teams gar nicht erst fragen (403).
  const darfVormerkungenLesen = darfVerwalten && controlMode !== "ai" && controlMode !== "passive";

  // KAUF VORMERKEN (Chris 18.12., Stempel transferMitte): Ist kein Kauffenster offen, merkt man einen freien Spieler fuer die Saisonmitte vor.
  // Kein Sofort-Kauf: bezahlt wird erst im Fenster, zum Preis dieses Zeitpunkts mit den Standard-Konditionen.
  const [kaufVormerk, setKaufVormerk] = useState<KaufVormerkAntwort | null>(null);
  const [kaufVormerkFehler, setKaufVormerkFehler] = useState<string | null>(null);
  /** Zahl der festen Zusagen (Plakette am Reiter „Zugesagt“), von der Liste gemeldet. */
  const [vormerkAnzahl, setVormerkAnzahl] = useState(0);
  async function zaehleVormerkungen() {
    try {
      const { daten } = await postJson<{ zeilen?: { gruppe?: string }[] }>(
        "/api/transfermarkt/vormerkungen",
        schreibKontext({ saveId: defaultSaveId, teamId, aktion: "lesen", source }, { teamId, controlMode, roomContext: props.roomContext }),
      );
      setVormerkAnzahl(daten.zeilen?.filter((z) => z.gruppe === "zugesagt").length ?? 0);
    } catch {
      // Ohne Zahl bleibt die Plakette weg.
    }
  }
  /** Gibt bei Fehlschlag den Anzeigetext zurück, sonst `null`. */
  async function ladeKaufVormerkung(aktion: "lesen" | "vormerken" | "zuruecknehmen", playerId?: string, vertrag?: ZusageVertrag, wann?: "sofort" | "fenster"): Promise<string | null> {
    try {
      const { daten } = await postJson<KaufVormerkAntwort>(
        "/api/transfermarkt/buy-vormerken",
        schreibKontext(
          { saveId: defaultSaveId, teamId, playerId, aktion, source, ...(vertrag ? { vertrag } : {}), ...(wann ? { wann } : {}) },
          { teamId, controlMode, roomContext: props.roomContext },
        ),
      );
      setKaufVormerk(daten);
      void zaehleVormerkungen();
      const meldung = aktion !== "lesen" && daten.success === false ? (KAUF_VORMERK_GRUND[daten.error ?? ""] ?? (vertrag ? marktGrundText(daten.error) ?? "Die Einigung hat nicht geklappt." : "Das Einplanen hat nicht geklappt.")) : null;
      setKaufVormerkFehler(meldung);
      return meldung;
    } catch {
      setKaufVormerkFehler("Das Einplanen hat nicht geklappt.");
      return "Das Einplanen hat nicht geklappt.";
    }
  }
  useEffect(() => {
    if (source !== "sqlite" || !defaultSaveId || defaultSaveId === "loading-save" || !teamId || !darfVormerkungenLesen) {
      setKaufVormerk(null);
      setVormerkAnzahl(0);
      return;
    }
    void ladeKaufVormerkung("lesen");
    void zaehleVormerkungen();
  }, [defaultSaveId, teamId, source, transferWindow?.canBuy, darfVormerkungenLesen]); // eslint-disable-line react-hooks/exhaustive-deps

  const nebelAus = props.nebelAus === true;
  // Die Seite füllt den Rest des Fensters: Höhe = Fensterhöhe minus Abstand von oben minus Rand (der Rahmen kann
  // wachsen). Gemessen statt geraten, damit nichts scrollt (2560x1440, 1920x1080, 1710x1112).
  const wurzelRef = useRef<HTMLDivElement | null>(null);
  const [hoehe, setHoehe] = useState<number | null>(null);
  useLayoutEffect(() => {
    function messen() {
      const el = wurzelRef.current;
      if (!el) return;
      const oben = el.getBoundingClientRect().top + window.scrollY;
      // Alles unter der Seite (Innenabstand des Panels, Fußabstand der Shell) zählt mit, sonst scrollt die Seite um genau diese Summe (23.11.: 36 px bei 1920 x 1080).
      let darunter = 0;
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const cs = window.getComputedStyle(p);
        darunter += (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.marginBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      }
      setHoehe(Math.max(420, Math.floor(window.innerHeight - oben - Math.max(8, darunter))));
    }
    messen();
    window.addEventListener("resize", messen);
    const t = window.setTimeout(messen, 600);
    // Balken über dem Rahmen (Draft-Hinweis) erscheinen erst nach dem Laden und schieben die Seite nach unten.
    const beobachter = typeof ResizeObserver === "function" ? new ResizeObserver(messen) : null;
    beobachter?.observe(document.body);
    return () => {
      window.removeEventListener("resize", messen);
      window.clearTimeout(t);
      beobachter?.disconnect();
    };
  }, []);
  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("tm:ansicht", () => leseMarktReiterWunsch() ?? "markt");
  useEffect(() => vergissMarktReiterWunsch(), []);
  // Filter bleiben beim Reiterwechsel stehen (Chris 21.11.): je Spielstand im sessionStorage, siehe `filter-gedaechtnis.ts`.
  const fk = (feld: string) => filterSchluessel("markt", defaultSaveId, feld, teamId);
  const [disziplin, setDisziplin] = useGemerkterFilter<string>(fk("disziplin"), "hockey");
  const [suche, setSuche] = useGemerkterFilter(fk("suche"), "");
  const verzoegerteSuche = useDeferredValue(suche);
  const [nurBezahlbar, setNurBezahlbar] = useGemerkterFilter(fk("bezahlbar"), false);
  const [nurHebt, setNurHebt] = useGemerkterFilter(fk("hebt"), false);
  const [nurMerkliste, setNurMerkliste] = useGemerkterFilter(fk("merkliste"), false);
  // TRANSFERLISTE (TL1): nur Spieler, die ihr Team abgeben will („Wird angeboten“), dazu das Land ihres Klubs.
  const [nurGelistet, setNurGelistet] = useGemerkterFilter(fk("gelistet"), false);
  const [angebotLand, setAngebotLand] = useGemerkterFilter<string>(fk("angebotLand"), "");
  // Team-Spalte (Chris 19.12.): nur Vereinslose, also Spieler ohne Team.
  const [nurVereinslos, setNurVereinslos] = useGemerkterFilter(fk("vereinslos"), false);
  const [nurBekannteGemerkt, setNurBekannte] = useGemerkterFilter(fk("bekannte"), false);
  // Team-Fit (Marktregel wie im alten Markt): negativer Fit ist standardmäßig ausgeblendet, Mercenaries bleiben sichtbar.
  const [fitNegativ, setFitNegativ] = useGemerkterFilter(fk("fitNegativ"), false);
  // Fit-Schwelle „Fit > X“ (Chris 21.11.): kombinierbar mit dem Schalter; `FIT_AUS` (-1) = aus.
  const [fitMin, setFitMin] = useGemerkterFilter<number>(fk("fitMin"), FIT_AUS);
  const [filter, setFilter] = useGemerkterFilter<WeitereFilter>(fk("weitere"), LEERE_FILTER);
  const [weitereOffen, setWeitereOffen] = useSeitenStand("tm:weitereOffen", false);
  const [geldOffen, setGeldOffen] = useState(false);
  useEscSchliesst(geldOffen || weitereOffen, () => {
    setGeldOffen(false);
    setWeitereOffen(false);
  });
  const vorschau = usePortraetVorschau();
  const [sortierung, setSortierung] = useGemerkterFilter<SortKey>(fk("sortierung"), "eignung");
  // Chris 19.11.: Spaltenköpfe sortieren wieder; ein zweiter Klick auf dieselbe Spalte dreht die Richtung um.
  const [umgekehrt, setUmgekehrt] = useGemerkterFilter(fk("umgekehrt"), false);
  const sortiereNach = (k: SortKey) => {
    if (k === sortierung) setUmgekehrt((u) => !u);
    else {
      setSortierung(k);
      setUmgekehrt(false);
    }
    setBlatt(0);
  };
  const kopfPfeil = (k: SortKey) => (sortierung === k ? ((sortierung === "abloese" || sortierung === "schnaeppchen" || sortierung === "gehalt" || sortierung === "alter" || sortierung === "name" || sortierung === "team" || sortierung === "vertrag") !== umgekehrt ? " ▲" : " ▼") : "");
  const [blatt, setBlatt] = useSeitenStand("tm:blatt", 0);
  const [fokusId, setFokusId] = useSeitenStand<string | null>("tm:fokus", props.initialPlayerId ?? null);
  const [pins, setPins] = useSeitenStand<string[]>("tm:pins", []);
  const [dialog, setDialog] = useState<null | { art: "kauf" | "vergleich" | "verl"; id?: string }>(null);
  const [neuLaden, setNeuLaden] = useState(0);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [staerkeAnsicht, setStaerkeAnsicht] = useGemerkterFilter<"kader" | "liga">(fk("staerkeAnsicht"), "kader");
  const [staerkeSort, setStaerkeSort] = useGemerkterFilter<StaerkeSort>(fk("staerkeSort"), "liste");
  const [staerkeUmgekehrt, setStaerkeUmgekehrt] = useGemerkterFilter<boolean>(fk("staerkeSortUm"), false);

  const feed = useMarktFeed({
    saveId: defaultSaveId,
    seasonId: defaultSeasonId,
    teamId,
    source,
    bereit: props.bootstrapReady !== false,
    suche: verzoegerteSuche,
    neuLaden,
    roomContext: props.roomContext,
  });
  // GEZEIGT = GEBUCHT (22.12.): Gehalt je Zeile = was sein Wunschvertrag bucht (`wunsch-gehalt.ts`), nicht das Grundgehalt des Feeds.
  // TEMPO (24.12.): den ganzen Pool (rund 2500 Spieler) nur rechnen, wenn nach Gehalt sortiert oder gefiltert wird.
  const alleGehaelter = sortierung === "gehalt" || sortierung === "value" || nurBezahlbar || filter.gehaltMax != null || filter.valueMin != null;
  const gehaelter = useWunschGehaelter({ items: feed.items, saveId: defaultSaveId, teamId, stand: neuLaden, aktiv: source === "sqlite", alle: alleGehaelter });

  // ALTER (19.12., Regel `alterRegel`): steht VOR der Rasse in der kleinen Zeile (bei Platzmangel faellt die Rasse hinten weg, nicht das Alter); ohne Lebenslauf nichts.
  const alterKontext = useFoundationStateOptional()?.gameState ?? null;
  // AM TISCH MIT DEM SPIELER (Schritt 6b): gilt der Teil, oeffnet „Verlaengern“ auch hier den Tisch mit mehreren Runden.
  const tischStand = props.profilHost?.gameState ?? alterKontext;
  const tischMitSpieler = Boolean(tischStand && spielerTischAktiv(tischStand));
  const alterVon = (playerId: string) => (alterKontext ? alterVonSpieler(alterKontext, playerId) : null);

  // TRANSFERLISTE (TL1): gibt es gelistete Spieler anderer Teams, kommen Chip und Spalte „Schnäppchen“ dazu (nur bei aktiver Regel liefert der Feed welche).
  const hatListe = useMemo(() => feed.items.some((i) => i.transferliste != null), [feed.items]);
  const rassen = useMemo(() => [...new Set(feed.items.map((i) => i.race).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de")), [feed.items]);
  const angebotAnzahl = useMemo(() => feed.items.filter((i) => i.transferliste != null).length, [feed.items]);
  // Reihenfolge des Land-Knopfs: alle, unsere Liga, dann jedes Land, aus dem gerade jemand angeboten wird.
  const angebotsLaender = useMemo(() => {
    const laender = new Set(feed.items.flatMap((i) => (i.transferliste?.land ? [i.transferliste.land.name] : [])));
    return laender.size === 0 ? [""] : ["", UNSERE_LIGA, ...[...laender].sort((a, b) => a.localeCompare(b, "de"))];
  }, [feed.items]);
  const hatSpannen = useMemo(() => feed.items.some((i) => i.scoutSpannen != null), [feed.items]);
  const spaltenDefs = TM_SPALTEN;
  const spalten = useSpaltenLayout("transfermarkt", spaltenDefs);
  const griff = (id: string) => <SpaltenGriff layout={spalten} def={spaltenDefs.find((d) => d.id === id)!} />;
  // Breite und Höhe der Liste in u (Lineal von 10 u): passen die Spalten nicht, werden sie schmaler (TM_EINPASSEN, nur nicht selbst verstellte);
  // die Zeilenzahl je Blatt folgt der Höhe, so rollt weder Liste noch Seite.
  const [tabelle, setTabelle] = useState<HTMLDivElement | null>(null);
  const [lineal, setLineal] = useState<HTMLDivElement | null>(null);
  const [platz, setPlatz] = useState<{ breite: number; hoehe: number } | null>(null);
  useLayoutEffect(() => {
    if (!tabelle || !lineal || typeof ResizeObserver === "undefined") return;
    const messen = () => {
      const zehnU = lineal.getBoundingClientRect().width;
      setPlatz(zehnU > 0 ? { breite: Math.floor((tabelle.clientWidth * 100) / zehnU) / 10, hoehe: Math.floor((tabelle.clientHeight * 100) / zehnU) / 10 } : null);
    };
    messen();
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(tabelle);
    beobachter.observe(lineal);
    return () => beobachter.disconnect();
  }, [tabelle, lineal]);
  const bildBreiten = breitenMitBild(spalten.breiten, spaltenDefs);
  const bildMinBreite = mindestBreiteU(spaltenDefs, bildBreiten);
  // Rand 1,4 u = echter Innenabstand samt Markierungsstrich der Zeile.
  const eng = platz != null && mindestBreiteU(spaltenDefs, bildBreiten, 0.45, 1.4) > platz.breite;
  const unverstellt = TM_EINPASSEN.filter((s) => spalten.breiten[s.id] === spaltenDefs.find((d) => d.id === s.id)?.standard);
  const tmBreiten = eng ? einpassen(spaltenDefs, bildBreiten, platz!.breite, [...unverstellt, { id: "por", boden: 3.4 }], 0.28, 1.4) : bildBreiten;
  const tmVorlage = gridVorlage(spaltenDefs, tmBreiten);
  const tmMinBreite = eng ? mindestBreiteU(spaltenDefs, tmBreiten, 0.28) : bildMinBreite;
  const proSeite = platz ? begrenze(Math.floor((platz.hoehe - 1.7) / Math.max(ZEILE_MIN_U, spalten.zeilenMin)), 3, 30) : SEITE_START;

  // Von außen geöffnete Deals (Hauptaktion im Kopf, Spieler-Drawer, Scouting): Fokus-Spieler + Angebots-Panel.
  useEffect(() => {
    if (props.initialPlayerId) {
      setFokusId(props.initialPlayerId);
      if (props.offerPanelActive) setDialog({ art: "kauf", id: props.initialPlayerId });
      props.onInitialPlayerFocusConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.initialPlayerId]);
  useEffect(() => {
    if (props.offerPanelActive && fokusId) setDialog((alt) => alt ?? { art: "kauf", id: fokusId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.offerPanelActive]);

  // ---------------------------------------------------------------- Kaderstärke
  const ligaTeamIds = useMemo(() => {
    const ids = new Set(props.leagueTeamIds && props.leagueTeamIds.length > 0 ? props.leagueTeamIds : teams.map((t) => t.teamId));
    if (teamId) ids.add(teamId);
    return [...ids];
  }, [props.leagueTeamIds, teams, teamId]);
  const verletzt = useMemo(() => new Set(props.injuredPlayerIds ?? []), [props.injuredPlayerIds]);
  const staerkeSpieler = useMemo<StaerkeSpieler[]>(
    () => rosterRows.map((r) => ({ playerId: r.playerId, teamId: r.teamId, ratings: r.disciplineRatings })),
    [rosterRows],
  );
  const staerken = useMemo(
    () => baueLigaStaerken({ spieler: staerkeSpieler, teamIds: ligaTeamIds, disziplinIds: DISZIPLINEN, ausgeschlossen: verletzt }),
    [staerkeSpieler, ligaTeamIds, verletzt],
  );
  const vorbereitung = useMemo(
    () => bereiteTeamVor({ spieler: staerkeSpieler, staerken, teamId, disziplinIds: DISZIPLINEN, ausgeschlossen: verletzt }),
    [staerkeSpieler, staerken, teamId, verletzt],
  );

  // ---------------------------------------------------------------- Zeilen (alles aus der SICHT)
  // Potenzial-Spanne auf der gemeinsamen Anzeige-Skala (100 = Schnitt 78, `potenzial-anzeige.ts`), dieselbe wie im Profil.
  const zeilen = useMemo<Zeile[]>(() => gehaelter.items.map((roh) => {
    // Scouting-Spannen kommen schon fertig auf der Anzeige-Skala; ein zweites Umrechnen zeigte Potenzial unter der Stärke.
    const spanne = roh.potentialRange && !roh.scoutSpannen && alterKontext ? potenzialAnzeigeFuer(alterKontext, roh.playerId)?.potenzialSpanne(roh.potentialRange.min, roh.potentialRange.max) : null;
    const item = spanne ? { ...roh, potentialRange: { min: spanne.von, max: spanne.bis } } : roh;
    return { item, sicht: baueSpielerSicht(item, { nebelAus }) };
  }), [gehaelter.items, nebelAus, alterKontext]);
  const merkliste = useMemo(() => new Set(props.wishlistPlayerIds ?? []), [props.wishlistPlayerIds]);
  // Bekannte im Kader (23.12.): einmal je Kaderstand gerechnet, die Zeilen schlagen nur nach.
  const meinKaderIds = useMemo(() => rosterRows.filter((r) => r.teamId === teamId).map((r) => r.playerId), [rosterRows, teamId]);
  const bekanntKandidaten = useMemo(() => zeilen.map((z) => ({ id: z.item.playerId, offen: z.sicht.stufe >= 5 })), [zeilen]);
  const bekannte = useKaderBekannte(alterKontext, meinKaderIds, bekanntKandidaten, (id) => rosterRows.find((r) => r.playerId === id)?.name ?? id);
  const nurBekannte = nurBekannteGemerkt && bekannte != null;
  const bekanntAnzahl = useMemo(() => (bekannte ? zeilen.filter((z) => bekannte.has(z.item.playerId)).length : 0), [zeilen, bekannte]);
  const auftragsFunde = useMemo(() => new Set(props.scoutingAuftragFundIds ?? []), [props.scoutingAuftragFundIds]);
  const cash = feed.teamContext?.teamCash ?? team?.cash ?? null;
  const geld = props.geld ?? null;

  const wirkungJeZeile = useMemo(() => {
    const karte = new Map<string, RangWirkung>();
    for (const z of zeilen) karte.set(z.item.playerId, wirkungMitKandidat(vorbereitung, disziplin, kandidatSpanne(z.sicht, disziplin)));
    return karte;
  }, [zeilen, vorbereitung, disziplin]);

  const gefiltert = useMemo(() => {
    let liste = zeilen;
    // „bezahlbar“ = die Topf-Logik des Kaufwegs: Ablöse aus dem Transfertopf UND Gehalt aus dem Gehaltstopf (28.11.); ohne Freigabe-Daten die Kasse.
    if (nurBezahlbar) {
      liste = geld
        ? liste.filter((z) => geld.pruefe({ fee: abloeseFuerKauf(z.item), salary: z.item.salary, playerId: z.item.playerId }).passt)
        : cash != null
          ? liste.filter((z) => (abloeseFuerKauf(z.item) ?? Infinity) <= cash)
          : liste;
    }
    if (nurHebt) liste = liste.filter((z) => {
      const w = wirkungJeZeile.get(z.item.playerId);
      return w ? w.nachherBest < w.vorher : false;
    });
    if (nurMerkliste) liste = liste.filter((z) => merkliste.has(z.item.playerId));
    if (nurGelistet) liste = liste.filter((z) => z.item.transferliste != null && passtZumAngebotsLand(z.item.transferliste, angebotLand));
    if (nurVereinslos) liste = liste.filter((z) => z.item.transferliste == null);
    if (nurBekannte) liste = liste.filter((z) => bekannte!.has(z.item.playerId));
    // „kennt jemanden“ zeigt auch negativen Fit, sonst passt die Zahl am Knopf nicht zur Liste.
    if (!fitNegativ && !nurBekannte) liste = liste.filter((z) => istFitSichtbar(z.item, false));
    if (fitMin >= 0) liste = liste.filter((z) => erfuelltFitSchwelle(z.item, fitMin));
    if (zaehleAktiveFilter(filter) > 0) liste = liste.filter((z) => erfuelltFilter(z.item, z.sicht, filter, alterVon(z.item.playerId)));
    const schluessel = (z: Zeile): number | null => {
      switch (sortierung) {
        case "eignung": return z.sicht.disziplinen[disziplin]?.schaetzung ?? null;
        case "hebt": {
          const w = wirkungJeZeile.get(z.item.playerId);
          return w ? w.staerkeNachherMitte - w.staerkeVorher : null;
        }
        case "abloese": return forderungAnzeige(z.item).sortWert;
        case "schnaeppchen": return z.item.transferliste?.wunschpreis != null && mwVerschleiert(z.item.marktwertSpanne) ? null : (z.item.transferliste?.schnaeppchen ?? null);
        case "gehalt": return z.item.salary;
        case "potenzial": return z.item.potentialRange ? (z.item.potentialRange.min + z.item.potentialRange.max) / 2 : null;
        case "value": return z.item.marketValueSalaryRatio;
        case "pow": case "spe": case "men": case "soc": return z.sicht.achsen[sortierung].summe ?? z.sicht.achsen[sortierung].sortWert;
        case "fit": return fitSortWert(z.item);
        // Marketability (22.11.): Sortschluessel = Mitte der Stufe (fuer alle Spieler einer Stufe gleich); Gleichstand entscheidet der Name.
        case "marketability": return z.item.marketability?.schluessel ?? null;
        // Alter (A0): jüngste zuerst beim ersten Klick; ohne Datensatz (Regel aus) bleibt der Schlüssel leer.
        case "alter": return alterVon(z.item.playerId);
        // Vertrag: wie lange er noch läuft (vereinslos zählt als 0); „läuft bald aus“ steht beim ersten Klick oben.
        case "vertrag": return z.item.transferliste ? (z.item.transferliste.vertragBisSaison ?? null) : 0;
        case "name": case "team": return 0; // alphabetisch, siehe unten
      }
    };
    // Kosten: günstig ist besser, der erste Klick auf Ablöse/Gehalt sortiert deshalb aufsteigend (Rang 1 = günstigster). Name: A–Z zuerst.
    const aufsteigend = (sortierung === "abloese" || sortierung === "schnaeppchen" || sortierung === "gehalt" || sortierung === "alter" || sortierung === "name" || sortierung === "team" || sortierung === "vertrag") !== umgekehrt;
    if (sortierung === "team") {
      // Teams A–Z zuerst, Vereinslose danach; innerhalb gleicher Teams nach Name.
      const reihe = (z: Zeile) => (z.item.transferliste ? z.item.transferliste.teamName : "\uffff");
      const alpha = [...liste].sort((x, y) => reihe(x).localeCompare(reihe(y), "de") || x.item.name.localeCompare(y.item.name, "de"));
      return umgekehrt ? alpha.reverse() : alpha;
    }
    if (sortierung === "name") {
      const alpha = [...liste].sort((x, y) => x.item.name.localeCompare(y.item.name, "de"));
      return umgekehrt ? alpha.reverse() : alpha;
    }
    return sortiereNachSicht(liste, schluessel, aufsteigend ? 1 : -1);
  }, [zeilen, nurBezahlbar, nurHebt, nurMerkliste, nurGelistet, angebotLand, nurVereinslos, fitNegativ, fitMin, filter, sortierung, umgekehrt, disziplin, cash, geld, wirkungJeZeile, merkliste, nurBekannte, bekannte]);

  const fitAusgeblendet = useMemo(() => zaehleFitAusgeblendet(feed.items), [feed.items]);
  const aktiveWeitere = zaehleAktiveFilter(filter);
  const seiten = Math.max(1, Math.ceil(gefiltert.length / proSeite));
  const seite = begrenze(blatt, 0, seiten - 1);
  const sichtbar = gefiltert.slice(seite * proSeite, seite * proSeite + proSeite);
  const fokus = zeilen.find((z) => z.item.playerId === fokusId) ?? gefiltert[0] ?? null;

  const { setzeVorrang } = gehaelter;
  useEffect(() => setzeVorrang([...(fokus ? [fokus.item.playerId] : []), ...sichtbar.map((z) => z.item.playerId), ...pins, ...(dialog && "id" in dialog && dialog.id ? [dialog.id] : []), ...merkliste]));

  function waehle(id: string, name: string) {
    setFokusId(id);
    props.onSelectCandidate?.(id, name);
  }
  /** Klickregel (UX 19.11.): 1. Klick wählt aus, Klick auf das Ausgewählte öffnet das Profil; der Name tut beides. */
  // Chris 19.11.: das große Profil wie im Draft statt der schmalen Seitenleiste.
  // Das Profil-Blatt ist ein eigener Schritt: Zurück (Browser, Maustaste, Tastatur) schließt es, statt den Markt zu verlassen (Chris 22.12.).
  const [profilId, setProfilId] = useState<string | null>(() => leseUnterzustand<string | null>("tmProfil") ?? null);
  useHistorienUnterzustand("tmProfil", profilId, setProfilId, { leer: null });
  function profilOeffnen(id: string) {
    if (props.profilHost) setProfilId(id);
    else props.onOpenPlayerDetails?.({ playerId: id });
  }
  // Chris 21.12.: Klick in die Zeile wählt nur aus; das Profil öffnet der Klick auf den Namen (NamenLink) oder Enter auf der gewählten Zeile.
  function zeilenKlick(z: Zeile) {
    waehle(z.item.playerId, z.item.name);
  }
  function verhandeln(item: TransfermarktFreeAgentItem) {
    props.onSelectCandidate?.(item.playerId, item.name);
    props.onOpenOfferPanel?.(item.playerId);
    setDialog({ art: "kauf", id: item.playerId });
  }
  function pinne(id: string) {
    setPins((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : alt.length >= 3 ? [...alt.slice(1), id] : [...alt, id]));
  }

  // ---------------------------------------------------------------- Geld
  const teamGehalt = feed.teamContext?.teamSalary ?? null;
  const kader = feed.teamContext?.rosterCount ?? null;
  const laufenAus = alterKontext ? alterKontext.rosters.filter((r) => r.teamId === teamId && r.contractLength <= 1).length : null;
  // Zahl am Reiter „Historie“: Zu- und Abgänge der laufenden Saison aus derselben Chronik wie die Team-Seite.
  const transfersDieseSaison = useMemo(() => {
    if (!alterKontext || !teamId) return null;
    const laufend = baueTransferChronik(alterKontext, teamId, darfVerwalten).find((x) => x.laufend);
    return laufend ? laufend.zugaenge + laufend.abgaenge : 0;
  }, [alterKontext, teamId, darfVerwalten]);
  const kaderMin = feed.teamContext?.playerMin ?? team?.rosterMinTarget ?? 8;
  const kaderLimit = team?.rosterLimit ?? feed.teamContext?.playerOpt ?? null;
  const freiePlaetze = kaderLimit != null && kader != null ? Math.max(0, kaderLimit - kader) : null;
  // Zusagen zählen mit (wie in der Geld-Tafel, `kaderPlatzText`).
  const plaetzeNachZusagen = freiePlaetze != null ? Math.max(0, freiePlaetze - Math.max(0, (geld?.daten.kaderErwartet ?? kader ?? 0) - (kader ?? 0))) : null;
  const entwicklungsKader = alterKontext && team ? entwicklungsKaderVon(alterKontext, team.teamId) : null;
  const entwicklungsHinweis = entwicklungsKader && entwicklungsKader.plaetze > 0 ? `${entwicklungsKader.plaetze} Entwicklungsplätze (bis ${ENTWICKLUNGS_ALTER_MAX}), ${entwicklungsKader.belegtIds.length} belegt` : null;
  const bedarf = props.disziplinBedarf ?? {};
  const bedarfSchnitt = schnittVorkommen(bedarf);
  const slotsGesamt = Object.values(bedarf).reduce((m, e) => Math.max(m, ...e.auftritte.map((a) => a.nr)), 0);
  // Wer schon zugesagt hat, ist bezahlt reserviert: seine Auswahl rechnet keinen zweiten Kauf vor.
  const zusageEigene = (id: string) => Boolean(kaufVormerk?.vormerkungen?.some((v) => v.playerId === id && v.zusage));
  const bestaetigungOffen = (id: string) => Boolean(kaufVormerk?.vormerkungen?.some((v) => v.playerId === id && v.bestaetigung === "offen"));
  const abschlussRegel = Boolean(kaufVormerk?.abschlussRegel) && darfVerwalten && source === "sqlite" && !props.ligaDraftLaeuft;
  const fokusZugesagt = fokus ? zusageEigene(fokus.item.playerId) : false;
  const fokusAblöse = fokus && !fokusZugesagt ? abloeseFuerKauf(fokus.item) : null;
  // Regel `vereinslosSofort`: bei geschlossenem Fenster darf ein Vertragsloser trotzdem unterschreiben (der Server prüft es genauso).
  const sofortLage = alterKontext ? vereinslosSofortFensterLage(alterKontext) : ({ moeglich: false } as const);
  const sofortTag = alterKontext ? laufenderSpieltag(alterKontext) : null;
  const sofortMoeglich = Boolean(darfVerwalten && source === "sqlite" && !props.ligaDraftLaeuft && !(transferWindow?.canBuy ?? true) && sofortLage.moeglich);
  // KAUF_ZUSAGE (Chris 22.12.): ein Knopf „Verhandeln“, auch ohne offenes Fenster. Die Einigung steht, er kommt im nächsten Fenster.
  const zusageFenster = darfVerwalten && source === "sqlite" && !props.ligaDraftLaeuft && !(transferWindow?.canBuy ?? true) ? (kaufVormerk?.zusageFenster ?? null) : null;
  const zusageMoeglich = zusageFenster != null;
  const zusageAnderswo = (id: string) => Boolean(kaufVormerk?.anderswoZugesagt?.includes(id));
  const kannKaufen = Boolean(darfVerwalten && ((transferWindow?.canBuy ?? true) || sofortMoeglich || zusageMoeglich) && source === "sqlite");
  const kaufVormerkenMoeglich = Boolean(darfVerwalten && source === "sqlite" && !props.ligaDraftLaeuft && !(transferWindow?.canBuy ?? true) && kaufVormerk?.regelAktiv && (kaufVormerk.naechstesFenster ?? (kaufVormerk.mittelFensterLiegtVoraus ? "mitte" : null)));
  const vormerkFensterName = kaufVormerk?.naechstesFenster === "wechsel" ? "zum Saisonwechsel" : "zur Saisonmitte";
  const kaufSperre = !darfVerwalten
    ? "Dieses Team ist nur zum Ansehen freigegeben."
    : props.ligaDraftLaeuft
      ? draftVerhandlungAktivFuer(alterKontext)
        ? "Der Liga-Draft läuft: gepickt wird auf der Draft-Seite, den Vertrag verhandelst du beim Pick."
        : `Der Liga-Draft läuft: gepickt wird auf der Draft-Seite — fester Vertrag (${laufzeitAuswahlText(alterKontext, 1)}), ohne Verhandlung.`
    : !(transferWindow?.canBuy ?? true) && !sofortMoeglich && !zusageMoeglich
      ? kaufVormerkenMoeglich
        ? `Kein Fenster offen: Kauf ${vormerkFensterName} vormerkbar, bezahlt wird zum Preis von dann.`
        : `Transferfenster: ${transferWindow?.phaseLabel ?? "geschlossen"}. Gekauft wird im Transferfenster.`
      : source !== "sqlite"
        ? "Referenzmodus: kein Kauf möglich."
        : null;
  // KADER VOLL: kein Verhandeln für den Platz darüber (der Kaufweg weist ihn ab). Angebote an andere Klubs bleiben möglich, der
  // Wechsel prüft den Platz dann im Fenster (`angebot-vorgang`).
  const platzSperre = (playerId: string) => (darfVerwalten && !props.ligaDraftLaeuft && !bestaetigungOffen(playerId) && !zusageEigene(playerId) ? (geld?.kaderSperre?.(playerId) ?? null) : null);
  const fokusKlubVerhandlung = Boolean(fokus && props.profilHost && brauchtKlubVerhandlung(props.profilHost.gameState, props.angebotWeg, fokus.item.playerId));
  const fokusPlatz = fokus ? platzSperre(fokus.item.playerId) : null;
  const fokusEinstiegRoh = fokus
    ? marktKaufEinstieg({
        item: fokus.item,
        klubVerhandlung: fokusKlubVerhandlung,
        darfHandeln: Boolean(darfVerwalten && source === "sqlite" && !props.ligaDraftLaeuft),
        fensterOffen: transferWindow?.canBuy ?? true,
        kannKaufen: kannKaufen && !zusageEigene(fokus.item.playerId) && !zusageAnderswo(fokus.item.playerId),
        vormerkenMoeglich: kaufVormerkenMoeglich && !zusageMoeglich,
        sperre: kaufSperre,
      })
    : null;
  const fokusEinstieg = fokusEinstiegRoh && fokusPlatz
    ? fokusKlubVerhandlung
      ? { ...fokusEinstiegRoh, sperre: [fokusEinstiegRoh.sperre, "Dein Kader ist voll: bis zum Fenster muss ein Platz frei werden."].filter(Boolean).join(" ") }
      : { ...fokusEinstiegRoh, kannKaufen: false }
    : fokusEinstiegRoh;
  // Kauf-Vorschau des gewählten Spielers: aus welchem Topf was bezahlt wird und ob es passt (dieselbe Rechnung wie der Kaufweg).
  const fokusPruefung = useMemo<KaufPruefung | null>(() => (geld && fokus && !fokusZugesagt ? geld.pruefe({ fee: abloeseFuerKauf(fokus.item), salary: fokus.item.salary, playerId: fokus.item.playerId }) : null), [geld, fokus, fokusZugesagt]);
  const fokusPlan = useMemo<AngleichPlan | null>(() => (geld && fokus && fokusPruefung && !fokusPruefung.passt ? geld.plane({ fee: abloeseFuerKauf(fokus.item), salary: fokus.item.salary, playerId: fokus.item.playerId }) : null), [geld, fokus, fokusPruefung]);
  const fokusSperre = fokusPruefung && !fokusPruefung.passt ? fokusPruefung.text : null;
  const ueberKasse = fokusPruefung ? !fokusPruefung.passt : fokusAblöse != null && cash != null && fokusAblöse > cash;
  // Ziel des Knopfs „Budget angleichen“: der bewusst gewählte Spieler, sonst der teuerste Wunsch auf der Merkliste, sonst der erste der Liste.
  const geldZiel = useMemo<GeldZiel | null>(() => {
    // Zugesagte sind keine Kauf-Wünsche mehr: ihr Geld ist schon reserviert.
    const gewaehlt = fokusId && !zusageEigene(fokusId) ? zeilen.find((z) => z.item.playerId === fokusId) : null;
    if (gewaehlt) return { name: gewaehlt.item.name, playerId: gewaehlt.item.playerId, fee: abloeseFuerKauf(gewaehlt.item), salary: gewaehlt.item.salary, handgeld: forderungAnzeige(gewaehlt.item).handgeld, herkunft: "ausgewaehlt" };
    const wunsch = zeilen
      .filter((z) => merkliste.has(z.item.playerId) && !zusageEigene(z.item.playerId))
      .reduce<(typeof zeilen)[number] | undefined>((best, z) => (!best || (mwSortWert(z.item.marketValue, z.item.marktwertSpanne) ?? 0) > (mwSortWert(best.item.marketValue, best.item.marktwertSpanne) ?? 0) ? z : best), undefined);
    if (wunsch) return { name: wunsch.item.name, playerId: wunsch.item.playerId, fee: abloeseFuerKauf(wunsch.item), salary: wunsch.item.salary, handgeld: forderungAnzeige(wunsch.item).handgeld, herkunft: "merkliste" };
    return fokus && !fokusZugesagt ? { name: fokus.item.name, playerId: fokus.item.playerId, fee: abloeseFuerKauf(fokus.item), salary: fokus.item.salary, handgeld: forderungAnzeige(fokus.item).handgeld, herkunft: "ausgewaehlt" } : null;
  }, [zeilen, fokusId, fokus, merkliste, fokusZugesagt, kaufVormerk]); // eslint-disable-line react-hooks/exhaustive-deps
  async function budgetAngleichen(plan: AngleichPlan) {
    if (!props.onVorstandAktion) return;
    const r = await props.onVorstandAktion({ aktion: "umschichten", betrag: plan.betrag });
    setHinweis(r.meldung || (r.ok ? "Budget verschoben." : "Das hat nicht geklappt."));
    if (r.ok) setNeuLaden((n) => n + 1);
  }

  const fokusWirkungen = useMemo<RangWirkung[]>(() => {
    if (!fokus) return [];
    return DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(fokus.sicht, d)));
  }, [fokus, vorbereitung]);

  // Mein Kader in der gewählten Disziplin und Kasse nach dem Kauf: gemeinsames Panel mit dem Draft (`app/foundation/shared`).
  const eigeneFuerPanel = useMemo<EigenerSpieler[]>(
    () =>
      rosterRows
        .filter((r) => r.teamId === teamId)
        .map((r) => ({ playerId: r.playerId, name: r.name, className: r.className, portraitUrl: r.portraitUrl ?? null, wert: r.disciplineRatings?.[disziplin] ?? null, verletzt: verletzt.has(r.playerId), verletzungText: verletzt.has(r.playerId) ? verletztHinweis(alterKontext, r.playerId, "verletzt") : null })),
    [rosterRows, teamId, disziplin, verletzt, alterKontext],
  );
  const eigeneFuerPanelAnzahl = eigeneFuerPanel.length;
  const kasseAnsicht = baueKasseMarkt({
    frei: geld ? Math.max(0, geld.daten.transfer.frei) : Math.max(0, cash ?? 0),
    // Verschleierter Preis (fremder Spieler): kein „frei nach Kauf“, die Differenz nennte die genaue Zahl.
    preis: fokus && !fokusZugesagt && !mwVerschleiert(fokus.item.marktwertSpanne) && abloeseFuerKauf(fokus.item) != null ? (abloeseFuerKauf(fokus.item) ?? 0) + forderungAnzeige(fokus.item).handgeld : null,
  });

  const disziplinNamen = officialDisciplineWeightLabels as Record<string, string>;
  const staerkeRaenge = useMemo(
    () => Object.fromEntries(DISZIPLINEN.map((d) => [d, vorbereitung.staerken[teamId] ? rangGegenLigaFuer(vorbereitung.staerken, teamId, d) : 1])),
    [vorbereitung, teamId],
  );
  const disziplinReihenfolge = useMemo(
    () => sortiereDisziplinen(staerkeSort, bedarf, DISZIPLINEN, { staerke: staerken[teamId] ?? {}, rang: staerkeRaenge }, staerkeUmgekehrt),
    [staerkeSort, bedarf, staerken, teamId, staerkeRaenge, staerkeUmgekehrt],
  );
  // Klick auf „Stärke“ oder „Rang“: erst die Schwächsten, beim zweiten Klick andersherum; die anderen Sortierungen haben keine Richtung.
  const mitRichtung = (k: StaerkeSort) => k === "staerke" || k === "rang";
  const waehleStaerkeSort = (k: StaerkeSort) => {
    setStaerkeUmgekehrt(mitRichtung(k) && staerkeSort === k ? !staerkeUmgekehrt : false);
    setStaerkeSort(k);
  };
  const staerkePfeil = (k: StaerkeSort) => (mitRichtung(k) && staerkeSort === k ? (staerkeUmgekehrt ? " ▼" : " ▲") : "");
  const fokusBedarf = bedarfUrteil({
    eintrag: bedarf[disziplin],
    schnittVorkommen: bedarfSchnitt,
    rang: vorbereitung.staerken[teamId] ? rangGegenLigaFuer(vorbereitung.staerken, teamId, disziplin) : 1,
    ligaGroesse: ligaTeamIds.length,
  });
  const eigeneKaderStaerken = staerken[teamId] ?? {};
  // Liga-Vergleich (07.12.): dieselben `staerken` wie die Rangspalte (gezeigt = gebucht), in der Reihenfolge der Kaderstärke.
  const ligaVergleich = useMemo(
    () => baueLigaVergleich({ staerken, teamId, disziplinIds: disziplinReihenfolge }),
    [staerken, teamId, disziplinReihenfolge],
  );

  // „So müde wird dein Kader“: nur für den ausgewählten Spieler, und nur aus seinen sichtbaren Werten (Mitte der Spanne).
  const fokusIdSicht = fokus?.item.playerId ?? null;
  const fokusSicht = fokus?.sicht ?? null;
  const muedeVorschau = useMemo(() => {
    if (!tischStand || !teamId || ansicht !== "markt") return null;
    const kandidat = fokusIdSicht && fokusSicht
      ? {
          playerId: fokusIdSicht,
          eignung: Object.fromEntries(Object.entries(fokusSicht.disziplinen).flatMap(([id, w]) => (w.schaetzung != null ? [[id, w.schaetzung] as const] : []))),
        }
      : null;
    return baueMuedeVorschau(tischStand, teamId, kandidat);
  }, [tischStand, teamId, ansicht, fokusIdSicht, fokusSicht]);
  const muedeHeute = useMemo(() => (tischStand && teamId ? heutigeErschoepfung(tischStand, teamId) : new Map<string, number>()), [tischStand, teamId]);
  const eigeneSpieler = useMemo(
    () => new Map(rosterRows.filter((r) => r.teamId === teamId).map((r) => [r.playerId, { name: r.name, portraitUrl: r.portraitUrl ?? null }] as const)),
    [rosterRows, teamId],
  );
  const waehleDisziplin = (d: string) => {
    setDisziplin(d);
    setSortierung("eignung");
    setUmgekehrt(false);
    setBlatt(0);
  };
  const filterZusatz = aktiveWeitere + (nurBekannte ? 1 : 0) + (nurGelistet ? 1 : 0) + (fitNegativ ? 1 : 0) + (fitMin > 0 ? 1 : 0);
  const filterZuruecksetzen = () => {
    setSuche(""); setNurBezahlbar(false); setNurHebt(false); setNurMerkliste(false); setNurGelistet(false); setAngebotLand(""); setNurVereinslos(false); setNurBekannte(false); setFitNegativ(false); setFitMin(FIT_AUS); setFilter(LEERE_FILTER); setSortierung("eignung"); setUmgekehrt(false); setBlatt(0);
  };
  const gehaltUeber = geld && geld.daten.gehaltsgeld.gedeckelt && geld.daten.gehaltsgeld.frei <= 0.004 && geld.daten.gehaltsgeld.ueber > 0 ? geld.daten.gehaltsgeld.ueber : 0;

  function dialogDatenFuerKauf(z: Zeile) {
    const wirk = DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(z.sicht, d)));
    const pp = erwartetePpSpanne(z.sicht.disziplinen[disziplin]);
    return {
      wirk,
      text: `Eignung ${eignungText(z.sicht, disziplin)} in ${disziplinNamen[disziplin]}${pp ? ` · ≈ ${de(pp.mitte)} PP` : ""}`,
    };
  }

  const kulisse = einsatzlisteKulisseBild(disziplin);
  const frei = cash ?? 0;

  // Spieler unter Vertrag bei einem anderen Klub gehen ins Klub-Fenster, nicht an den Kauftisch für Vereinslose.
  const klubVerhandlungId =
    dialog?.art === "kauf" && dialog.id && props.profilHost && brauchtKlubVerhandlung(props.profilHost.gameState, props.angebotWeg, dialog.id) ? dialog.id : null;

  return (
    <div className="tmk" data-testid="transfermarkt-modern" ref={wurzelRef} style={hoehe != null ? ({ ["--tmk-hoehe" as string]: `${hoehe}px` } as React.CSSProperties) : undefined}>
      <SeitenInfo seite="transfermarkt" />
      {profilId && props.profilHost ? (
        <GrossesProfil
          hostProps={props.profilHost}
          playerId={profilId}
          darfPicken={false}
          onWechsel={(id) => setProfilId(id)}
          onZu={() => setProfilId(null)}
          zuLabel="← Zurück zum Transfermarkt"
          testidPrefix="tm-profil"
          aktionHinweis="Kauf, Verkauf und Verlängerung laufen im Transfermarkt."
        />
      ) : null}
      {/* EINE Reiter-Zeile (Chris 02.01.): Wappen, Ansichten mit ihrer wichtigsten Zahl, Transferfenster als Kästchen. */}
      {profilId ? null : (
        <div className="bc tmk-reiterzeile" data-testid="tm-bandslot" {...tastenReiter()}>
          <BcReiterZeile wappen={getStaticTeamLogoUrl(teamId) ?? team?.logoPath ?? null} wappenAlt={team?.name}>
            <BcReiter testId="tm-reiter-markt" symbol={<BcIcon name="blitz" />} aktiv={ansicht === "markt"} onClick={() => setAnsicht("markt")} titel="Markt" wert={cash != null ? de(cash) : undefined} wertNote="C Kasse" />
            <BcReiter testId="tm-reiter-verkauf" symbol={<BcIcon name="team" />} aktiv={ansicht === "verkauf"} onClick={() => setAnsicht("verkauf")} titel="Verkauf" wert={kader ?? undefined} wertNote="Spieler" />
            <BcReiter testId="tm-reiter-vertraege" symbol={<BcIcon name="bank" />} aktiv={ansicht === "vertraege"} onClick={() => setAnsicht("vertraege")} titel="Verträge" wert={laufenAus ?? undefined} wertNote="laufen aus" />
            <BcReiter testId="tm-reiter-vorgemerkt" symbol={<BcIcon name="liste" />} aktiv={ansicht === "vorgemerkt"} onClick={() => setAnsicht("vorgemerkt")} titel="Zugesagt" wert={vormerkAnzahl} wertNote="Wechsel" />
            <BcReiter testId="tm-reiter-historie" symbol={<BcIcon name="info" />} aktiv={false} onClick={() => props.onOpenHistory?.()} titel="Historie" wert={transfersDieseSaison ?? undefined} wertNote="diese Saison" />
            <BcReiterKachel
              testId="tm-fenster"
              titel="Transferfenster"
              wert={
                transferWindow?.open === false && alterKontext && transferImmerAktiv(alterKontext)
                  ? VORMERK_FENSTER_ZU[naechstesVerkaufsFenster(alterKontext)]
                  : transferWindow ? transferWindow.phaseLabel : "–"
              }
              wertNote={transferWindow?.open === false && alterKontext && transferImmerAktiv(alterKontext) ? "Wechsel" : undefined}
              hover={
                <KennzahlHover titel="Transferfenster">
                  <div className="bc-hk__text">Kauf und Verkauf teilen sich ein Transferfenster.{transferWindow ? ` Kauf ${transferWindow.canBuy ? "offen" : "zu"}, Verkauf ${transferWindow.canSell ? "offen" : "zu"}.` : ""}</div>
                </KennzahlHover>
              }
            />
          </BcReiterZeile>
        </div>
      )}
      {hinweis && (
        <div className="tmk-meldung" role="status" onClick={() => setHinweis(null)}>{hinweis}</div>
      )}

      {ansicht === "markt" && (
        <div className="mks" data-testid="tm-markt">
                <section className="pan mks-staerke" id="g-stark" aria-label="Kaderstärke je Disziplin" {...tastenBereich()}>
                  <div className="pk"><h2>Kaderstärke</h2><span className="sp" />
                    <span className="sortwahl" role="group" aria-label="Ansicht der Kaderstärke" data-testid="tm-staerke-ansicht">
                      <button type="button" className={staerkeAnsicht === "kader" ? "an" : ""} aria-pressed={staerkeAnsicht === "kader"} title="Meine Kaderstärke je Disziplin, mit Wirkung des gewählten Spielers" onClick={() => setStaerkeAnsicht("kader")} data-testid="tm-staerke-ansicht-kader">Kader</button>
                      <button type="button" className={staerkeAnsicht === "liga" ? "an" : ""} aria-pressed={staerkeAnsicht === "liga"} title="Meine Stärke je Disziplin im Vergleich mit allen Teams der Liga" onClick={() => setStaerkeAnsicht("liga")} data-testid="tm-staerke-ansicht-liga">Liga-Vergleich</button>
                    </span>
                  </div>
                  {staerkeAnsicht === "kader" ? (
                    <div className="ks-leiste"><span className="gk">Sortierung</span>
                      <span className="sortwahl" role="group" aria-label="Sortierung der Disziplinen" data-testid="tm-staerke-sort">
                        {STAERKE_SORTEN.map((o) => (
                          <button type="button" key={o.id} className={staerkeSort === o.id ? "an" : ""} aria-pressed={staerkeSort === o.id} title={o.titel} onClick={() => waehleStaerkeSort(o.id)} data-testid={`tm-staerke-sort-${o.id}`}>{o.text}{staerkePfeil(o.id)}</button>
                        ))}
                      </span>
                    </div>
                  ) : null}
                  {staerkeAnsicht === "liga" ? (
                    <LigaVergleichTafel
                      zeilen={ligaVergleich}
                      disziplinNamen={disziplinNamen}
                      teamName={(id) => teams.find((t) => t.teamId === id)?.name ?? id}
                      aktiveDisziplin={disziplin}
                      onDisziplin={waehleDisziplin}
                      standardSortierung="rang"
                    />
                  ) : (
                    <div className="ks" data-testid="tm-kaderstaerke">
                      <div className="kz kopf">
                        <span title="Disziplin · bei „Standard“ nach Achse gruppiert">Disziplin</span>
                        <span title="An welchen Spieltagen die Disziplin in dieser Saison drankommt">Spieltag</span>
                        <span title="Einsatz-Slots je Auftritt (höchstens 6)"><KuerzelHover kuerzel="Slots" /></span>
                        <span role="button" style={{ cursor: "pointer" }} title="Kaderstärke: Ø der besten 6 (Skala 20 bis 90), grün = mit dem gewählten Spieler · Klick sortiert" onClick={() => waehleStaerkeSort("staerke")} data-testid="tm-staerke-kopf-staerke">Stärke Ø6{staerkePfeil("staerke")}</span>
                        <span role="button" style={{ cursor: "pointer" }} title="Rang in der Liga · 1 = stärkstes Team · Klick sortiert" onClick={() => waehleStaerkeSort("rang")} data-testid="tm-staerke-kopf-rang">Rang{staerkePfeil("rang")}</span>
                        <span title={fokus ? `Rang mit ${fokus.item.name} im Kader` : "Rang mit dem gewählten Spieler im Kader"} data-testid="tm-staerke-kopf-mit">{fokus ? (fokus.item.name.split(" ")[0]!.length <= 7 ? `mit ${fokus.item.name.split(" ")[0]}` : "mit ihm") : ""}</span>
                      </div>
                      {disziplinReihenfolge.map((d, idx) => {
                        const w = fokusWirkungen.find((x) => x.disziplinId === d);
                        const v = eigeneKaderStaerken[d] ?? 20;
                        const vn = w?.staerkeNachherMitte ?? v;
                        // Ohne gewählten Spieler (Suche ohne Treffer) gibt es keine Wirkung; der Rang des eigenen Teams steht trotzdem.
                        const r = w?.vorher ?? staerkeRaenge[d]!;
                        const b = bedarf[d];
                        const u = bedarfUrteil({ eintrag: b, schnittVorkommen: bedarfSchnitt, rang: r, ligaGroesse: ligaTeamIds.length });
                        const achse = achseDerDisziplin(d);
                        const neueGruppe = staerkeSort === "liste" && achse && (idx === 0 || achseDerDisziplin(disziplinReihenfolge[idx - 1]!) !== achse);
                        return (
                          <Fragment key={d}>
                            {neueGruppe ? <div className="kg" style={{ color: ACHSEN_FARBE_HEX[achse!], borderColor: ACHSEN_FARBE_HEX[achse!] }} data-testid="tm-staerke-gruppe"><b>{achse}</b></div> : null}
                            <button type="button" className={`kz${d === disziplin ? " an" : ""}`} onClick={() => waehleDisziplin(d)} title={`${disziplinNamen[d]}: ${spielplanLang(b, slotsGesamt)}. ${u.text}. Markt nach ${disziplinNamen[d]} ausrichten`} data-testid={`tm-disziplin-${d}`}>
                              <PassendText mindest={0.55} className="n" style={achse ? { borderLeft: `3px solid ${ACHSEN_FARBE_HEX[achse]}` } : undefined}><i className={`bd ${u.art}`} /><DisziplinIkon disciplineId={d} label={disziplinNamen[d]} size="1.05em" />{disziplinNamen[d]}</PassendText>
                              <span className="t sz">{spielplanKurz(b).replace(/^ST /, "")}</span>
                              <span className="t sz" data-testid="tm-slots-zelle">
                                {b && b.auftritte.length > 0
                                  ? b.auftritte.map((a, ai) => (
                                      <Fragment key={ai}>
                                        {ai > 0 ? " · " : ""}
                                        <span className={istGrosseDisziplin(a.slots) ? "gross" : undefined} data-gross={istGrosseDisziplin(a.slots) ? "1" : undefined}>{a.slots ?? "?"}</span>
                                      </Fragment>
                                    ))
                                  : "–"}
                              </span>
                              <span className="stk" aria-label={`Stärke ${de(v)}`}>
                                <span className="bal"><i className="z" style={{ width: `${begrenze(vn - 20, 0, 70) / 0.7}%` }} /><i style={{ width: `${begrenze(v - 20, 0, 70) / 0.7}%` }} /></span>
                                <b className="t">{de(v)}</b>
                              </span>
                              <span className={`r t ${r <= 4 ? "gutr" : r >= 12 ? "schl" : ""}`}>{r}.</span>
                              <span className={`w t ${w && w.nachherBest < w.vorher ? "auf" : w && w.nachherSchlecht > w.vorher ? "ab" : "gl"}`}>
                                {w && fokus ? (w.nachherBest < w.vorher ? rangText(w.nachherBest, w.nachherSchlecht) : w.nachherSchlecht > w.vorher ? `▼ ${rangText(w.nachherBest, w.nachherSchlecht)}` : "gleich") : ""}
                              </span>
                            </button>
                          </Fragment>
                        );
                      })}
                    </div>
                  )}
                  <div className="mfuss" data-testid="tm-bedarf-hinweis">
                    <span><b>{disziplinNamen[disziplin]}</b>: {spielplanLang(bedarf[disziplin], slotsGesamt)} · Rang {fokusWirkungen.find((x) => x.disziplinId === disziplin)?.vorher ?? staerkeRaenge[disziplin]}. {fokusBedarf.text}</span>
                    <span className="stumm" data-testid="tm-slots-legende" tabIndex={0} title={staerkeAnsicht === "liga" ? "Streifen = alle Teams, stärkstes links, gold = ich · Rang 1 = stärkstes Team" : "Spieltag = wann sie drankommt · Slots = Einsatzplätze je Auftritt · goldene Zahl = 5 oder 6 Slots, Sieg bringt 3 Punkte"} style={{ cursor: "help" }}>Legende ⓘ</span>
                  </div>
                </section>

            <section className="pan mks-liste" id="m-liste" aria-label="Markt" {...tastenListe('[data-testid="tm-zeile"]', { haupt: true })}>
              <div className="fl">
                <input placeholder="Name, Klasse, Rasse" value={suche} onChange={(e) => { setSuche(e.target.value); setBlatt(0); }} aria-label="Suche" data-testid="tm-suche" />
                <button type="button" className={`fc${nurHebt ? " an" : ""}`} aria-pressed={nurHebt} onClick={() => { setNurHebt((v) => !v); setBlatt(0); }} title={`Könnte deinen Platz in ${disziplinNamen[disziplin]} heben (obere Grenze der sichtbaren Spanne)`} data-testid="tm-filter-hebt">hebt meinen Platz</button>
                <button type="button" className={`fc${nurBezahlbar ? " an" : ""}`} aria-pressed={nurBezahlbar} onClick={() => { setNurBezahlbar((v) => !v); setBlatt(0); }} title="Ablöse aus dem Transfertopf und Gehalt aus dem Gehaltstopf" data-testid="tm-filter-bezahlbar">bezahlbar</button>
                <button type="button" className={`fc${fitMin >= 0 ? " an" : ""}`} aria-pressed={fitMin >= 0} onClick={() => { setFitMin((v) => (v >= 0 ? FIT_AUS : 0)); setBlatt(0); }} title="Nur Spieler mit Team-Fit über 0. Höhere Schwellen stehen unter „Filter“." data-testid="tm-filter-passt">passt zu uns{fitMin > 0 ? ` > ${fitMin}` : ""}</button>
                <button type="button" className={`fc${nurMerkliste ? " an" : ""}`} aria-pressed={nurMerkliste} onClick={() => { setNurMerkliste((v) => !v); setBlatt(0); }} data-testid="tm-filter-gemerkt">★ gemerkt</button>
                <button type="button" className={`fc${nurVereinslos ? " an" : ""}`} aria-pressed={nurVereinslos} onClick={() => { setNurVereinslos((v) => !v); setBlatt(0); }} title="Nur Spieler ohne Team und ohne Vertrag." data-testid="tm-filter-vereinslos">vereinslos</button>
                <span className="sp" />
                {pins.length > 0 ? <button type="button" className="knopf klein" onClick={() => setDialog({ art: "vergleich" })} data-testid="tm-vergleich-oeffnen">Vergleich ({pins.length})</button> : null}
                <button type="button" className={`knopf klein mks-filterknopf${weitereOffen || filterZusatz > 0 ? " an" : ""}`} aria-expanded={weitereOffen} onClick={() => setWeitereOffen((v) => !v)} data-testid="tm-weitere-filter">Filter{filterZusatz > 0 ? ` · ${filterZusatz}` : ""}</button>
              </div>
              {weitereOffen ? (
                <>
                  <div className="mks-grund" onClick={() => setWeitereOffen(false)} />
                  <div className="mks-pop mks-pop-filter pan" data-testid="tm-filterfenster">
                    <div className="fl">
                      {bekannte ? (
                        <button type="button" className={`fc${nurBekannte ? " an" : ""}`} aria-pressed={nurBekannte} onClick={() => { setNurBekannte((v) => !v); setBlatt(0); }} title="Nur Spieler, die jemanden aus deinem Kader kennen (Freund oder Feind)." data-testid="tm-filter-bekannte">
                          {BEKANNT_FILTER_TEXT} · {bekanntAnzahl}
                        </button>
                      ) : null}
                      {hatListe ? (
                        <>
                          <button type="button" className={`fc${nurGelistet ? " an" : ""}`} aria-pressed={nurGelistet} onClick={() => { setNurGelistet((v) => !v); setBlatt(0); }} title="Nur Spieler, die ihr Klub auf die Transferliste gesetzt hat, egal in welchem Land. Die Liste ist ein Signal, kein Verkauf: verhandelt wird wie immer." data-testid="tm-filter-gelistet">Wird angeboten · {angebotAnzahl}</button>
                          {nurGelistet && angebotsLaender.length > 1 ? (
                            <button type="button" className={`fc${angebotLand ? " an" : ""}`} onClick={() => { setAngebotLand((v) => angebotsLaender[(angebotsLaender.indexOf(v) + 1) % angebotsLaender.length] ?? ""); setBlatt(0); }} title="Klick wechselt das Land der anbietenden Klubs: alle, unsere Liga, dann die Länder im Ausland." data-testid="tm-filter-angebot-land">
                              {angebotLand === "" ? "alle Länder" : angebotLand === UNSERE_LIGA ? "unsere Liga" : angebotLand}
                            </button>
                          ) : null}
                        </>
                      ) : null}
                      <button type="button" className={`fc${fitNegativ ? " an" : ""}`} onClick={() => { setFitNegativ((v) => !v); setBlatt(0); }} aria-pressed={fitNegativ} title="Standard: nur Spieler mit passendem Team-Fit (0 oder besser) und Mercenaries. Der Schalter blendet auch die mit negativem Fit ein." data-testid="tm-fit-negativ">
                        Negativer Fit {fitNegativ ? "eingeblendet" : "ausgeblendet"}{!fitNegativ && fitAusgeblendet > 0 ? ` · ${fitAusgeblendet}` : ""}
                      </button>
                      <button type="button" className={`fc${fitMin >= 0 ? " an" : ""}`} onClick={() => { setFitMin((v) => naechsteFitSchwelle(v)); setBlatt(0); }} title="Klick: Fit größer als 0, 5, 10, 15, 20, dann aus. Mercenaries bleiben als Ausnahme sichtbar." data-testid="tm-fit-min">
                        Fit{fitMin >= 0 ? ` > ${fitMin}` : " > X"}
                      </button>
                    </div>
                    <div className="fl">
                      <span className="gk" title="Klick auf eine Achse: Mindestwert für diese Achse festlegen.">Mindestwert je Achse</span>
                      {MARKT_ACHSEN.map((a) => {
                        const min = filter.achsenMin[a];
                        return (
                          <button
                            type="button"
                            key={a}
                            className={`fc${min != null ? " an" : ""}`}
                            data-testid={`tm-achse-${a}`}
                            title="Klick: mindestens 58, 64, 70, 76, 82 Punkte, dann aus."
                            onClick={() => {
                              setFilter((alt) => {
                                const achsenMin = { ...alt.achsenMin };
                                const next = naechsteMindestNote(achsenMin[a]);
                                if (next == null) delete achsenMin[a];
                                else achsenMin[a] = next;
                                return { ...alt, achsenMin };
                              });
                              setBlatt(0);
                            }}
                          >
                            {ACHSEN_LABEL[a]}{min != null ? ` ≥ ${mindestAchsenZahlLabel(min)}` : ""}
                          </button>
                        );
                      })}
                      <GeschlechtChips filter={filter} onChange={(f) => { setFilter(f); setBlatt(0); }} />
                    </div>
                    <WeitereFilterPanel filter={filter} ohneGeschlecht rassen={rassen} alsZahl={hatSpannen} onChange={(f) => { setFilter(f); setBlatt(0); }} />
                    <div className="fl">
                      <span className="gk">Sortierung</span>
                      {SORT_KNOEPFE.filter((k) => k !== "schnaeppchen" || hatListe).map((k) => (
                        <button type="button" key={k} className={`fc${sortierung === k ? " an" : ""}`} onClick={() => sortiereNach(k)} data-testid={`tm-sort-${k}`}>{SORT_LABEL[k]}{kopfPfeil(k)}</button>
                      ))}
                    </div>
                    <div className="fl">
                      <span className="gk">Bilder</span>
                      {TM_BILDSTUFEN.map((st) => (
                        <button type="button" key={st.id} className={`fc${spalten.breiten.por === st.u ? " an" : ""}`} aria-pressed={spalten.breiten.por === st.u} onClick={() => spalten.waehleBreite("por", st.u)} data-testid={`tm-bilder-${st.id}`}>{st.text}</button>
                      ))}
                      <button type="button" className={`fc${spalten.angepasst ? " an" : ""}`} onClick={spalten.zuruecksetzen} title="Spaltenbreiten und Porträtgröße auf Standard" data-testid="tm-spalten-zuruecksetzen">Spalten ↺</button>
                      <span className="sp" />
                      <button type="button" className="fc" onClick={filterZuruecksetzen}>Filter zurücksetzen</button>
                      <button type="button" className="fc" onClick={() => setWeitereOffen(false)}>Schließen</button>
                    </div>
                  </div>
                </>
              ) : null}
              <div ref={setLineal} aria-hidden="true" style={{ position: "absolute", visibility: "hidden", height: 0, width: "calc(10 * var(--u))" }} />
              <div ref={setTabelle} className={`mt sl tm${spalten.zeilenMin > 0 ? " pg" : ""}${eng ? " eng" : ""}`} style={{ ["--zeilen" as string]: proSeite, ["--spalten" as string]: tmVorlage, ["--minbreite" as string]: `calc(${tmMinBreite} * var(--u))`, ["--zmin" as string]: spalten.zeilenMin > 0 ? `calc(${spalten.zeilenMin} * var(--u))` : "0px", ["--pw" as string]: tmBreiten.por }} data-testid="tm-tabelle">
                <div className="mz kopf">
                  <span className={`kopfsp ${sortierung === "name" || sortierung === "team" ? "so" : ""}`} style={{ gridColumn: "1 / 3" }}>
                    <span role="button" title="Klick sortiert nach Namen" onClick={() => sortiereNach("name")} data-testid="tm-kopf-name">Spieler{kopfPfeil("name")}</span>
                    <span role="button" title="Klick sortiert: Teams A–Z, Vereinslose danach · nochmal klicken dreht die Richtung" onClick={() => sortiereNach("team")} data-testid="tm-kopf-team">{"\u00a0· Klub"}{kopfPfeil("team")}</span>{griff("por")}{griff("nm")}
                  </span>
                  <span className={`mi ${sortierung === "alter" ? "so" : ""}`} role="button" title="Alter in Jahren · Klick sortiert (jüngste zuerst), nochmal klicken dreht die Richtung" onClick={() => sortiereNach("alter")} data-testid="tm-kopf-alter">Alter{kopfPfeil("alter")}{griff("alt")}</span>
                  <span className={`mi ${sortierung === "eignung" ? "so" : ""}`} role="button" title={`Eignung in ${disziplinNamen[disziplin]} (Spanne bei ungescouteten Spielern)${bedarf[disziplin] ? ` · ${spielplanKurz(bedarf[disziplin]).replace(/^ST /, "Spieltag ")} · Slots ${slotsKurz(bedarf[disziplin])}` : ""}`} onClick={() => sortiereNach("eignung")} data-testid="tm-kopf-eignung">{disziplinNamen[disziplin]}{kopfPfeil("eignung")}{griff("eg")}</span>
                  <span className="axk">{MARKT_ACHSEN.map((a) => <i key={a} role="button" title={`${ACHSEN_LABEL[a]}-Summe · Klick sortiert, nochmal klicken dreht die Richtung`} className={sortierung === a ? "so" : ""} style={{ color: ACHSEN_FARBE_HEX[a] }} onClick={() => sortiereNach(a)} data-testid={`tm-kopf-${a}`}>{ACHSEN_LABEL[a]}{kopfPfeil(a)}</i>)}{griff("ax")}</span>
                  <span className={`mi ${sortierung === "fit" ? "so" : ""}`} role="button" title="Team-Fit zu deinem Kader · Klick sortiert, nochmal klicken dreht die Richtung" onClick={() => sortiereNach("fit")} data-testid="tm-kopf-fit">Passt{kopfPfeil("fit")}{griff("fit")}</span>
                  <span className={`re ${sortierung === "abloese" || sortierung === "schnaeppchen" ? "so" : ""}`} role="button" title="Was der Verkäufer verlangt: Ablöseforderung, dazu bei Vereinslosen das Handgeld · Klick sortiert, günstigste zuerst" onClick={() => sortiereNach("abloese")} data-testid="tm-kopf-abloese">Ablöse{kopfPfeil("abloese")}{griff("abl")}</span>
                  <span className={`re ${sortierung === "gehalt" ? "so" : ""}`} role="button" title="Gehalt je Saison, klein je Spieltag" onClick={() => sortiereNach("gehalt")} data-testid="tm-kopf-gehalt">Gehalt{kopfPfeil("gehalt")}{griff("geh")}</span>
                  <span className={`mi ${sortierung === "vertrag" ? "so" : ""}`} role="button" title="Vertragsende · Klick sortiert (läuft zuerst aus)" onClick={() => sortiereNach("vertrag")} data-testid="tm-kopf-vertrag">Vertrag{kopfPfeil("vertrag")}{griff("vt")}</span>
                  <span className="mi" title="Merken (Wunschliste)">Merken</span>
                </div>
                {feed.busy && sichtbar.length === 0 && <div className="tmk-leer">Transfermarkt wird geladen …</div>}
                {feed.fehler && <div className="tmk-leer w">{feed.fehler}</div>}
                {!feed.busy && !feed.fehler && sichtbar.length === 0 && <div className="tmk-leer">Keine Spieler für diese Filter.</div>}
                {sichtbar.map((z) => {
                  const it = z.item;
                  const wert = z.sicht.disziplinen[disziplin];
                  const teamZelle = teamAnzeige(it);
                  const vertrag = vertragAnzeige(it);
                  const forderung = forderungAnzeige(it);
                  const teuer = cash != null && forderung.gesamt != null && forderung.gesamt > cash;
                  const bild = bildUrlVon(it);
                  const istFokus = fokus?.item.playerId === it.playerId;
                  const ligaDesKlubs = it.transferliste ? (it.transferliste.land?.name ?? (alterKontext ? ligaDerSaisonVon(alterKontext, it.transferliste.teamId)?.replace("liga", "Liga ") : null) ?? "") : "";
                  const alter = alterVon(it.playerId);
                  const grenzen = props.stufenGrenzen?.[spalteDisziplin(disziplin)] ?? null;
                  const schnaeppchen = sortierung === "schnaeppchen" && it.transferliste?.schnaeppchen != null && !(it.transferliste.wunschpreis != null && mwVerschleiert(it.marktwertSpanne)) ? it.transferliste.schnaeppchen : null;
                  return (
                    <div key={it.playerId} className={`mz${istFokus ? " an" : ""}`} onClick={() => zeilenKlick(z)} title={istFokus ? "Ausgewählt · Enter oder Klick auf den Namen öffnet das Profil" : "Klick wählt aus, Klick auf den Namen öffnet das Profil"} aria-selected={istFokus} data-testid="tm-zeile" data-player-id={it.playerId}>
                      {bild ? <NamenLink als="span" className="durch-link" onOpen={() => nameKlickAuswahlUndProfil(it.playerId, true, () => waehle(it.playerId, it.name), profilOeffnen)} titel="Spielerprofil öffnen"><img className="por" src={bild} alt="" loading="lazy" data-testid="tm-portrait" onMouseEnter={(e) => vorschau.zeige(e.currentTarget, vorschauDaten(it, z.sicht, bild, props.stufenGrenzen))} onMouseLeave={vorschau.verstecke} /></NamenLink> : <span className="por" />}
                      <span className="nm">
                        <PassendText as="b" mindest={0.6}><NamenLink als="span" onOpen={() => nameKlickAuswahlUndProfil(it.playerId, true, () => waehle(it.playerId, it.name), profilOeffnen)} titel={`${it.name} · Spielerprofil öffnen`} testId="tm-profil-link">{it.name}</NamenLink></PassendText>
                        <small><KlassenFarbTag className={it.className} mitAchse={false} />{auftragsFunde.has(it.playerId) ? <span className="tag g" title="Fund aus einem Scouting-Auftrag deines Teams" data-testid="tm-auftrag-fund">Fund</span> : null}<BekanntZeichen kandidatId={it.playerId} kandidatName={it.name} bekannte={bekannte?.get(it.playerId)} /><LeidenMarken gameState={alterKontext} playerId={it.playerId} viewerTeamId={teamId} groesse={14} /></small>
                        <small className={`klub${teamZelle.art === "vereinslos" ? " frei" : ""}`} title={`${teamZelle.hover}${ligaDesKlubs ? ` · ${ligaDesKlubs}` : ""}`} data-testid="tm-team"><span className="rs">{teamZelle.text}</span></small>
                      </span>
                      <span className="mi" title={alter != null ? `${alter} Jahre alt` : "Alter noch nicht bekannt"} data-testid="tm-alter"><b className={`t${alter != null && alter >= 34 ? " alt" : ""}`}>{alter ?? "—"}</b></span>
                      <span className="eg" title={wert ? (wert.exakt ? "Eignung (gescoutet)" : `Eignung als Stufe ${wert.text} (Scouting-Stufe ${z.sicht.stufe}); Scouten schärft das Bild`) : "unbekannt"}>
                        <span className="bal">
                          <WertBalken ueber wert={wert?.von ?? null} laenge={wert?.schaetzung ?? null} skala="liga" grenzen={grenzen} feldName="deiner Liga" />
                          {wert && wert.von != null && wert.bis != null && !wert.exakt ? <u style={{ left: `${Math.min(wert.von, 99)}%`, width: `${Math.max(1, Math.min(wert.bis + 1, 100) - Math.min(wert.von, 99))}%` }} /> : null}
                        </span>
                        <WertKaestchen wert={wert?.von ?? null} text={eignungText(z.sicht, disziplin)} nebel={!!wert && !wert.exakt} skala="liga" grenzen={grenzen} feldName="deiner Liga" ohneHover />
                      </span>
                      <span className="ax t">
                        {MARKT_ACHSEN.map((a) => {
                          const sw = z.sicht.achsen[a];
                          return <WertKaestchen key={a} wert={sw.summe} text={sw.anzeige ?? "?"} nebel={!sw.exakt} skala="liga" grenzen={props.stufenGrenzen?.[a] ?? null} feldName="deiner Liga" tip={`${ACHSEN_LABEL[a]}-Summe`} ohneHover />;
                        })}
                      </span>
                      <FitZelle item={it} />
                      <span className={`re fo ${teuer ? "zt" : ""}`} title={`${forderung.hover}${teuer ? " Das liegt über deiner Kasse." : ""}`} data-testid="tm-forderung">
                        <b className="t">{forderung.text}{(forderung.betrag ?? 0) > 0 ? <em> C</em> : null}</b>
                        {schnaeppchen != null ? <small data-testid="tm-schnaeppchen">{de(schnaeppchen, 2)} × Marktwert</small> : it.transferliste ? <small data-testid="tm-preisvorstellung">{it.transferliste.wunschpreis != null ? "Wunschpreis" : "Preis offen"}</small> : forderung.handgeld > 0 ? <small>+ {de(forderung.handgeld, 1)} Handgeld</small> : null}
                      </span>
                      {it.forderungMarkt ? (
                        <span className="re" title={it.forderungMarkt.hover} data-testid="tm-gehalt-jetzt">
                          <b className="t">{de(it.forderungMarkt.jetzt, 1)}</b>
                          <small><s>{de(it.forderungMarkt.normal, 1)}</s> · jetzt</small>
                        </span>
                      ) : (
                        <span className="re" data-testid="tm-gehalt"><b className="t">{gehaltOffen(it) ? "…" : gehaltSpanneText(it.salary ?? 0, it.gehaltSpanne)}</b><small>{gehaltOffen(it) ? "" : it.gehaltSpanne ? "je Saison" : `${de(jeSpieltag(it.salary) ?? 0, 2)}/Spieltag`}</small></span>
                      )}
                      <span className="mi" title={vertrag.hover} data-testid="tm-vertrag"><b className={`t${vertrag.art === "vereinslos" ? " frei" : ""}`} style={{ color: vertragsEndeFarbe(alterKontext, vertrag.bisSaison) }}>{vertrag.art === "vereinslos" ? "frei" : vertrag.bisSaison != null ? `S${vertrag.bisSaison}` : "—"}</b></span>
                      <span className="mi"><Stern an={merkliste.has(it.playerId)} titel="Merken (Wunschliste)" onClick={() => props.onToggleWishlist?.(it)} /></span>
                    </div>
                  );
                })}
              </div>
              {vorschau.karte}
              <div className="mfuss">
                <span><b className="t" style={{ color: "var(--tinte)" }}>{gefiltert.length}</b> von {feed.total} Spielern{feed.nachladen ? " · lädt weiter …" : ""}</span>
                <span className="sp" />
                {seiten > 1 && (
                  <>
                    <button type="button" onClick={() => setBlatt(seite - 1)} disabled={seite === 0} aria-label="Vorheriges Blatt">‹</button>
                    <span className="t">Blatt {seite + 1} / {seiten}</span>
                    <button type="button" onClick={() => setBlatt(seite + 1)} disabled={seite >= seiten - 1} aria-label="Nächstes Blatt">›</button>
                  </>
                )}
              </div>
            </section>

          <div className="mks-rechtsspalte">
            <button type="button" className={`mks-geld${gehaltUeber > 0 ? " ueber" : ""}`} aria-expanded={geldOffen} onClick={() => setGeldOffen((v) => !v)} title="Geld und Freigabe öffnen: Töpfe, Vorstand, Regler Transfer ↔ Gehalt" data-testid="tm-geld">
              {geld ? (
                <>
                  <span data-testid="tm-geld-abloese"><small>Ablöse frei</small><b className={`t ${geld.daten.transfer.frei <= 0 ? "minus" : ""}`}>{de(geld.daten.transfer.frei, 1)} C</b></span>
                  <span data-testid="tm-geld-gehalt"><small>Gehalt frei je Saison</small><b className={`t ${gehaltUeber > 0 ? "minus" : ""}`}>{gehaltUeber > 0 ? `${de(gehaltUeber, 1)} drüber` : `${de(geld.daten.gehalt.frei, 1)} C`}</b></span>
                </>
              ) : (
                <span data-testid="tm-geld-abloese"><small>Kasse</small><b className="t">{betragC(cash)}</b></span>
              )}
              <span data-testid="tm-geld-plaetze" title={`Freie Kaderplätze bis ${kaderLimit ?? "—"} (mit Zusagen)${entwicklungsHinweis ? `. Dazu ${entwicklungsHinweis}` : ""}`}><small>Kaderplätze frei</small><b className={`t ${plaetzeNachZusagen === 0 ? "minus" : ""}`}>{plaetzeNachZusagen ?? "—"}</b></span>
              <i aria-hidden="true">⇄</i>
            </button>
            {geldOffen ? (
              <>
                <div className="mks-grund" onClick={() => setGeldOffen(false)} />
                <section className="pan mks-pop mks-pop-geld" id="g-geld" aria-label="Geld und Freigabe">
                  <div className="pk"><h2>Geld &amp; Freigabe</h2><span className="sp" /><button type="button" onClick={() => setGeldOffen(false)}>Schließen</button></div>
                  <GeldFreigabeTafel
                    geld={geld}
                    kasse={cash}
                    teamGehalt={teamGehalt}
                    kader={kader}
                    kaderMin={kaderMin}
                    kaderWunsch={feed.teamContext?.playerOpt != null ? Math.max(kaderMin, Math.min(team?.rosterLimit ?? Infinity, Math.round(feed.teamContext.playerOpt))) : null}
                    freiePlaetze={freiePlaetze}
                    entwicklungsHinweis={entwicklungsHinweis}
                    ziel={geldZiel}
                    darfVerwalten={darfVerwalten}
                    onAktion={props.onVorstandAktion}
                  />
                </section>
              </>
            ) : null}
            <section className="pan mks-rechts" id="m-fokus" aria-label="Gewählter Spieler" data-testid="tm-fokus" {...tastenBereich()}>
            {fokus ? (
              <FokusSpieler
                z={fokus}
                disziplin={disziplin}
                disziplinNamen={disziplinNamen}
                kulisse={kulisse}
                wirkungen={fokusWirkungen}
                cash={cash}
                ueberKasse={ueberKasse}
                freigabeSperre={fokusSperre}
                platzSperre={fokusKlubVerhandlung ? null : fokusPlatz}
                freigabeHinweis={fokusPruefung?.hinweis ?? null}
                freigabeAktiv={geld != null}
                angleichPlan={fokusPlan}
                kannAngleichen={Boolean(darfVerwalten && props.onVorstandAktion)}
                onAngleichen={(plan) => void budgetAngleichen(plan)}
                nebelAus={nebelAus}
                kaufSperre={fokusEinstieg?.sperre ?? null}
                kannKaufen={fokusEinstieg?.kannKaufen ?? false}
                vormerkenMoeglich={fokusEinstieg?.vormerkenMoeglich ?? false}
                vormerkFenster={vormerkFensterName}
                vorgemerkt={Boolean(kaufVormerk?.vormerkungen?.some((v) => v.playerId === fokus.item.playerId))}
                zusage={
                  bestaetigungOffen(fokus.item.playerId)
                    ? { art: "bestaetigen", satz: `${pronomen(fokus.item.gender).Er} hat zugestimmt. Erst mit „Akzeptieren“ ist der Wechsel fest.` }
                    : zusageEigene(fokus.item.playerId)
                    ? { art: "eigene", satz: `Zugesagt: ${zusageWannSatz(pronomen(fokus.item.gender).Er, zusageFenster ?? { fenster: kaufVormerk?.naechstesFenster ?? "mitte", nachSpieltag: null })}` }
                    : zusageAnderswo(fokus.item.playerId)
                      ? { art: "anderswo", satz: `${pronomen(fokus.item.gender).Er} hat sich schon mit einem anderen Klub geeinigt.` }
                      : zusageFenster && !sofortMoeglich && !fokus.item.transferliste
                        ? { art: "moeglich", satz: zusageWannSatz(pronomen(fokus.item.gender).Er, zusageFenster) }
                        : null
                }
                konkurrenz={props.profilHost ? konkurrenzVormerkung(props.profilHost.gameState, teamId, fokus.item.playerId) : null}
                vormerkFehler={kaufVormerkFehler}
                onVormerken={() => void ladeKaufVormerkung("vormerken", fokus.item.playerId)}
                onVormerkZurueck={() => void ladeKaufVormerkung("zuruecknehmen", fokus.item.playerId)}
                gemerkt={merkliste.has(fokus.item.playerId)}
                angeheftet={pins.includes(fokus.item.playerId)}
                onVerhandeln={() => verhandeln(fokus.item)}
                onVergleichen={() => pinne(fokus.item.playerId)}
                onErstVerkaufen={() => setAnsicht("verkauf")}
                onDetails={() => profilOeffnen(fokus.item.playerId)}
                onMerken={() => props.onToggleWishlist?.(fokus.item)}
                eigene={eigeneFuerPanel}
                kader={kader ?? eigeneFuerPanelAnzahl}
                kaderPflicht={kaderMin}
                kaderWunsch={feed.teamContext?.playerOpt ?? null}
                kaderMax={entwicklungsKader?.normalMax ?? team?.rosterLimit ?? 14}
                entwicklungsPlaetze={entwicklungsKader?.plaetze ?? 0}
                kasse={kasseAnsicht}
                handgeld={fokus.item && !fokusZugesagt ? forderungAnzeige(fokus.item).handgeld : 0}
                onProfil={profilOeffnen}
                muedeVorschau={muedeVorschau}
                muedeHeute={muedeHeute}
                eigeneSpieler={eigeneSpieler}
                klubText={fokus.item.transferliste?.teamName ?? "vereinslos"}
                klubLogo={fokus.item.transferliste ? getStaticTeamLogoUrl(fokus.item.transferliste.teamId) : null}
                alter={alterVon(fokus.item.playerId)}
                weg={bauWege(fokus.sicht, disziplin, matrixStandFuer(tischStand))}
                achsen={vorschauDaten(fokus.item, fokus.sicht, null, props.stufenGrenzen).achsen}
                bekannte={bekannte?.get(fokus.item.playerId)}
              />
            ) : (
              <div className="tmk-leer">Wähle einen Spieler in der Liste.</div>
            )}
            </section>
          </div>
        </div>
      )}

      {ansicht === "vorgemerkt" && (
        <VormerkListe
          saveId={defaultSaveId}
          teamId={teamId}
          controlMode={controlMode}
          roomContext={props.roomContext}
          darfVerwalten={darfVerwalten}
          onAnzahl={setVormerkAnzahl}
        />
      )}

      {(ansicht === "verkauf" || ansicht === "vertraege") && (
        <KaderAnsichten
          modus={ansicht === "verkauf" ? "verkauf" : "vertrag"}
          {...{
            saveId: defaultSaveId,
            seasonId: defaultSeasonId,
            teamId,
            source,
            controlMode,
            roomContext: props.roomContext,
          }}
          teamKuerzel={team?.shortCode ?? ""}
          rosterRows={rosterRows.filter((r) => r.teamId === teamId)}
          spieler={staerkeSpieler}
          staerken={staerken}
          verletzt={verletzt}
          disziplinNamen={disziplinNamen}
          disziplinIds={DISZIPLINEN}
          playerRatingsById={props.playerRatingsById}
          openTransferliste={props.openTransferliste}
          cash={cash}
          teamGehalt={teamGehalt}
          kaderMin={kaderMin}
          freigabeQuote={null /* Verkaufserlöse sind im gemeinsamen Fenster je nach Stempel frei (verkaufserloeseFreiAnteil): hier keine eigene Quote rechnen */}
          darfVerwalten={darfVerwalten}
          kannVerkaufen={Boolean(darfVerwalten && (transferWindow?.canSell ?? true))}
          verkaufSperre={!darfVerwalten ? "Dieses Team ist nur zum Ansehen freigegeben." : !(transferWindow?.canSell ?? true) ? `Transferfenster: ${transferWindow?.phaseLabel ?? "geschlossen"}.` : null}
          onVerlaengern={(playerId) => setDialog({ art: "verl", id: playerId })}
          onProfil={profilOeffnen}
          onFertig={async (art, text) => {
            setHinweis(text);
            if (art === "verkauf") await props.onSellCompleted?.({ teamId });
            else await props.onRenewCompleted?.({ teamId });
            setNeuLaden((n) => n + 1);
          }}
        />
      )}

      {klubVerhandlungId && props.angebotWeg && props.profilHost ? (
        <KlubVerhandlung
          hostProps={props.profilHost}
          playerId={klubVerhandlungId}
          weg={props.angebotWeg}
          onZu={() => { setDialog(null); props.onCloseOfferPanel?.(); }}
          onAnTisch={() => setDialog(null)}
        />
      ) : null}

      {dialog?.art === "kauf" && !klubVerhandlungId && (() => {
        const z = zeilen.find((x) => x.item.playerId === dialog.id);
        if (!z) return null;
        const d = dialogDatenFuerKauf(z);
        return (
          <VerhandlungsTisch
            modus="kauf"
            saveId={defaultSaveId}
            seasonId={defaultSeasonId}
            teamId={teamId}
            teamName={team?.name ?? team?.shortCode ?? ""}
            source={source}
            controlMode={controlMode}
            roomContext={props.roomContext}
            playerId={z.item.playerId}
            fit={z.item.fit ?? null}
            mercenary={Boolean(z.item.mercenary)}
            name={z.item.name}
            geschlecht={z.item.gender}
            klasse={z.item.className}
            rasse={z.item.race}
            bildUrl={bildUrlVon(z.item)}
            kulisseUrl={kulisse}
            disziplinName={disziplinNamen[disziplin]}
            eignungText={d.text}
            achsen={vorschauDaten(z.item, z.sicht, null, props.stufenGrenzen).achsen}
            wirkungen={d.wirk}
            sofort={sofortMoeglich && sofortLage.moeglich ? {
              abSpieltag: sofortLage.abSpieltag,
              spieltageRest: sofortTag ? Math.max(0, sofortTag.gesamt - (sofortLage.abSpieltag ?? sofortTag.nummer) + 1) : 0,
              spieltageGesamt: sofortTag?.gesamt ?? 0,
              vormerkFenster: kaufVormerkenMoeglich || zusageMoeglich ? vormerkFensterName : null,
              onVormerken: () => ladeKaufVormerkung("vormerken", z.item.playerId),
            } : null}
            fenster={zusageFenster && !z.item.transferliste ? {
              satz: zusageWannSatz(pronomen(z.item.gender).Er, zusageFenster),
              onZusagen: async (vertrag) => {
                const meldung = await ladeKaufVormerkung("vormerken", z.item.playerId, vertrag);
                if (meldung) return meldung;
                setHinweis(`${z.item.name} hat zugesagt. ${zusageWannSatz(pronomen(z.item.gender).Er, zusageFenster)}`);
                setNeuLaden((n) => n + 1);
                await props.onZusage?.({ teamId });
                return null;
              },
            } : null}
            abschluss={abschlussRegel ? {
              kontext: { saveId: defaultSaveId, teamId, controlMode, roomContext: props.roomContext },
              offen: bestaetigungOffen(z.item.playerId),
              onZugestimmt: async (vertrag, wann) => {
                const meldung = await ladeKaufVormerkung("vormerken", z.item.playerId, vertrag, wann);
                if (!meldung) await props.onZusage?.({ teamId });
                return meldung;
              },
              onFertig: (ergebnis, ansicht) => {
                setDialog(null);
                props.onCloseOfferPanel?.();
                setHinweis(ergebnis === "abgebrochen" ? `${z.item.name}: abgebrochen, das kostet nichts.` : `${z.item.name} ist fest, der Wechsel kommt ${ansicht.wann}.`);
                void ladeKaufVormerkung("lesen");
                void props.onZusage?.({ teamId });
                setNeuLaden((n) => n + 1);
              },
            } : null}
            disziplinNamen={disziplinNamen}
            cash={cash}
            teamGehalt={teamGehalt}
            kader={kader}
            kaderMin={kaderMin}
            gesperrtGrund={kaufSperre ?? (zusageEigene(z.item.playerId) ? "Er hat dir schon zugesagt." : zusageAnderswo(z.item.playerId) ? "Er hat sich schon mit einem anderen Klub geeinigt." : null) ?? platzSperre(z.item.playerId) ?? (abloeseFuerKauf(z.item) != null && cash != null && (abloeseFuerKauf(z.item) ?? 0) > cash + (zusageFenster ? (geld?.daten.festeVerkaeufe?.erloes ?? 0) : 0) ? "Die Kasse reicht nicht für diese Ablöse. Erst verkaufen, dann verhandeln." : null)}
            geld={geld}
            onVorstandAktion={props.onVorstandAktion ?? null}
            darfVerwalten={darfVerwalten}
            onErstVerkaufen={() => { setDialog(null); setAnsicht("verkauf"); }}
            onSchliessen={() => { gehaelter.vergiss(z.item.playerId); setDialog(null); props.onCloseOfferPanel?.(); }}
            onAbgeschlossen={async ({ gameStateAfter }) => {
              setDialog(null);
              props.onCloseOfferPanel?.();
              setHinweis(sofortMoeglich && sofortLage.moeglich && sofortLage.abSpieltag != null ? `${z.item.name} ist verpflichtet und ab Spieltag ${sofortLage.abSpieltag} einsetzbar.` : `${z.item.name} ist verpflichtet.`);
              await props.onBuyCompleted?.({ teamId, gameStateAfter });
              setFokusId(null);
              setNeuLaden((n) => n + 1);
            }}
          />
        );
      })()}

      {dialog?.art === "verl" && dialog.id && teamId && tischMitSpieler && tischStand && defaultSaveId ? (
        <VerlaengerungsTischHost
          subjekt={{ teamId, playerId: dialog.id, playerName: rosterRows.find((r) => r.playerId === dialog.id && r.teamId === teamId)?.name ?? dialog.id }}
          gameState={tischStand}
          saveId={defaultSaveId}
          source={source}
          controlMode={controlMode}
          roomContext={props.roomContext}
          onSchliessen={() => setDialog(null)}
          onAbgeschlossen={async () => {
            setDialog(null);
            await props.onRenewCompleted?.({ teamId });
            setNeuLaden((n) => n + 1);
          }}
        />
      ) : null}

      {dialog?.art === "verl" && !tischMitSpieler && (() => {
        const reihe = rosterRows.find((r) => r.playerId === dialog.id && r.teamId === teamId);
        if (!reihe) return null;
        return (
          <VerhandlungsTisch
            modus="verl"
            saveId={defaultSaveId}
            seasonId={defaultSeasonId}
            teamId={teamId}
            teamName={team?.name ?? team?.shortCode ?? ""}
            source={source}
            controlMode={controlMode}
            roomContext={props.roomContext}
            playerId={reihe.playerId}
            name={reihe.name}
            geschlecht={reihe.gender}
            klasse={reihe.className}
            rasse={reihe.race ?? ""}
            bildUrl={reihe.portraitUrl ?? null}
            kulisseUrl={kulisse}
            disziplinName={disziplinNamen[disziplin]}
            eignungText={null}
            wirkungen={DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, null))}
            raengeWennErGeht={DISZIPLINEN.map((d) => wirkungOhneSpieler({ spieler: staerkeSpieler, staerken, teamId, disziplinId: d, playerId: reihe.playerId, ausgeschlossen: verletzt }))}
            erwartetePp={besteEignungMitPp(reihe.disciplineRatings, disziplinNamen)}
            disziplinNamen={disziplinNamen}
            cash={cash}
            teamGehalt={teamGehalt}
            kader={kader}
            kaderMin={kaderMin}
            aktuellesGehalt={reihe.salary}
            gesperrtGrund={null}
            geld={geld}
            onVorstandAktion={props.onVorstandAktion ?? null}
            darfVerwalten={darfVerwalten}
            onSchliessen={() => setDialog(null)}
            onAbgeschlossen={async () => {
              setDialog(null);
              setHinweis(`${reihe.name}: Vertrag verlängert.`);
              await props.onRenewCompleted?.({ teamId });
              setNeuLaden((n) => n + 1);
            }}
            onFreigegeben={async () => {
              setDialog(null);
              setHinweis(`${reihe.name}: ${vkWegAktivFuer(alterKontext) ? "freigegeben." : "verkauft."}`);
              await props.onRenewCompleted?.({ teamId });
              setNeuLaden((n) => n + 1);
            }}
          />
        );
      })()}

      {dialog?.art === "vergleich" && (
        <VergleichDialog
          zeilen={pins.map((id) => zeilen.find((z) => z.item.playerId === id)).filter((z): z is Zeile => Boolean(z))}
          disziplinIds={DISZIPLINEN}
          disziplinNamen={disziplinNamen}
          vorbereitung={vorbereitung}
          stufenGrenzen={props.stufenGrenzen}
          bildUrl={bildUrlVon}
          disziplin={disziplin}
          kulisse={kulisse}
          cash={cash}
          onEntfernen={(id) => setPins((alt) => alt.filter((x) => x !== id))}
          onVerhandeln={(id) => { setFokusId(id); setDialog({ art: "kauf", id }); }}
          onSchliessen={() => setDialog(null)}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------

function FokusSpieler(props: {
  z: Zeile;
  disziplin: string;
  disziplinNamen: Record<string, string>;
  kulisse: string | null;
  wirkungen: RangWirkung[];
  cash: number | null;
  ueberKasse: boolean;
  freigabeSperre: string | null;
  /** Kader voll (dieselbe Prüfung wie der Kaufweg): dann gibt es kein Verhandeln, nur Verkaufen. */
  platzSperre: string | null;
  freigabeAktiv: boolean;
  freigabeHinweis: string | null;
  angleichPlan: AngleichPlan | null;
  kannAngleichen: boolean;
  onAngleichen: (plan: AngleichPlan) => void;
  nebelAus: boolean;
  kaufSperre: string | null;
  kannKaufen: boolean;
  vormerkenMoeglich: boolean;
  /** "zur Saisonmitte" oder "zum Saisonwechsel": das Fenster, das die Vormerkung ausführt. */
  vormerkFenster: string;
  vorgemerkt: boolean;
  /** KAUF_ZUSAGE: Satz unter den Knöpfen; `eigene`: er hat zugesagt (zurücknehmen), `anderswo`: vergeben, `moeglich`: wann er käme. */
  zusage: { art: "eigene" | "anderswo" | "moeglich" | "bestaetigen"; satz: string } | null;
  /** Andere Teams, die ihn vorgemerkt haben (nur echte Vormerkungen). */
  konkurrenz: Konkurrenz | null;
  vormerkFehler: string | null;
  onVormerken: () => void;
  onVormerkZurueck: () => void;
  gemerkt: boolean;
  angeheftet: boolean;
  onVerhandeln: () => void;
  onVergleichen: () => void;
  onErstVerkaufen: () => void;
  onDetails: () => void;
  onMerken: () => void;
  /** Mein Kader in der gewählten Disziplin (eigene Spieler exakt), Zähler und Kasse: gemeinsames Panel mit dem Draft. */
  eigene: EigenerSpieler[];
  kader: number;
  kaderPflicht: number;
  kaderWunsch: number | null;
  kaderMax: number;
  entwicklungsPlaetze: number;
  kasse: KasseAnsicht;
  /** Geschätztes Handgeld des Gewählten; „frei nach Kauf“ rechnet es mit. */
  handgeld: number;
  onProfil: (playerId: string) => void;
  /** Wen er aus meinem Kader kennt (sichtbare Einträge). */
  bekannte: Bekannter[] | undefined;
  muedeVorschau: ReturnType<typeof baueMuedeVorschau> | null;
  muedeHeute: ReadonlyMap<string, number>;
  eigeneSpieler: ReadonlyMap<string, { name: string; portraitUrl: string | null }>;
  klubText: string;
  klubLogo: string | null;
  alter: number | null;
  weg: ReturnType<typeof bauWege>;
  achsen: VorschauDaten["achsen"];
}) {
  const { z, disziplin, disziplinNamen } = props;
  const it = z.item;
  // Vormerken bucht im Fenster von selbst: bei verdeckter Ablöse nennt eine Rückfrage zuerst den heutigen Preis.
  const [vormerkFrageFuer, setVormerkFrageFuer] = useState<string | null>(null);
  const heutePreis = abloeseFuerKauf(it);
  const vormerkKlick = () => {
    if (mwVerschleiert(it.marktwertSpanne) && (heutePreis ?? 0) > 0) setVormerkFrageFuer(it.playerId);
    else props.onVormerken();
  };
  const bild = bildUrlVon(it);
  const wert = z.sicht.disziplinen[disziplin];
  const pp = erwartetePpSpanne(wert);
  const kandidat: KandidatEintrag | null = wert && wert.schaetzung != null ? { playerId: it.playerId, name: it.name, className: it.className, portraitUrl: bild, wert: wert.schaetzung, text: wert.text } : null;
  const vertrag = vertragAnzeige(it);
  const forderung = forderungAnzeige(it);
  const zustand = useFoundationStateOptional();
  const gameState = zustand?.gameState ?? null;
  const potenzial = it.potentialRange ? anzeigeText({ von: it.potentialRange.min, bis: it.potentialRange.max, exakt: it.potentialRange.min === it.potentialRange.max }) : "—";
  const scoutTag = props.nebelAus ? "Nebel aus (Test)" : (it.scoutingLevel ?? 0) >= 5 ? "voll gescoutet" : (it.scoutingLevel ?? 0) === 0 ? "ungescoutet · Nebel" : `Scouting-Stufe ${it.scoutingLevel}`;
  return (
    <>
      <div className="mks-kopf klickbar" onClick={props.onDetails} title="Profil öffnen" data-testid="tm-buehne">
        {bild ? <img src={bild} alt="" data-testid="tm-buehne-portrait" /> : <span className="leer" />}
        <div className="txt">
          <PassendText as="h3" mindest={0.5} title={it.name}>{it.name}</PassendText>
          <div className="z1"><KlassenFarbTag className={it.className} mitAchse={false} />{props.alter != null ? <span>· {props.alter} Jahre</span> : null}<span>· {it.race}</span></div>
          <div className="z2">{props.klubLogo ? <img src={props.klubLogo} alt="" /> : null}<span>{props.klubText}</span></div>
          <div className="z3"><span title="Potenzial (Spanne)">Potenzial <b className={`t ${it.scoutSpannen?.potenzial ? potenzialFarbKlasse(spanneMitte(it.scoutSpannen.potenzial)) : ""}`.trim()}>{potenzial}</b></span><span>{scoutTag}</span></div>
        </div>
      </div>
      <div className="fb">
        <div className="mks-kost">
          <div title={forderung.hover}><small>Ablöse</small><strong className={`t ${props.ueberKasse ? "minus" : ""}`}>{forderung.text}{(forderung.betrag ?? 0) > 0 ? " C" : ""}</strong>{forderung.handgeld > 0 ? <em>+ {de(forderung.handgeld, 1)} Handgeld</em> : it.transferliste ? <em>{it.transferliste.wunschpreis != null ? "Wunschpreis" : "Verkaufswert"}</em> : null}</div>
          {it.forderungMarkt ? (
            <div title={it.forderungMarkt.hover} data-testid="tm-fokus-forderung-jetzt"><small>Gehalt jetzt</small><strong className="t">{de(it.forderungMarkt.jetzt, 1)} C</strong><em>normal <s>{de(it.forderungMarkt.normal, 1)} C</s> je Saison</em></div>
          ) : (
            <div title={wunschHinweis(it, gameState) ?? gehaltZeile(it, gameState)} data-testid="tm-fokus-gehalt"><small>Gehalt</small><strong className="t">{gehaltOffen(it) ? "…" : it.gehaltSpanne ? `${gehaltSpanneText(it.salary ?? 0, it.gehaltSpanne)} C` : `${de(it.salary ?? 0, 1)} C`}</strong><em>{it.gehaltSpanne ? "je Saison" : gehaltOffen(it) ? "wird berechnet" : `je Saison · ${de(jeSpieltag(it.salary) ?? 0, 2)}/Spieltag`}</em></div>
          )}
          <div title={vertrag.hover} data-testid="tm-fokus-vertrag"><small>Vertrag</small><strong style={{ color: vertragsEndeFarbe(gameState, vertrag.bisSaison) }} className="t">{vertrag.art === "vereinslos" ? "frei" : vertrag.letztesJahr ? "läuft aus" : vertrag.bisSaison != null ? `bis S${vertrag.bisSaison}` : "—"}</strong></div>
        </div>

        {props.zusage?.art === "eigene" || props.zusage?.art === "anderswo" ? null : props.kaufSperre ? <div className={props.kannKaufen ? "hin" : "hin w"} title={props.vormerkenMoeglich ? `Noch nicht zugesagt: bis zum Fenster kann ihn jeder andere Klub noch holen. Bezahlt wird erst im Fenster ${props.vormerkFenster}, zum Preis und Gehalt von dann, mit Standard-Konditionen.` : undefined}>{props.kaufSperre}</div> : props.platzSperre ? (
          <div className="hin w" data-testid="tm-fokus-platz"><b>Gesperrt:</b> {props.platzSperre}</div>
        ) : props.freigabeSperre ? (
          <div className="hin w" data-testid="tm-fokus-sperre">
            <b>Gesperrt:</b> {props.freigabeSperre}
            {props.angleichPlan ? (
              props.angleichPlan.moeglich ? (
                <> {props.angleichPlan.text}{" "}
                  <button type="button" className="knopf klein haupt" disabled={!props.kannAngleichen} onClick={() => props.angleichPlan && props.onAngleichen(props.angleichPlan)} data-testid="tm-fokus-angleichen">Budget angleichen</button>
                </>
              ) : (
                <> {props.angleichPlan.text}</>
              )
            ) : null}
          </div>
        ) : props.ueberKasse ? <div className="hin w"><b>Über deiner Kasse:</b> {mwVerschleiert(it.marktwertSpanne) ? "den genauen Preis nennt die Verhandlung." : <>es fehlen {betragC((abloeseFuerKauf(it) ?? 0) - (props.cash ?? 0))}.</>}</div> : props.freigabeHinweis ? <div className="hin">{props.freigabeHinweis}</div> : null}
        <KonkurrenzKasten konkurrenz={props.konkurrenz} pr={pronomen(it.gender)} testid="konkurrenz-markt" />

        <MuedeKasten vorschau={props.muedeVorschau} spieler={props.eigeneSpieler} />

        <MeinKaderListe
          disziplinName={disziplinNamen[disziplin] ?? disziplin}
          eigene={props.eigene}
          kandidat={kandidat}
          kader={props.kader}
          pflicht={props.kaderPflicht}
          wunsch={props.kaderWunsch}
          max={props.kaderMax}
          entwicklungsPlaetze={props.entwicklungsPlaetze}
          platzFehlt={Boolean(props.platzSperre)}
          onProfil={props.onProfil}
          muede={{ werte: props.muedeHeute, kandidatSpitze: props.muedeVorschau?.kandidatSpitze ?? null, zeilen: 5 }}
        />

        <details className="mks-mehr" data-testid="tm-mehr">
          <summary>Mehr zu ihm: PP, Wege, Kasse nach dem Kauf</summary>
          <TalentReifeHinweis gameState={gameState} teamId={zustand?.activeManagerTeamId} playerId={it.playerId} gezeigt={it.scoutSpannen} />
          <SpielerHintergrund playerId={it.playerId} />
          <div className="mks-zeile"><span title={`Näherung je Einsatz in ${disziplinNamen[disziplin]}`}>≈ PP <b className="t">{pp ? pp.text.replace("≈ ", "") : "—"}</b></span><span title="Vermarktbarkeit für dein Team">Marketing <b className="t" data-testid="tm-marketability">{it.marketability ? it.marketability.text : "—"}</b></span><span>Marktwert <b className="t">{mwSpanneText(it.marketValue ?? 0, it.marktwertSpanne, 1)} C</b></span></div>
          <div className="mks-zeile">{props.achsen.map((a) => <span key={a.label}>{a.label} <b className="t">{a.anzeige ?? "?"}</b></span>)}</div>
          <div className="mks-leise" title={props.weg.urteil.text}>{props.weg.urteil.titel}: {props.weg.urteil.text}</div>
          <BekanntBlock kandidatId={it.playerId} kandidatName={it.name} bekannte={props.bekannte} />
          <WirkungAufKader wirkungen={props.wirkungen} namen={disziplinNamen} />
          <div className="mks-leise">Kader {props.kader}{kandidat && !props.platzSperre ? ` → ${props.kader + 1}` : ""} · Pflicht {props.kaderPflicht}{props.kaderWunsch != null ? ` · Wunsch ${props.kaderWunsch}` : ""} · max. {props.kaderMax + props.entwicklungsPlaetze}</div>
          <KasseBlock kasse={props.kasse} hinweis={props.freigabeAktiv ? "Transfertopf (Vorstand gibt Teil frei)" : "Kasse des Teams"} nachLabel="Kauf" />
          {props.kasse.nach && props.handgeld > 0 ? (
            <div className="hin" data-testid="tm-kasse-handgeld">„Nach Kauf“ rechnet rund {de(props.handgeld, 1)} C Handgeld mit. Die genaue Höhe steht im Angebot.</div>
          ) : null}
        </details>
      </div>

      <div className="mks-akt">
        {props.vormerkenMoeglich && !props.vorgemerkt && vormerkFrageFuer === it.playerId ? (
          <div className="vorst" data-testid="tm-vormerk-preisfrage">
            <b>Heute kostet {it.name} {betragC(heutePreis)}.</b>
            <small>Bezahlt wird zum Preis im Fenster, er kann abweichen.</small>
            <div className="akt">
              <button type="button" className="knopf klein" onClick={() => setVormerkFrageFuer(null)} data-testid="tm-vormerk-abbrechen">Abbrechen</button>
              <button type="button" className="knopf klein haupt" onClick={() => { setVormerkFrageFuer(null); props.onVormerken(); }} data-testid="tm-vormerk-ja">Einplanen</button>
            </div>
          </div>
        ) : null}
        {props.zusage?.art === "bestaetigen" ? (
          <button type="button" className="knopf haupt breit" onClick={props.onVerhandeln} data-testid="tm-bestaetigen">Jetzt bestätigen</button>
        ) : (
          <button type="button" className={`knopf breit mks-verhandeln${props.kannKaufen ? "" : " zu"}`} disabled={!props.kannKaufen} onClick={props.onVerhandeln} data-testid="tm-verhandeln-oeffnen">Verhandeln</button>
        )}
        {props.vormerkenMoeglich && !props.vorgemerkt && vormerkFrageFuer !== it.playerId ? (
          <button type="button" className="knopf haupt breit" onClick={vormerkKlick} title={`Noch nicht zugesagt: bis zum Fenster kann ihn jeder andere Klub noch holen, dann entfällt der Plan. Gekauft wird erst im Fenster ${props.vormerkFenster}, zum Preis und Gehalt von dann, mit Standard-Konditionen.`} data-testid="tm-kauf-vormerken">{props.vormerkFenster === "zum Saisonwechsel" ? "Zum Saisonwechsel einplanen" : "Zur Saisonmitte einplanen"}</button>
        ) : null}
        <div className="zeile">
          <button type="button" className="knopf" onClick={props.onMerken} title="Auf die Wunschliste (gescoutet wird sie zuerst)">{props.gemerkt ? "★ Gescoutet" : "★ Scouten"}</button>
          <button type="button" className="knopf" onClick={props.onVergleichen}>{props.angeheftet ? "Angeheftet" : "Vergleichen"}</button>
          {props.vormerkenMoeglich && props.vorgemerkt ? <button type="button" className="knopf" onClick={props.onVormerkZurueck} title="Nimmt den geplanten Kauf wieder heraus." data-testid="tm-kauf-vormerken-zurueck">Plan zurücknehmen</button> : null}
          {props.zusage?.art === "eigene" ? <button type="button" className="knopf" onClick={props.onVormerkZurueck} title="Löst die Einigung, das reservierte Geld wird wieder frei." data-testid="tm-zusage-zurueck">Zusage zurücknehmen</button> : null}
          {props.ueberKasse || props.platzSperre ? <button type="button" className="knopf" onClick={props.onErstVerkaufen} data-testid="tm-erst-verkaufen">Erst verkaufen</button> : null}
        </div>
        {props.zusage ? <div className="hin" data-testid="tm-zusage-satz">{props.zusage.satz}</div> : null}
        {props.vorgemerkt && props.zusage?.art !== "eigene" && props.zusage?.art !== "bestaetigen" ? <div className="hin" title={`Noch nicht zugesagt. Der Kauf läuft im Fenster ${props.vormerkFenster}, zum Preis von dann. Bis dahin wird nichts bezahlt; holt ein anderer Klub den Spieler vorher, entfällt der Plan.`} data-testid="tm-kauf-vormerk-hinweis">{props.vormerkFenster === "zum Saisonwechsel" ? "Geplant für den Saisonwechsel" : "Geplant für die Saisonmitte"}</div> : null}
        {props.vormerkFehler ? <div className="hin w">{props.vormerkFehler}</div> : null}
      </div>
    </>
  );
}
