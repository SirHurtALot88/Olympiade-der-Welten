"use client";

/**
 * SCOUTING-AUFTRÄGE, die Seite (13.12., PR 2 von 4). Vorlage: public/mockups/scouting-auftraege-13-12.html (Ansichten „Aufträge und Funde“
 * und „Neuer Auftrag“), Kern docs/design/scouting-auftraege-kern-13-12.md. Dritter Reiter der Scouting-Seite, im Stil von `ScoutingModern`
 * (Wurzel `bc scm`, Präfix `sau-`). Chefscout, Inbox-Meldung und Automatik-Schalter gehören zu PR 3 und fehlen hier bewusst.
 *
 * Gezeigt = gebucht: Plätze, Tempo und Gebühr kommen aus `baueScoutAuftraegeAnsicht` (dieselbe Tabelle wie die Buchung im Spieltag).
 * SCOUTING-NEBEL: verdeckte Werte nur als Bereich („60–69“), nie als „~Zahl“; sortiert wird nach dem gezeigten Wert (Untergrenze).
 * MEHRSPIELER: alles gilt für das übergebene (aktive) Team; geschrieben wird nur über `onAendern` der Schale (prüft Besitz und Schreibschutz).
 */
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { Fragment, useMemo, useState, type ReactNode } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { PassendText } from "@/components/foundation/PassendText";
import { absoluteStufenKlasse } from "@/lib/foundation/stufen-farbe";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { formatNlMoney } from "@/components/foundation/new-look/nl-format";
import {
  aendereScoutAuftrag,
  beendeScoutAuftrag,
  legeScoutAuftragAn,
  lehneScoutFundAb,
  pausiereScoutAuftrag,
  scoutAuftragStand,
  scoutSuchfeldGroesse,
  type ScoutAuftragFehler,
} from "@/lib/scouting/scout-auftraege";
import {
  auftragZuEntwurf,
  scoutDauer,
  baueScoutAuftraegeAnsicht,
  entwurfZuEingabe,
  leererScoutEntwurf,
  SCOUT_ACHSEN_NAME,
  type ScoutAuftragKarte,
  type ScoutEntwurf,
  type ScoutFundZeile,
} from "@/lib/scouting/scout-auftraege-ansicht";
import { SCOUT_AUFTRAG_STUFEN } from "@/lib/scouting/scout-auftrag-tabelle";
import { baueScoutKaderKontext, scoutKaderWirkung } from "@/lib/scouting/scout-kaderwirkung";
import { potenzialText, type ScoutPotenzial } from "@/lib/scouting/scout-potenzial";
import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { scoutStufenGrenzen } from "@/lib/scouting/scout-stufen-grenzen";
import { WirkungAufKader } from "@/app/foundation/shared/MeinKaderPanel";
import KaderWirkungJeDisziplin from "./KaderWirkungJeDisziplin";
import { addScoutingWatchlistEntry } from "@/lib/scouting/scouting-watchlist-service";
import { canAddManualScoutingWatchEntry, getScoutingWishlistSlotMessage } from "@/lib/scouting/scouting-wishlist-slots";

import ScoutAuftragFormular from "./ScoutAuftragFormular";
import "@/app/foundation/scouting-modern/scouting-modern.css";
import "./scouting-auftraege.css";
import { AlterWorteChips } from "@/app/foundation/spielerprofil/AlterWorte";
import { alterHinweis } from "@/lib/alter/alter-anzeige";

export type ScoutAuftraegeSeiteProps = {
  gameState: GameState;
  teamId: string | null;
  teamName: string;
  /** Der Aufrufer darf für dieses Team schreiben (Besitz, nicht schreibgeschützt). */
  kannSchreiben: boolean;
  /** Schreibweg der Schale: wendet die Änderung auf den aktuellen Spielstand an (Besitz und Schreibschutz prüft die Schale). */
  onAendern: (aenderung: (aktuell: GameState) => GameState) => void;
  onOpenMarket: (playerId?: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onOpenFacilities?: () => void;
};

type SortKey = "name" | "seit" | "wissen" | "pow" | "spe" | "men" | "soc" | "heute" | "pot" | "top6" | "ziel" | "mw" | "gehalt" | "note";

const FEHLER_TEXT: Record<ScoutAuftragFehler, string> = {
  regel_aus: "Scouting-Aufträge gelten in diesem Spielstand noch nicht.",
  keine_plaetze: "Alle Plätze sind mit deinen eigenen Aufträgen belegt. Beende einen oder baue das Scouting-Büro aus.",
  ungueltiger_bereich: "Der Suchbereich ist unvollständig.",
  ungueltige_staerke: "Eine Stärke ist ungültig.",
  zu_viele_staerken: "Höchstens zwei Stärken je Auftrag.",
  ungueltiger_filter: "Marktwert von darf nicht über Marktwert bis liegen.",
  zu_viele_scouts: "So viele Scouts hat dein Trupp nicht.",
  unbekannter_auftrag: "Diesen Auftrag gibt es nicht mehr.",
};

const ACHSEN_REIHE = ["pow", "spe", "men", "soc"] as const;
const NOTE_HOVER_WERT = "Note: Mittel der sichtbaren Untergrenzen deiner verdeckten Ziele (Disziplin oder Stärke). Sie wird mit jedem Wissensschritt genauer, ab Wissensstufe 5 ist sie exakt";
const NOTE_HOVER_OFFEN = "Keine Note: dieser Auftrag sucht nur offene Werte (POW bis SOC). Eine Note gibt es erst bei verdeckten Zielen wie einer Disziplin oder Stärke";
const NOTE_HOVER_KURZ = "Keine Note: er passt nicht zum Auftrag. Eine Note bekommen nur Funde und knapp Verfehlte";
const geld = (wert: number | null) => (wert == null ? "—" : formatNlMoney(wert));
const kleinGeld = (wert: number) => `${wert.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;

function sortWert(z: ScoutFundZeile, key: SortKey): number | string {
  switch (key) {
    case "name": return z.name;
    case "seit": return z.seit;
    case "wissen": return z.wissenProzent;
    case "pow": case "spe": case "men": case "soc": return z.achsen[key].von;
    case "heute": return z.potenzial?.heuteVon ?? -1;
    case "pot": return z.potenzial ? z.potenzial.von + z.potenzial.bis : -1;
    case "top6": return z.vergleich?.top6Plus ?? -1;
    case "ziel": return z.ziele[0]?.untergrenze ?? -1;
    case "mw": return z.marktwert ?? -1;
    case "gehalt": return z.gehalt ?? -1;
    default: return z.note;
  }
}

/** „45–54“ bzw. genau „49“: die gezeigte Stärke heute. */
const heuteText = (p: Pick<ScoutPotenzial, "heuteVon" | "heuteBis">) => (p.heuteVon === p.heuteBis ? String(p.heuteVon) : `${p.heuteVon}–${p.heuteBis}`);

function Portrait({ id, name }: { id: string; name: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="scm-ptr" src={getPlayerPortraitBrowserUrl(id, null, null) ?? undefined} alt={name} loading="lazy" />;
}

function Wert({ z }: { z: ScoutFundZeile["ziele"][number] }) {
  return (
    <span className={`sau-wert${z.exakt ? " ex" : " be"}`} title={z.exakt ? `${z.label}: genau bekannt` : `${z.label}: Bereich, der Scout kennt den Wert noch nicht genau`}>
      <em>{z.label}</em> <b className="bc-t">{z.text}</b>
    </span>
  );
}

export default function ScoutAuftraegeSeite(props: ScoutAuftraegeSeiteProps) {
  const { gameState, teamId, teamName, kannSchreiben, onAendern, onOpenMarket, onOpenPlayer, onOpenFacilities } = props;
  const [ansicht, setAnsicht] = useState<"funde" | "formular">("funde");
  const [gewaehlterAuftrag, setGewaehlterAuftrag] = useState<string | null>(null);
  const [gewaehlterFund, setGewaehlterFund] = useState<string | null>(null);
  const [aendereId, setAendereId] = useState<string | null>(null);
  const [entwurf, setEntwurf] = useState<ScoutEntwurf | null>(null);
  const [beendeFrage, setBeendeFrage] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("note");
  const [sortAuf, setSortAuf] = useState(false);

  const modell = useMemo(() => (teamId ? baueScoutAuftraegeAnsicht(gameState, teamId) : null), [gameState, teamId]);
  // Farbe nach der EIGENEN LIGA (Chris, 18.12.): blau = gehört zu den Topstars der Liga, in der du spielst (Spieler in den Kadern deiner Liga). Farbkonzept: sieben Stufen über `stufeFuer`.
  const stufenGrenzen = useMemo(() => scoutStufenGrenzen(gameState, teamId), [gameState, teamId]);
  // Kaderrechnung für „Wirkung auf deinen Kader“: einmal je Spielstand und Team, nicht je Fund.
  const kaderKontext = useMemo(() => (teamId ? baueScoutKaderKontext(gameState, teamId) : null), [gameState, teamId]);

  if (!teamId || !modell) {
    return (
      <section className="bc scm sau" data-testid="scout-auftraege">
        <div className="scm-leer"><h3>Kein Team gewählt</h3><p>Wähle ein Team, um seine Scouting-Aufträge zu sehen.</p></div>
      </section>
    );
  }
  if (!modell.aktiv) {
    return (
      <section className="bc scm sau" data-testid="scout-auftraege" data-regel="aus">
        <div className="scm-leer">
          <h3>Scouting-Aufträge gelten hier noch nicht</h3>
          <p>In diesem Spielstand läuft noch die alte Sichtung mit passiven Scouts. Die Aufträge starten mit dem nächsten gewerteten Spieltag.</p>
        </div>
      </section>
    );
  }

  const karten = modell.karten;
  const aktuelleKarte: ScoutAuftragKarte | null = karten.find((k) => k.id === gewaehlterAuftrag) ?? karten[0] ?? null;
  const alleFunde = aktuelleKarte ? [...aktuelleKarte.funde, ...aktuelleKarte.knapp, ...modell.kurzberichte] : [];
  const aktuellerFund = alleFunde.find((z) => z.playerId === gewaehlterFund) ?? aktuelleKarte?.funde[0] ?? aktuelleKarte?.knapp[0] ?? null;
  const fundSpieler = aktuellerFund ? gameState.players.find((p) => p.id === aktuellerFund.playerId) : null;
  const kaderWirkung = aktuellerFund && fundSpieler && kaderKontext
    ? scoutKaderWirkung(kaderKontext, fundSpieler, aktuellerFund.wissensStufe, modell.nebelAus, (gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === fundSpieler.id))
    : [];
  const frei = Math.max(0, modell.plaetze - karten.length);
  const naechsterPlatz = modell.punkte ? -1 : SCOUT_AUFTRAG_STUFEN.findIndex((s, i) => i > modell.buero && s.plaetze > modell.plaetze);
  const sperre = !kannSchreiben;

  const zeigeFehler = (fehler: ScoutAuftragFehler) => setMeldung(FEHLER_TEXT[fehler]);

  const startNeu = () => {
    setAendereId(null);
    setEntwurf(leererScoutEntwurf(gameState));
    setAnsicht("formular");
    setMeldung(null);
  };
  const startAendern = (karte: ScoutAuftragKarte) => {
    const auftrag = scoutAuftragStand(gameState, teamId).auftraege.find((a) => a.id === karte.id);
    if (!auftrag) return;
    setAendereId(karte.id);
    setEntwurf(auftragZuEntwurf(gameState, auftrag));
    setAnsicht("formular");
    setMeldung(null);
  };
  const zurueck = () => {
    setAnsicht("funde");
    setEntwurf(null);
    setAendereId(null);
  };

  const speichern = () => {
    if (!entwurf) return;
    const eingabe = entwurfZuEingabe(entwurf);
    const probe = aendereId ? aendereScoutAuftrag(gameState, teamId, aendereId, eingabe) : legeScoutAuftragAn(gameState, teamId, eingabe);
    if (!probe.ok) {
      zeigeFehler(probe.fehler);
      return;
    }
    onAendern((aktuell) => {
      const r = aendereId ? aendereScoutAuftrag(aktuell, teamId, aendereId, eingabe) : legeScoutAuftragAn(aktuell, teamId, eingabe);
      return r.ok ? r.gameState : aktuell;
    });
    setGewaehlterAuftrag(probe.auftragId);
    setGewaehlterFund(null);
    setMeldung(null);
    zurueck();
  };

  /** Ein Klick: Suche in einer Achse ab 60, ohne Filter. Wer mehr will, nimmt „Neuer Auftrag“ oder ändert ihn danach. */
  const schnellAuftrag = (achse: "pow" | "spe" | "men" | "soc") => {
    const eingabe = { bereich: { art: "achse" as const, achse, ab: 60 }, staerken: [], filter: {} };
    const probe = legeScoutAuftragAn(gameState, teamId, eingabe);
    if (!probe.ok) {
      zeigeFehler(probe.fehler);
      return;
    }
    onAendern((aktuell) => {
      const r = legeScoutAuftragAn(aktuell, teamId, eingabe);
      return r.ok ? r.gameState : aktuell;
    });
    setGewaehlterAuftrag(probe.auftragId);
    setGewaehlterFund(null);
    setMeldung(null);
    setAnsicht("funde");
  };

  const pause = (karte: ScoutAuftragKarte) => {
    onAendern((aktuell) => {
      const r = pausiereScoutAuftrag(aktuell, teamId, karte.id, !karte.pausiert);
      return r.ok ? r.gameState : aktuell;
    });
  };
  const beende = (karte: ScoutAuftragKarte) => {
    onAendern((aktuell) => {
      const r = beendeScoutAuftrag(aktuell, teamId, karte.id);
      return r.ok ? r.gameState : aktuell;
    });
    setBeendeFrage(null);
    if (gewaehlterAuftrag === karte.id) setGewaehlterAuftrag(null);
  };
  const passtNicht = (z: ScoutFundZeile) => {
    onAendern((aktuell) => {
      const r = lehneScoutFundAb(aktuell, teamId, z.auftragId, z.playerId);
      return r.ok ? r.gameState : aktuell;
    });
    setGewaehlterFund(null);
  };
  const aufWunschliste = (z: ScoutFundZeile) => {
    const pruefung = canAddManualScoutingWatchEntry(gameState, teamId);
    if (!pruefung.ok) {
      setMeldung(getScoutingWishlistSlotMessage(pruefung));
      return;
    }
    onAendern((aktuell) => addScoutingWatchlistEntry({ gameState: aktuell, teamId, playerId: z.playerId }));
    setMeldung(null);
  };

  const klickSort = (key: SortKey) => {
    if (key === sortKey) setSortAuf((a) => !a);
    else {
      setSortKey(key);
      setSortAuf(key === "name");
    }
  };
  const sortiert = (liste: ScoutFundZeile[]) => {
    // Hat kein Fund eine Note (Auftrag ohne Ziel), wirkt die Standard-Sortierung „Note“ nicht: dann nach Potenzial ordnen.
    const wirkKey: SortKey = sortKey === "note" && liste.every((z) => z.ziele.length === 0 || z.note === 0) ? "pot" : sortKey;
    return [...liste].sort((a, b) => {
      const x = sortWert(a, wirkKey);
      const y = sortWert(b, wirkKey);
      const d = typeof x === "string" ? x.localeCompare(y as string, "de") : (x as number) - (y as number);
      return (sortAuf ? d : -d) || a.name.localeCompare(b.name, "de");
    });
  };
  const kopf = (key: SortKey, text: string, klasse = "") => (
    <button type="button" className={`${klasse}${sortKey === key ? " is-an" : ""}`} onClick={() => klickSort(key)} data-testid={`sau-sort-${key}`}>
      {text}{sortKey === key ? (sortAuf ? " ▲" : " ▼") : ""}
    </button>
  );

  /* ---------------------------------------------------------------- Kopf */
  const kopfzeile = (
    <header className="scm-kopf" data-testid="sau-kopf">
      <span className="scm-dach">Scouting › {teamName} · Aufträge · Scouting-Büro {modell.buero > 0 ? `Stufe ${modell.buero} von 5` : "nicht gebaut"}</span>
      <div className="scm-kpis">
        <div><small>Aufträge</small><strong className="bc-t">{karten.length}<span> / {modell.plaetze}</span></strong></div>
        <div><small>Neue Funde</small><strong className={`bc-t${modell.neueFundeGesamt ? " plus" : ""}`}>{modell.neueFundeGesamt}</strong></div>
        {modell.punkte ? null : modell.trupp.aktiv
          ? <div data-testid="sau-trupp-kpi" title={`Scouts im Trupp (Büro-Stufe ${modell.buero}): ${modell.trupp.groesse}. Jeder sichtet ${modell.trupp.sichtungenJeScout} Spieler je Spieltag in dem Auftrag, dem er zugeteilt ist.`}><small>Scouts</small><strong className="bc-t">{modell.trupp.eingesetzt}<span> / {modell.trupp.groesse} im Einsatz</span></strong></div>
          : <div><small>Tempo</small><strong className="bc-t">{modell.tempo}<span> je Spieltag</span></strong></div>}
        <div><small>{modell.punkte ? "Kosten" : "Gebühr heute"}</small><strong className="bc-t">{modell.punkte ? "keine" : modell.gebuehrHeute > 0 ? kleinGeld(modell.gebuehrHeute) : "gratis"}</strong></div>
      </div>
    </header>
  );

  /* ---------------------------------------------------------------- Links: Aufträge */
  const kartenSpalte = (
    <section className="scm-pan" aria-label="Aufträge" data-testid="sau-links">
      <div className="scm-pk">
        <h2>Aufträge</h2>
        <span className="sp" />
        <span className="scm-mk g">{karten.length} von {modell.plaetze} Plätzen</span>
      </div>
      <div className="scm-pb">
        {gameState.seasonState.scoutLetzterFehler ? (
          <div className="sau-hinw warn" data-testid="sau-lauf-fehler">Scouting ist nach einem Spieltag nicht gelaufen ({gameState.seasonState.scoutLetzterFehler.matchdayId}): {gameState.seasonState.scoutLetzterFehler.meldung}</div>
        ) : null}
        {karten.length === 0 ? (
          <p className="scm-hinw">{modell.punkte ? "Noch kein Auftrag. Aufträge kosten nichts, ohne Auftrag sieht sich dein Chefscout allgemein um." : modell.trupp.aktiv ? `Noch kein Auftrag. Dein Trupp hat ${modell.trupp.groesse} Scouts, bis ${modell.trupp.gratisBis} kosten nichts.` : "Noch kein Auftrag. Der erste ist immer gratis, auch ohne Scouting-Büro."}</p>
        ) : null}
        {karten.map((karte) => (
          <article
            key={karte.id}
            className={`sau-auf${karte.id === aktuelleKarte?.id ? " an" : ""}${karte.pausiert ? " ruht" : ""}`}
            data-testid="sau-auftrag"
            data-auftrag-id={karte.id}
          >
            <button type="button" className="sau-auf-kopf" onClick={() => { setGewaehlterAuftrag(karte.id); setGewaehlterFund(null); setAnsicht("funde"); }}>
              <span className="sau-auf-name">
                <b>{karte.titel}</b>
                <small>
                  {karte.pausiert ? "pausiert" : karte.ruhte ? "ruht, Kasse reichte nicht" : karte.laeuft ? "läuft" : "wartet auf einen Platz"}
                  {modell.punkte ? null : ` · ${karte.scouts != null ? `${karte.scouts} ${karte.scouts === 1 ? "Scout" : "Scouts"}` : karte.gratis ? "gratis" : `${kleinGeld(modell.gebuehrJeSpieltag)} je Spieltag`}`}
                </small>
              </span>
              <span className={`scm-mk ${karte.quelle === "mensch" ? "g" : "n"}`}>{karte.quelle === "mensch" ? "Von Hand" : karte.quelle === "chefscout" ? "Chefscout" : "KI"}</span>
            </button>
            <div className="sau-krit">
              {karte.kriterien.map((k, i) => (
                <span key={i} className={`sau-kr${k.achse ? ` a-${k.achse}` : ""}`}><em>{k.titel}</em> {k.text}</span>
              ))}
            </div>
            <div className="sau-fort">
              <span><b className="bc-t">{karte.gesichtet} von {karte.suchfeld}</b> Spielern gesichtet</span>
              <span><b className={`bc-t${karte.fundeAnzahl ? " plus" : ""}`}>{karte.fundeAnzahl} {karte.fundeAnzahl === 1 ? "Fund" : "Funde"}</b>{karte.neueFunde ? ` · ${karte.neueFunde} neu` : ""}</span>
              <div className="sau-bn"><i style={{ width: `${karte.suchfeld > 0 ? Math.min(100, Math.round((karte.gesichtet / karte.suchfeld) * 100)) : 0}%` }} /></div>
              {modell.punkte ? null : (() => {
                const dauer = scoutDauer(karte.suchfeld - karte.gesichtet, karte.tempo);
                return dauer.langer
                  ? <span data-testid="sau-dauer">In 5 Spieltagen etwa <b className="bc-t">{dauer.nachFuenf} weitere</b>, die besten zuerst</span>
                  : <span data-testid="sau-dauer">Suchfeld durch in etwa <b className="bc-t">{dauer.spieltage} {dauer.spieltage === 1 ? "Spieltag" : "Spieltagen"}</b></span>;
              })()}
              {modell.punkte ? null : <span className="bc-t">{karte.tempo} je Spieltag</span>}
            </div>
            <div className="sau-akt">
              <button type="button" disabled={sperre} onClick={() => startAendern(karte)} data-testid="sau-aendern">{karte.quelle === "mensch" ? "Ändern" : "Übernehmen und ändern"}</button>
              <button type="button" disabled={sperre} onClick={() => pause(karte)} data-testid="sau-pause">{karte.pausiert ? "Fortsetzen" : "Pause"}</button>
              <span className="sp" />
              {beendeFrage === karte.id ? (
                <>
                  <button type="button" className="warn" disabled={sperre} onClick={() => beende(karte)} data-testid="sau-beenden-ja">Wirklich beenden</button>
                  <button type="button" onClick={() => setBeendeFrage(null)}>Nein</button>
                </>
              ) : (
                <button type="button" className="warn" disabled={sperre} onClick={() => setBeendeFrage(karte.id)} data-testid="sau-beenden">Beenden</button>
              )}
            </div>
          </article>
        ))}
        {naechsterPlatz >= 0 ? (
          <article className="sau-auf zu" data-testid="sau-gesperrt">
            <span className="sau-auf-name"><b>Weiterer Auftrag</b><small>ab Scouting-Büro Stufe {naechsterPlatz}</small></span>
            <p>
              Stufe {naechsterPlatz}: <b className="bc-t">{SCOUT_AUFTRAG_STUFEN[naechsterPlatz]!.plaetze} Plätze</b>, Tempo {modell.tempoJeStufe[naechsterPlatz]}, jeder weitere Auftrag{" "}
              {kleinGeld(SCOUT_AUFTRAG_STUFEN[naechsterPlatz]!.gebuehrJeSpieltag)} je Spieltag.
            </p>
            {onOpenFacilities ? <button type="button" className="scm-lk" onClick={onOpenFacilities}>Scouting-Büro ausbauen ›</button> : null}
          </article>
        ) : null}
        <div
          className="sau-preis"
          data-testid="sau-preis"
          title={
            modell.punkte
              ? "Jeden Spieltag verteilt dein Chefscout Scout-Punkte auf deine Aufträge. Ein größeres Scouting-Büro bringt mehr Punkte. Aufträge kosten nichts."
              : modell.trupp.aktiv
              ? `Der Trupp hat ${modell.trupp.groesse} Scouts. Bis ${modell.trupp.gratisBis} Scouts kostet er nichts, jeder weitere ${kleinGeld(modell.trupp.gebuehrJeScout)} je Spieltag. ${modell.trupp.naechsteGroesse ? `Jede Büro-Stufe bringt 2 Scouts mehr (nächste Stufe: ${modell.trupp.naechsteGroesse}).` : "Das Office ist voll ausgebaut."}${modell.gebuehrenBisher > 0 ? ` Diese Saison bisher bezahlt: ${geld(modell.gebuehrenBisher)}.` : ""}`
              : modell.plaetze > 1
              ? `${modell.gebuehrenBisher > 0 ? `Diese Saison bisher bezahlt: ${geld(modell.gebuehrenBisher)}. ` : ""}Der erste laufende Auftrag ist gratis. Jeder weitere kostet ${kleinGeld(modell.gebuehrJeSpieltag)} je Spieltag (etwa ${modell.gebuehrJeSaison.toLocaleString("de-DE", { minimumFractionDigits: 1 })} C je Saison), je höher das Büro, desto weniger.`
              : "Dein erster Auftrag ist gratis, auch ohne Scouting-Büro. Ein Ausbau bringt weitere Plätze; jeder weitere Auftrag kostet dann eine kleine Gebühr je Spieltag, je höher das Büro, desto weniger."
          }
        >
          <b>{modell.trupp.aktiv ? "Was der Trupp kostet" : "Was Aufträge kosten"}</b>
          <span>
            {modell.punkte ? "Nichts, höchstens drei gleichzeitig" : modell.trupp.aktiv ? (modell.trupp.gebuehrJeSpieltag > 0 ? <>{modell.trupp.groesse} Scouts, bis {modell.trupp.gratisBis} gratis, <b className="bc-t">{kleinGeld(modell.trupp.gebuehrJeSpieltag)}</b> je Spieltag</> : <>{modell.trupp.groesse} Scouts, gratis</>) : modell.plaetze > 1 ? <>Erster gratis, weitere <b className="bc-t">{kleinGeld(modell.gebuehrJeSpieltag)}</b> je Spieltag</> : "Erster Auftrag gratis"}
          </span>
        </div>
        <div className="sau-schnell" data-testid="sau-schnell">
          <b>Schnell starten</b>
          <small>Ein Klick, der Scout sucht ab 60 in dieser Achse</small>
          <div className="sau-wahl">
            {(["pow", "spe", "men", "soc"] as const).map((a) => (
              <button key={a} type="button" className={`sau-w ${a}`} disabled={sperre || frei + karten.filter((k) => k.quelle !== "mensch").length === 0} onClick={() => schnellAuftrag(a)} data-testid={`sau-schnell-${a}`}>
                {SCOUT_ACHSEN_NAME[a]}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className={`scm-kn${ansicht === "formular" ? "" : " gold"} sau-neu`} disabled={sperre || frei + karten.filter((k) => k.quelle !== "mensch").length === 0} onClick={startNeu} data-testid="sau-neu">
          + Neuer Auftrag
        </button>
        {frei === 0 && karten.every((k) => k.quelle === "mensch") ? <p className="scm-hinw">Alle Plätze belegt. Beende einen Auftrag oder baue das Büro aus.</p> : null}
      </div>
    </section>
  );

  /* ---------------------------------------------------------------- Mitte: Fundliste */
  const zeile = (z: ScoutFundZeile) => (
    <div
      key={z.playerId + (z.knapp ? "k" : "f")}
      className={`sau-z${z.playerId === aktuellerFund?.playerId ? " an" : ""}${z.knapp ? " knapp" : ""}`}
      onClick={() => setGewaehlterFund(z.playerId)}
      data-testid="sau-fund"
      data-player-id={z.playerId}
    >
      <span className="sau-sp">
        <Portrait id={z.playerId} name={z.name} />
        <span className="sau-nm" title={z.name}>
          <b><PassendText as="span" className="sau-nm-t" mindest={0.7}><NamenLink onOpen={() => (onOpenPlayer ? onOpenPlayer(z.playerId) : onOpenMarket(z.playerId))} titel={`${z.name} · Spielerprofil öffnen`} testId="sau-fund-name">{z.name}</NamenLink></PassendText>{z.neu ? <u className="sau-neu-marke">NEU</u> : null}</b>
          <small><KlassenFarbTag className={z.className} mitAchse={false} /> · {z.alter != null ? <span title={alterHinweis(z.alter, z.alterWorte)} data-testid="sau-fund-alter">{z.alter} J. · </span> : null}{z.race}</small>
          <small className="sau-team" title={z.vergeben ? `Spielt gerade bei ${z.teamName ?? "einem Team"}` : "Zurzeit ohne Team"} data-testid="sau-fund-team">{z.vergeben ? z.teamName ?? "im Kader eines Teams" : "ohne Team"}</small>
          <AlterWorteChips worte={z.alterWorte} praefix="sau-fund" />
        </span>
      </span>
      <span className="bc-t" title={`Gefunden am Spieltag ${z.seitAnzeige.replace(/^ST\s*/, "")}`}>{z.seitAnzeige}</span>
      <span className="sau-wis"><small>{z.wissenProzent} %</small><span className="sau-bn"><i style={{ width: `${z.wissenProzent}%` }} /></span></span>
      {ACHSEN_REIHE.map((a) => (
        <span key={a} className="sau-ak">
          <WertKaestchen wert={z.achsen[a].farbe} text={z.achsen[a].text} nebel={!z.achsen[a].exakt} skala="liga" grenzen={stufenGrenzen[a] ?? null} feldName="deiner Liga" tip={`${SCOUT_ACHSEN_NAME[a]}: ${z.achsen[a].exakt ? "genau bekannt" : `Bereich, der Scout kennt den Wert noch nicht genau (gefärbt nach der ${z.achsen[a].farbe === z.achsen[a].von ? "Untergrenze" : "Mitte"})`}`} />
        </span>
      ))}
      <span className="bc-t sau-heute" title={z.potenzial ? `Stärke heute: ${heuteText(z.potenzial)}${z.potenzial.heuteVon === z.potenzial.heuteBis ? "" : " (Bereich, folgt aus POW bis SOC)"}` : "Keine Stärke bekannt"}>{z.potenzial ? heuteText(z.potenzial) : "—"}</span>
      <span className={`bc-t sau-pot${z.potenzial?.talent ? " talent" : ""}`} title={z.potenzial ? `Potenzial${z.potenzial.exakt ? "" : " (Spanne, je mehr der Scout weiß, desto enger; ein kleiner Rest bleibt immer)"}${z.potenzial.talent ? ": sicher Luft nach oben" : ""}` : "Kein Potenzialwert bekannt"}>{z.potenzial ? potenzialText(z.potenzial) : "—"}</span>
      <span className={`bc-t${z.vergleich && z.vergleich.top6Plus > 0 ? " plus" : " null"}`} title={z.vergleich ? (z.vergleich.top6Plus > 0 ? `Der Schnitt deiner besten 6 in ${SCOUT_ACHSEN_NAME[z.vergleich.achse]} stiege um +${z.vergleich.top6Plus.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : `Er käme nicht unter deine besten 6 in ${SCOUT_ACHSEN_NAME[z.vergleich.achse]}, der Schnitt bleibt gleich`) : "Dieser Auftrag hat keine Achse, daher kein Vergleich"}>{z.vergleich ? (z.vergleich.top6Plus > 0 ? `+${z.vergleich.top6Plus.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : "±0") : "—"}</span>
      <span className="sau-ziele">{z.ziele.length === 0 ? <em className="null">offen</em> : z.ziele.map((ziel, i) => <Wert key={i} z={ziel} />)}</span>
      <span className="bc-t">{z.marktwertText}</span>
      <span className="bc-t">{geld(z.gehalt)}</span>
      <span className="bc-t sau-note" title={z.ziele.length === 0 ? NOTE_HOVER_OFFEN : z.note === 0 ? NOTE_HOVER_KURZ : NOTE_HOVER_WERT}>{z.ziele.length === 0 || z.note === 0 ? "—" : z.note.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}</span>
      <span className="sau-st">{z.aufWunschliste ? "★" : ""}</span>
    </div>
  );
  const top6Achse = alleFunde.find((z) => z.vergleich)?.vergleich?.achse ?? null;
  const kopfHover = (titel: string, key: SortKey, text: ReactNode, klasse = "") => (
    <button type="button" title={titel} className={`${klasse}${sortKey === key ? " is-an" : ""}`} onClick={() => klickSort(key)} data-testid={`sau-sort-${key}`}>
      {text}{sortKey === key ? (sortAuf ? " ▲" : " ▼") : ""}
    </button>
  );
  const fundKopf = (
    <div className="sau-z kopf">
      {kopf("name", "Spieler", "l")}
      {kopfHover("Spieltag, an dem der Scout den Spieler gefunden hat", "seit", "Gefunden")}
      {kopfHover("Wie viel der Scout über den Spieler weiß", "wissen", "Wissen")}
      {ACHSEN_REIHE.map((a) => <Fragment key={a}>{kopfHover(SCOUT_ACHSEN_NAME[a], a, a.toUpperCase())}</Fragment>)}
      {kopfHover("Stärke heute (Gesamtwert aus POW, SPE, MEN, SOC)", "heute", <>Stärke<br />heute</>, "zwei")}
      {kopfHover("Potenzial laut Scout: Spanne, je mehr der Scout weiß, desto enger", "pot", "Potenzial")}
      {kopfHover(top6Achse ? `Um wie viel der Schnitt deiner besten 6 in ${SCOUT_ACHSEN_NAME[top6Achse]} stiege, wenn du ihn holst` : "Der Auftrag hat keine Achse, daher kein Vergleich mit deinen besten 6", "top6", top6Achse ? <>Top 6<br />{top6Achse.toUpperCase()}</> : "Top 6", top6Achse ? "zwei" : "")}
      {kopf("ziel", "Gesucht")}
      {kopf("mw", "Marktwert")}
      {kopf("gehalt", "Gehalt")}
      {kopfHover(NOTE_HOVER_WERT, "note", "Note")}
      <span />
    </div>
  );
  const mitteFunde = (
    <section className="scm-pan" aria-label="Funde" data-testid="sau-mitte">
      <div className="scm-pk">
        <h2>{aktuelleKarte ? `Funde: ${aktuelleKarte.titel}` : "Funde"}</h2>
        {aktuelleKarte ? <small>{aktuelleKarte.fundeAnzahl} Funde aus {aktuelleKarte.gesichtet} gesichteten Spielern</small> : null}
        <span className="sp" />
        {aktuelleKarte?.neueFunde ? <span className="scm-mk p">{aktuelleKarte.neueFunde} neu beim letzten Spieltag</span> : null}
        <button type="button" className="scm-lk" onClick={() => onOpenMarket()}>Zum Transfermarkt ›</button>
      </div>
      {meldung ? <div className="scm-nb" data-testid="sau-meldung">{meldung}</div> : null}
      <div className="scm-pb sau-tab">
        {!aktuelleKarte ? (
          <div className="scm-leer">
            <h3>Noch keine Aufträge</h3>
            <p>Lege einen Auftrag an, dann deckt dein Scout jeden Spieltag neue Spieler auf. Gefundene Spieler erscheinen hier und im Transfermarkt mit einer Marke.</p>
          </div>
        ) : aktuelleKarte.funde.length === 0 && aktuelleKarte.knapp.length === 0 && modell.kurzberichte.length === 0 ? (
          <div className="scm-leer" data-testid="sau-leer">
            <h3>Noch keine Funde</h3>
            <p>{aktuelleKarte.pausiert ? "Der Auftrag ist pausiert." : modell.punkte ? `Die ersten Funde kommen nach dem nächsten Spieltag. Das Suchfeld hat ${aktuelleKarte.suchfeld} Spieler, ${aktuelleKarte.gesichtet} sind schon gesichtet.` : `Der Auftrag sichtet ${aktuelleKarte.tempo} Spieler je Spieltag${aktuelleKarte.scouts != null ? ` (${aktuelleKarte.scouts} ${aktuelleKarte.scouts === 1 ? "Scout" : "Scouts"})` : ""}. Das Suchfeld hat ${aktuelleKarte.suchfeld} Spieler, ${aktuelleKarte.gesichtet} sind schon gesichtet.`}</p>
          </div>
        ) : (
          <>
            {fundKopf}
            {aktuelleKarte.funde.length === 0 ? <p className="scm-hinw" data-testid="sau-keine-funde">Noch keine Funde in diesem Auftrag.</p> : null}
            {sortiert(aktuelleKarte.funde).map(zeile)}
            {aktuelleKarte.knapp.length > 0 ? (
              <>
                <div className="sau-gruppe">Knapp daneben <span>gesichtet, erfüllen den Auftrag aber nicht ganz</span></div>
                {sortiert(aktuelleKarte.knapp).map(zeile)}
              </>
            ) : null}
            {modell.kurzberichte.length > 0 ? (
              <>
                <div className="sau-gruppe" data-testid="sau-kurz-kopf">Weitere Gesichtete <span>passen nicht, du weißt aber etwas über sie; das Wissen verblasst langsam</span></div>
                {sortiert(modell.kurzberichte).map(zeile)}
              </>
            ) : null}
          </>
        )}
        <div className="sau-fuss">
          <div><b>Hier in der Fundliste</b><small>bis zu 10 je Auftrag, beste Note oben</small></div>
          <div><b>Im Transfermarkt</b><small>wie gewohnt, mit der Marke „Fund“</small></div>
          <div><b>Auf der Wunschliste</b><small>dort wird ein Fund voll aufgedeckt</small></div>
        </div>
      </div>
    </section>
  );

  /* ---------------------------------------------------------------- Rechts: Kurzbericht */
  const bericht = (
    <section className="scm-pan" aria-label="Kurzbericht" data-testid="sau-rechts">
      {aktuellerFund ? (
        <>
          <div className="scm-kopf3">
            <Portrait id={aktuellerFund.playerId} name={aktuellerFund.name} />
            <div>
              <span className={`scm-mk ${aktuellerFund.knapp ? "q" : "p"}`}>{aktuellerFund.knapp ? (modell.kurzberichte.some((k) => k.playerId === aktuellerFund.playerId) ? "Kurzbericht, passt nicht" : "Knapp daneben") : "Fund"}</span>
              <h3>{aktuellerFund.name}</h3>
              <small className="scm-sub"><KlassenFarbTag className={aktuellerFund.className} mitAchse={false} /> · {aktuellerFund.race}</small>
            </div>
          </div>
          <div className="scm-pb">
            <div className="scm-ab"><b>Fähigkeiten</b><span>{aktuellerFund.achsen.pow.exakt ? "genau bekannt" : "Bereich, bis der Scout ihn voll kennt"} · oranger Strich: Schnitt deiner besten sechs <SkalaSchild skala="liga" name="Liga" /></span></div>
            <div className="scm-achsen">
              {(["pow", "spe", "men", "soc"] as const).map((a) => {
                const w = aktuellerFund.achsen[a];
                return (
                  <div key={a} className={`spn a-${a}`}>
                    <em>{SCOUT_ACHSEN_NAME[a]}</em>
                    <span className="bahn">
                      <WertBalken ueber wert={w.farbe} skala="liga" grenzen={stufenGrenzen[a] ?? null} feldName="deiner Liga" />
                      {w.exakt ? null : <s className="sau-bandbreit" style={{ left: `${Math.min(100, w.von)}%`, width: `${Math.max(1, Math.min(100, w.bis) - w.von + 1)}%` }} />}
                      <u style={{ left: `${Math.min(100, modell.kaderSchnitt[a])}%` }} title={`Schnitt deiner besten sechs: ${Math.round(modell.kaderSchnitt[a])}`} />
                    </span>
                    <WertKaestchen wert={w.farbe} text={w.text} nebel={!w.exakt} skala="liga" grenzen={stufenGrenzen[a] ?? null} feldName="deiner Liga" />
                  </div>
                );
              })}
            </div>
            <div className="scm-kas3">
              <div className="ka"><small>Marktwert</small><strong className="bc-t">{aktuellerFund.marktwertText}</strong></div>
              <div className="ka"><small>Gehalt je Saison</small><strong className="bc-t">{geld(aktuellerFund.gehalt)}</strong></div>
              <div className="ka"><small>Wissen</small><strong className="bc-t">{aktuellerFund.wissenProzent} %</strong></div>
            </div>
            {aktuellerFund.potenzial ? (
              <div className="sau-potbox" data-testid="sau-potenzial" title={`Potenzial laut Scout${aktuellerFund.potenzial.exakt ? ", genau bekannt" : `, Spanne von ${aktuellerFund.potenzial.bis - aktuellerFund.potenzial.von + 1} Punkten; je mehr der Scout über ihn weiß, desto enger wird sie, ein kleiner Rest bleibt immer`}. Helle Fläche = Potenzial, Strich = Stärke heute.${aktuellerFund.potenzial.talent ? " Talent: schon die Untergrenze liegt klar über der Stärke heute." : ""}`}>
                <div className="scm-ab"><b>Potenzial</b><span>heute <b className="bc-t">{heuteText(aktuellerFund.potenzial)}</b> · Potenzial <b className={`bc-t ${absoluteStufenKlasse(aktuellerFund.potenzial.farbe)}`.trim()}>{potenzialText(aktuellerFund.potenzial)}</b>{aktuellerFund.potenzial.talent ? <> · <b className="plus">Talent</b></> : null}</span></div>
                <span className="sau-potbahn">
                  <i style={{ left: `${aktuellerFund.potenzial.von}%`, width: `${Math.max(1.5, aktuellerFund.potenzial.bis - aktuellerFund.potenzial.von + 1)}%` }} />
                  <u style={{ left: `${Math.min(100, aktuellerFund.potenzial.heuteBis)}%` }} />
                </span>
              </div>
            ) : null}
            <div className="scm-ab"><b>Was der Scout gesehen hat</b><span>Stufe {aktuellerFund.wissensStufe} von 5</span></div>
            {aktuellerFund.ziele.length === 0 ? (
              <p className="sau-text">Dieser Auftrag sucht nur nach öffentlichen Kriterien: alles Gesuchte ist schon sichtbar.</p>
            ) : (
              aktuellerFund.ziele.map((ziel, i) => (
                <p key={i} className="sau-text">
                  <b>{ziel.label}:</b> {ziel.exakt ? <>genau <b className="bc-t">{ziel.text}</b></> : <>zwischen <b className="bc-t">{ziel.text}</b></>}, gesucht ab <b className="bc-t">{ziel.schwelle}</b>.
                  {ziel.exakt ? "" : " Der Scout kennt den Wert noch nicht genau; ein Platz auf der Wunschliste deckt ihn voll auf."}
                </p>
              ))
            )}
            {aktuellerFund.vergleich ? (
              <p className="sau-text" data-testid="sau-vergleich">
                <b>Dein Kader:</b>{" "}
                {aktuellerFund.vergleich.rang === 1
                  ? <>Wäre dein <b>bester Mann in {SCOUT_ACHSEN_NAME[aktuellerFund.vergleich.achse]}</b></>
                  : <>Käme in {SCOUT_ACHSEN_NAME[aktuellerFund.vergleich.achse]} auf <b>Platz {aktuellerFund.vergleich.rang} von {aktuellerFund.vergleich.kaderGroesse + 1}</b></>}
                {aktuellerFund.vergleich.besterWert != null ? <> (dein Bester{aktuellerFund.vergleich.besterName ? `, ${aktuellerFund.vergleich.besterName},` : ""} hat {Math.round(aktuellerFund.vergleich.besterWert)}{aktuellerFund.vergleich.sechsterWert != null ? `, dein Sechster ${Math.round(aktuellerFund.vergleich.sechsterWert)}` : ""})</> : null}
                {aktuellerFund.vergleich.top6Plus > 0 ? <>. Der Schnitt deiner besten sechs stiege um <b className="plus">+{aktuellerFund.vergleich.top6Plus.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>.</> : <>. Er käme nicht unter deine besten sechs.</>}
              </p>
            ) : null}
            <div className="sau-wirk" data-testid="sau-wirkung">
              <WirkungAufKader wirkungen={kaderWirkung.map((w) => w.liga)} namen={kaderKontext?.namen ?? {}} />
              <KaderWirkungJeDisziplin zeilen={kaderWirkung} />
            </div>
            {aktuellerFund.knapp ? <p className="sau-text">Liegt höchstens 10 Punkte unter dem Ziel. Mit mehr Wissen kann er noch auftauchen oder ganz herausfallen.</p> : null}
            <div className="sau-knoepfe">
              <button type="button" className="scm-kn gold" disabled={sperre || aktuellerFund.aufWunschliste} onClick={() => aufWunschliste(aktuellerFund)} data-testid="sau-wunschliste">
                {aktuellerFund.aufWunschliste ? "Auf der Wunschliste" : "Auf die Wunschliste"}
              </button>
              <button type="button" className="scm-kn" onClick={() => (onOpenPlayer ? onOpenPlayer(aktuellerFund.playerId) : onOpenMarket(aktuellerFund.playerId))} data-testid="sau-profil">Profil</button>
              <button type="button" className="scm-kn" onClick={() => onOpenMarket(aktuellerFund.playerId)} data-testid="sau-markt">Zum Markt</button>
              <button type="button" className="scm-kn warn" disabled={sperre} onClick={() => passtNicht(aktuellerFund)} data-testid="sau-passt-nicht">Passt nicht</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="scm-pk"><h2>Kurzbericht</h2></div>
          <div className="scm-pb"><p className="scm-hinw">Wähle einen Fund in der Liste, dann erscheint hier der Kurzbericht des Scouts.</p></div>
        </>
      )}
    </section>
  );

  /* ---------------------------------------------------------------- Formular (Mitte und rechts) */
  const formular =
    entwurf != null ? (
      <ScoutAuftragFormular
        gameState={gameState}
        teamId={teamId}
        modell={modell}
        entwurf={entwurf}
        onEntwurf={setEntwurf}
        aendereId={aendereId}
        meldung={meldung}
        onStart={speichern}
        onAbbrechen={zurueck}
        suchfeld={scoutSuchfeldGroesse(gameState, teamId, entwurfZuEingabe(entwurf))}
      />
    ) : null;

  return (
    <section className="bc scm sau" data-testid="scout-auftraege" data-ansicht={ansicht}>
      {kopfzeile}
      <div className="scm-arbeit sau-arbeit">
        {kartenSpalte}
        {ansicht === "formular" && formular ? formular : (<>{mitteFunde}{bericht}</>)}
      </div>
    </section>
  );
}
