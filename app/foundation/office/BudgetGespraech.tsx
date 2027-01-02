"use client";

/**
 * BUDGET-GESPRAECH MIT DEM VORSTAND (23.11., Chris: „bau das“). Vorlage: public/mockups/budget-gespraech-22-11.html, Konzept
 * docs/design/budget-gespraech-s1-22-11.md. Neu gebaut im Mockup-Stil (eigene Komponente, eigenes CSS), nicht in eine alte Seite eingehaengt.
 * Drei Schritte: Lage, Verhandeln, Vereinbarung. Links der Vorstand mit seiner Antwort (feste Regel, kein Wuerfel), rechts der Entwurf.
 * Alle Zahlen kommen aus `beurteileBudgetWahl` und damit aus `berechneVorstandBudgetStand` auf dem Stand NACH der Wahl: gezeigt = gebucht.
 * Mehrspieler: das Team kommt vom Aufrufer (aktiver Manager), geschrieben wird ueber `POST /api/finance/vorstand` (`budget_unterschreiben`).
 */

import { useEffect, useMemo, useState } from "react";

import { BcHero, BcIcon, BcReiter, TeamLink } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { gehaltsbudgetNachDraft, nachDraftSatz } from "@/lib/finance/draft-gehalt-boden-ansicht";
import { liesBudgetEntwurf, merkeBudgetEntwurf, vergissBudgetEntwurf, gezeigteTischPunkte } from "@/lib/finance/budget-gespraech-entwurf";
import { gehaltAusKasseTeile } from "@/lib/finance/gehalt-aus-kasse";
import { DRAFT_RUECKLAGE_GRUND, ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import { draftGeldLageFuer, empfohlenesGehalt, wunschAus, wunschSatz } from "@/lib/finance/liga-geld";
import { anzeigeBudgetStand, draftKasseAus, draftKasseHover, draftKasseSatz, draftKassenPlaetze } from "@/lib/finance/draft-kassen-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import {
  BUDGET_VORSCHLAG,
  budgetStartWahl,
  BUDGET_ZUSAGE_TEXT,
  beurteileBudgetWahl,
  budgetTisch,
  kaeufeDieserSaison,
  lesBudgetVereinbarung,
  wendeGegenangebotAn,
  type BudgetAmbition,
  type BudgetRuecklage,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { AMBITION_NAME, INVESTITION_NAME } from "@/lib/finance/budget-hebel-tabellen";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import { bereinigeTischWahl, beurteileTisch, rechneTisch, tischGesperrt, tischLage, verhandlungstischGilt, wasBrauchstDu, wasGibstDu, type TischLage, type TischWahl } from "@/lib/finance/verhandlungstisch";
import { BEREICH_WORT } from "@/lib/finance/verhandlungstisch-punkte";
import { lesVorstandZustand } from "@/lib/finance/vorstand-budgetfreigabe";
import { CHARAKTER_TEXT, VERHANDLUNG_VERTRAUEN_FAKTOR, gespraechCharakter, verhandlungNeuFuer } from "@/lib/finance/vorstand-gespraech";
import { pflichtKaderFuer, vorstandStufenFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { ENTWICKLUNGS_ALTER_MAX, entwicklungsplaetzeAnzahl } from "@/lib/foundation/entwicklungsplaetze-kader";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";
import { budgetZielBuchung, zielBuchungSatz, type BudgetZielBuchung } from "@/lib/finance/budget-ziel-buchung";
import { UMSCHICHT_GRENZE_ANTEIL } from "@/lib/finance/vorstand-budgetfreigabe";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { draftGeldFaktorFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { C, prozent, vz, zahl } from "./office-format";

import BudgetHebelSpalten from "./BudgetHebelSpalten";
import { Verhandlungstisch, type TischKachel, type TischWerk } from "./Verhandlungstisch";

import { VORSTAND_PORTRAET as PORTRAET } from "@/lib/finance/vorstand-portraet";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";

import "./budget-gespraech.css";

const TISCH_SATZ = { antreiber: "Er will Ergebnisse.", kaufmann: "Er rechnet.", kassenwart: "Er hütet die Kasse." } as const;

const STUFEN_NAME: Record<string, string> = { hoch: "hoch", standard: "Standard", niedrig: "niedrig", knapp: "knapp", sparauflage: "Sparauflage" };
const SPIELTAGE = 20;
const f1 = (v: number) => zahl(v, 1);

export type BudgetGespraechProps = {
  gameState: GameState;
  teamId: string;
  onAktion?: VorstandAktionFn;
  kannSchreiben: boolean;
  /** Im Draft-Tor: „Zum Draft“ nach der Unterschrift. */
  onFertig?: () => void;
  /** START-ZIELE: nach der Unterschrift kommt erst der Sponsor. */
  fertigLabel?: string;
  /** Im Draft-Tor haelt die Seite den Draft an, bis alle unterschrieben haben. */
  imTor?: boolean;
  /** Teams (Namen), auf die der Draft noch wartet. */
  wartetAuf?: string[];
  /** Im Office: zurueck zum Vorstand. */
  onZurueck?: () => void;
  /** Spielstand-Kennung: nur damit bleibt der Schritt bis zur Unterschrift ueber das Neuladen erhalten. */
  saveId?: string | null;
};

export default function BudgetGespraech({ gameState, teamId, onAktion, kannSchreiben, onFertig, imTor = false, wartetAuf = [], onZurueck, fertigLabel = "Zum Draft", saveId }: BudgetGespraechProps) {
  const stempel = lesBudgetVereinbarung(gameState, teamId);
  const gekauft = kaeufeDieserSaison(gameState, teamId) > 0;
  const ablageOrt = saveId ? { saveId, seasonId: gameState.season.id, teamId } : null;
  const [gemerkt] = useState(() => (ablageOrt && !stempel ? liesBudgetEntwurf(ablageOrt, budgetStartWahl(gameState, teamId)) : null));
  const [schritt, setSchritt] = useState<1 | 2 | 3>(stempel ? 3 : (gemerkt?.schritt ?? 1));
  const [wahl, setWahl] = useState<BudgetWahl>(() => gemerkt?.wahl ?? budgetStartWahl(gameState, teamId));
  // Bis zur Unterschrift merken; mit Stempel (oder zurueck auf der Lage) die Ablage raeumen.
  // VERHANDLUNGSTISCH (24.12., neue Spiele): statt der Hebel liegt ein Tisch in Schritt 2; `punkte` ist seine Wahl (nach der Unterschrift die unterschriebene).
  // GELD_REST: Vor dem Draft rechnet der Gehaltstopf mit dem festen Richtwert; das erwartete TV-Geld steht in „Geld in der Liga“.
  const rechenwertImDraft = geldRestFuer(gameState) === "neu" && draftGeldFaktorFuer(gameState, teamId) > 1;
  const tischModus = useMemo(() => verhandlungstischGilt(gameState), [gameState]);
  const lageTisch = useMemo(() => (tischModus ? tischLage(gameState, teamId) : null), [tischModus, gameState, teamId]);
  const [punkte, setPunkte] = useState<TischWahl>(() => gemerkt?.punkte ?? ((stempel ? lesVorstandZustand(gameState, teamId).tisch?.wahl : null) as TischWahl | null) ?? {});
  useEffect(() => {
    if (!saveId) return;
    const ort = { saveId, seasonId: gameState.season.id, teamId };
    if (stempel || schritt === 1) vergissBudgetEntwurf(ort);
    else merkeBudgetEntwurf(ort, { schritt, wahl, punkte });
  }, [saveId, gameState.season.id, teamId, stempel, schritt, wahl, punkte]);
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const gezeigtePunkte = gezeigteTischPunkte(schritt, stempel ? (lesVorstandZustand(gameState, teamId).tisch?.wahl as TischWahl | undefined) ?? {} : null, punkte);

  // Im Startdraft zeigt die Seite die Toepfe, wie sie wirklich gelten (`draft-kassen-anzeige`), die Beurteilung selbst bleibt unveraendert.
  const u = useMemo(() => {
    const r = lageTisch ? beurteileTisch(gameState, teamId, lageTisch, gezeigtePunkte) : beurteileBudgetWahl(gameState, teamId, wahl);
    return { ...r, stand: anzeigeBudgetStand(gameState, r.stand), standAntrag: r.standAntrag && anzeigeBudgetStand(gameState, r.standAntrag) };
  }, [gameState, teamId, wahl, lageTisch, gezeigtePunkte]);
  const v0 = useMemo(() => {
    const r = beurteileBudgetWahl(gameState, teamId, BUDGET_VORSCHLAG);
    return { ...r, stand: anzeigeBudgetStand(gameState, r.stand) };
  }, [gameState, teamId]);
  // GELD IN DER LIGA (24.12.): im Startdraft steht groß das empfohlene Gehalt (dieselbe Zahl wie dort), der Topf klein als Obergrenze.
  const draftLage = useMemo(() => draftGeldLageFuer(gameState, teamId, v0.stand), [gameState, teamId, v0.stand]);
  const empfohlen = (topf: number) => (draftLage ? empfohlenesGehalt(draftLage.einnahmen, draftLage.line1, topf) : null);
  // Chris 24.12.: mit gemeinsamer Kasse sperrt die Obergrenze nichts, sie wird darum nicht gezeigt; das empfohlene Gehalt heißt Wunsch des Vorstands.
  const wunsch = draftLage?.weicheGrenze ? wunschAus(draftLage) : null;
  const wunschAbweichung = (topf: number) => empfohlen(topf)! - empfohlen(v0.stand.gehalt.gesamt)!;
  const nachDraft = useMemo(() => gehaltsbudgetNachDraft(gameState, teamId), [gameState, teamId]);
  const tisch = useMemo(() => budgetTisch(gameState), [gameState]);
  // Am Tisch kommt der Zusatz aus den Zusagen, nicht aus dem Saisonziel (das gibt es nur einmal).
  const herkunft = lageTisch ? "deinen Zusagen" : "deinem Ziel";
  // Vorschau: mit einem ausgehandelten Ziel wandert die Vertrauens-Skala mit ("Alles auf eine Karte" ist eine eigene Wette).
  const zielVorschau = wahlAlles(u) ? null : u.zielRang;
  const buchung = useMemo(() => budgetZielBuchung(gameState, teamId, zielVorschau), [gameState, teamId, zielVorschau]);
  const buchungVorschlag = useMemo(() => budgetZielBuchung(gameState, teamId, v0.zielRang), [gameState, teamId, v0.zielRang]);
  // Pflichtkader und Hoechstkader aus dem Spielstand (Mindestkader 12), nie fest.
  const pflicht = pflichtKaderFuer(gameState);
  const maxKader = kaderGrenzenFuer(gameState).maximum;
  // Dazu die Entwicklungsplaetze (nur Spieler bis 23), Zahl aus der Regel (0 oder 2).
  const jungPlaetze = entwicklungsplaetzeAnzahl(gameState);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const ch = gespraechCharakter(gameState, teamId);
  const wappen = getStaticTeamLogoUrl(teamId) ?? team?.logoPath ?? null;
  const s = u.stand;
  // BUDGET-HEBEL: bei Gegenangebot oder Ablehnung zeigt der Entwurf den ANTRAG (orange, noch nicht zugesagt), damit man sieht, wofuer man balanciert.
  const antragOffen = u.hebel && u.urteil !== "zustimmung" && !u.sperre && u.standAntrag != null;
  const sA = antragOffen ? u.standAntrag! : s;
  const saisonNr = Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1);
  const unterschrieben = stempel != null;
  const darf = kannSchreiben && Boolean(onAktion) && !busy && !gekauft;
  const kl = u.urteil === "zustimmung" ? "zusage" : u.urteil === "gegenangebot" ? "gegen" : "nein";
  // Am Tisch dieselben Worte wie in seiner Antwort („Noch nicht“ statt „Gegenangebot“, das er dort nicht stellt).
  const wort = tischModus
    ? u.urteil !== "zustimmung" ? (u.urteil === "gegenangebot" ? "Noch nicht" : "Ablehnung") : Object.keys(gezeigtePunkte).length ? "Einverstanden" : "Sein Vorschlag"
    : u.urteil === "zustimmung" ? "Zusage" : u.urteil === "gegenangebot" ? "Gegenangebot" : "Ablehnung";
  const alles = wahlAlles(u);
  const kassen = s.herleitung.anfangskasse;

  const setze = (p: Partial<BudgetWahl>, neuVerhandeln = true) => setWahl((w) => ({ ...w, ...p, ...(neuVerhandeln && ("ambition" in p || "ruecklage" in p) ? { zusagen: [] } : {}) }));

  async function unterschreibe(mitWahl: BudgetWahl, mitPunkten: TischWahl = punkte) {
    if (!onAktion) return false;
    setBusy(true);
    try {
      const r = await onAktion(tischModus ? { aktion: "tisch_unterschreiben", punkte: mitPunkten } : { aktion: "budget_unterschreiben", wahl: mitWahl });
      setMeldung(r.meldung);
      if (r.ok) {
        setPunkte(mitPunkten);
        setSchritt(3);
      }
      return r.ok;
    } finally {
      setBusy(false);
    }
  }

  // „Vorstandsforderungen ohne Änderung akzeptieren“ (Chris 24.12.): sein Vorschlag gilt, auch wenn vorher etwas ausgewählt war, und das
  // Gespräch ist zu. Schon Unterschriebenes bleibt. Kostet kein Vertrauen und kein Gespräch.
  async function ohneAenderung() {
    if (!unterschrieben && darf && !(await unterschreibe(budgetStartWahl(gameState, teamId), {}))) return;
    setWahl(budgetStartWahl(gameState, teamId));
    // Offene Bitten verfallen: auf dem Tisch liegt danach nur, was schon unterschrieben war, sonst nichts.
    setPunkte(stempel ? ((lesVorstandZustand(gameState, teamId).tisch?.wahl as TischWahl | undefined) ?? {}) : {});
    if (imTor) {
      // Im Tor führt „Weiter“ erst, wenn alle unterschrieben haben; sonst bleibt die Vereinbarung stehen.
      if (onFertig && wartetAuf.length === 0) onFertig();
    } else onZurueck?.();
  }
  const ohneKnopf = (
    <button type="button" className="btn" data-testid="vt-ohne-aenderung" disabled={busy} onClick={() => void ohneAenderung()}>Vorstandsforderungen ohne Änderung akzeptieren</button>
  );

  // Kader-Ausblick: wie viele Spieler tragen beide Toepfe zum Marktpreis (Median des freien Marktes).
  const platzFee = Math.max(1, u.standVorschlag.kaderpflicht.platzAbloese);
  const platzGeh = Math.max(0.1, u.standVorschlag.kaderpflicht.platzGehalt);
  const nT = sA.investition.gesamt / platzFee;
  const nG = sA.gehalt.gesamt / platzGeh;
  // Startdraft: eine Kasse fuer Abloesen und hohe Gehaelter (null ausserhalb).
  const kasse = draftKasseAus(gameState, sA);
  const kasseV0 = draftKasseAus(gameState, v0.stand);
  const c1 = (v: number) => C(v, 1);
  const kader = Math.min(maxKader + jungPlaetze, Math.floor((kasse ? draftKassenPlaetze(kasse, platzFee, platzGeh) : Math.min(nT, nG)) + 1e-9));
  const kaderV0 = Math.min(maxKader + jungPlaetze, Math.floor((kasseV0 ? draftKassenPlaetze(kasseV0, platzFee, platzGeh) : Math.min(v0.stand.investition.gesamt / platzFee, v0.stand.gehalt.gesamt / platzGeh)) + 1e-9));
  const kaderZiel = Math.max(pflicht, Math.min(maxKader, Math.round(identity?.playerOpt ?? pflicht)));

  const titel: Array<[string, string, string]> = [
    ["Lage", prozent(u.quoteBasis), "Freigabe"],
    ["Verhandeln", wort, "Antwort"],
    ["Vereinbarung", unterschrieben ? "gestempelt" : "offen", "Stand"],
  ];
  const vorstandTeam = (
    <>
      <BcHero
        wappen={wappen}
        wappenAlt={team?.name}
        dachzeile={<>Office · Vorstand</>}
        titel="Budget-Gespräch"
        untertitel={
          <>
            <b className="bc-t"><TeamLink id={teamId}>{team?.name}</TeamLink></b> · Saison {saisonNr} · {saisonNr <= 1 ? "vor dem Draft" : "vor dem Transferfenster"}
          </>
        }
        mitte={titel.map(([name, erw, erwText], i) => (
          <BcReiter
            key={name}
            aktiv={schritt === i + 1}
            onClick={() => setSchritt((i + 1) as 1 | 2 | 3)}
            eyebrow={`Schritt ${i + 1} von 3`}
            titel={name}
            symbol={schritt > i + 1 || (i === 2 && unterschrieben) ? <BcIcon name="check" /> : <span>{i + 1}</span>}
            wert={erw}
            wertNote={erwText.length > 0 ? erwText : undefined}
          />
        ))}
        rechts={
          imTor ? (
            <div className="bgs-frist">
              <span className="gk">Draft beginnt</span>
              <strong>{wartetAuf.length > 0 ? `wartet auf ${wartetAuf.join(", ")}` : "sobald alle unterschrieben haben"}</strong>
            </div>
          ) : onZurueck ? (
            <button type="button" className="btn" onClick={onZurueck}><BcIcon name="zurueck" />Zum Office</button>
          ) : null
        }
      />
    </>
  );

  /* ---------------------------------------------------------------- links: der Vorstand */
  const p = PORTRAET[ch.charakter];
  const rede =
    schritt === 1 ? (
      <>
        „{saisonNr <= 1 ? "Wir kennen uns noch nicht. " : ""}Mein Vertrauen von <b>{f1(u.vertrauen ?? 5)}</b> kommt aus dem, wofür dieser Verein steht. Dafür gebe ich <b>{prozent(u.quoteBasis)}</b> frei. Nehmen Sie das, oder verhandeln Sie.“
      </>
    ) : u.sperre ? (
      <>{u.sperre} Erst liefern, dann wetten.</>
    ) : u.urteil === "zustimmung" ? (
      u.preis === 0 && u.zusagen.length === 0 ? (
        <>„Das ist mein Vorschlag. Daran halte ich mich.“</>
      ) : (
        <>
          „Einverstanden.“ Ihr Gewicht <b>{f1(u.gewicht)}</b> deckt den Preis <b>{f1(u.preis)}</b>.
        </>
      )
    ) : u.urteil === "gegenangebot" ? (
      tischModus ? (
        <>„Fast.“ Es fehlen <b>{f1(u.luecke)}</b> Punkte am Tisch.</>
      ) : u.hebel ? (
        <>
          „Fast.“ Es fehlen <b>{f1(u.luecke)}</b> Punkte. Ich stimme zu, wenn Sie: <b>{u.gegenangebot.map((k) => `${k.text} (+${f1(k.punkte).replace(",0", "")})`).join(" und ")}</b>.
        </>
      ) : (
        <>
          „Fast.“ Es fehlen <b>{f1(u.luecke)}</b> Punkte. Er stimmt zu mit: <b>{u.vorschlag.map((a) => BUDGET_ZUSAGE_TEXT[a]).join(" und ")}</b>.
        </>
      )
    ) : (
      <>
        „Nein.“ Es fehlen <b>{f1(u.luecke)}</b> Punkte, mehr als Zusagen ausgleichen. Kleiner bitten.
      </>
    );
  const skala = Math.max(30, u.preis, u.gewicht) * 1.08;
  const stufenTab = vorstandStufenFuer(gameState);
  const stufeSchwelle = (() => {
    const i = stufenTab.findIndex((x) => Math.abs(x.anteil - u.quoteBasis) < 1e-9);
    return i <= 0 ? null : stufenTab[i - 1]!.abVertrauen;
  })();

  const links = (
    <section className="pan" aria-label="Vorstand">
      <div className="pk"><h2>Der Vorstand</h2><span className="sp" /><span className="hin">antwortet nach fester Regel</span></div>
      <div className="kb">
        <div className="vs-kopf">
          <span className={`vs-bild ${schritt === 1 ? "" : kl}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/portraits/vorstand/${p.datei}.png`} alt={`Vorstand, ${CHARAKTER_TEXT[ch.charakter].name} (${p.rasse})`} onError={(e) => ((e.currentTarget.parentElement as HTMLElement).classList.add("ohne"), e.currentTarget.remove())} />
            <span className="rasse">{p.rasse}</span>
          </span>
          <div>
            <span className="gk">Charakter aus der Team-Identität</span>
            <h3>{CHARAKTER_TEXT[ch.charakter].name}</h3>
            <p>{CHARAKTER_TEXT[ch.charakter].satz}</p>
          </div>
        </div>
        <div className="werte">
          <div><span className="gk">Vertrauen</span><strong className="t">{f1(u.vertrauen ?? 5)}</strong></div>
          <div><span className="gk">Finanzwert</span><strong className="t">{f1(normiere(identity?.finances))}</strong></div>
          <div><span className="gk">Ambition</span><strong className="t">{f1(normiere(identity?.ambition))}</strong></div>
        </div>
        <div className={`blase ${schritt === 1 ? "" : kl}`}>
          {schritt === 1 ? null : (
            <div className="urteil"><b>{wort}</b><span className="sp" />{schritt === 3 && unterschrieben ? <span className="marke gut">gestempelt</span> : null}</div>
          )}
          <div>{rede}</div>
          {schritt > 1 && !tischModus && u.urteil === "gegenangebot" ? (
            <button type="button" className="btn ja" onClick={() => setWahl((w) => (u.hebel ? wendeGegenangebotAn(w, u.gegenangebot) : { ...w, zusagen: [...new Set([...w.zusagen, ...u.vorschlag])] }))}>
              <BcIcon name="check" />Gegenangebot annehmen
            </button>
          ) : null}
        </div>
        <div className="waage">
          <div className="kopf"><span className="gk">Gewicht gegen Preis</span><strong className={`t ${u.luecke > 0 ? "minus" : "plus"}`}>{f1(u.gewicht)} : {f1(u.preis)}</strong></div>
          <div className="wbalken">
            <i className={u.luecke > 0 ? "zu" : ""} style={{ width: `${Math.min(100, (u.gewicht / skala) * 100)}%` }} />
            {u.preis > 0 ? <u style={{ left: `${(u.preis / skala) * 100}%` }} title="Preis" /> : null}
          </div>
          {u.hebel ? (
            <div className="luft"><span>{u.luecke > 0 ? "Es fehlen" : "Luft: so viel darf noch dazu"}</span><b className={`t ${u.luecke > 0 ? "minus" : "plus"}`}>{u.luecke > 0 ? `${f1(u.luecke)} Punkte` : `+${f1(u.gewicht - u.preis)} Punkte`}</b></div>
          ) : null}
          <ul className="posten">
            <li><span>Vertrauen {f1(u.vertrauen ?? 5)} × {verhandlungNeuFuer(gameState) ? String(VERHANDLUNG_VERTRAUEN_FAKTOR).replace(".", ",") : "2"}</span><b className="t plus">+{f1(u.basis)}</b></li>
            {/* Am Tisch koennen es viele Punkte sein: je Seite eine Summenzeile, die Einzelposten im Hover. */}
            {(tischModus ? postenSumme(u.zusagen, "Zusagen") : u.zusagen.map((x) => ({ ...x, name: `Zusage: ${x.text}`, hover: undefined as string | undefined }))).map((x) => <li key={x.name} title={x.hover}><span>{x.name}</span><b className="t plus">+{f1(x.punkte)}</b></li>)}
            {u.bitten.length > 0 ? (tischModus ? postenSumme(u.bitten, "Bitten") : u.bitten.map((x) => ({ ...x, name: `Bitte: ${x.text}`, hover: undefined as string | undefined }))).map((x) => <li key={x.name} title={x.hover}><span>{x.name}</span><b className="t minus">−{f1(x.punkte)}</b></li>) : <li><span>Keine Bitte über den Vorschlag hinaus</span><b className="t">0,0</b></li>}
          </ul>
        </div>
        <div className="vfolgen">
          <span className="gk">Was das fürs Vertrauen heißt{u.zielRang != null ? ` · Ziel Rang ${u.zielRang}` : ""}</span>
          <ZielFolgeZeilen buchung={buchung} zielRang={u.zielRang} zusatz={u.folge} herkunft={herkunft} />
          {u.investFolge ? <div><span>Investition gehalten / nicht, Saisonende</span><b className="t"><span className="plus">{vz(u.investFolge.ok, 2)}</span> / <span className="minus">{vz(u.investFolge.nein, 2)}</span></b></div> : null}
          <div><span>Aus Zusagen und Rücklage, nächste Festlegung</span><b className={`t ${u.folge.sofort < 0 ? "minus" : u.folge.sofort > 0 ? "plus" : ""}`}>{u.folge.sofort ? vz(u.folge.sofort, 2) : "0,0"}</b></div>
          <div><span>Nächste Stufe nach oben</span><b className="t">{u.quoteBasis >= 1 ? "schon 100 %" : stufeSchwelle != null ? `ab ${f1(stufeSchwelle)}` : "—"}</b></div>
        </div>
        <p className="regel">{tischModus ? "Regel: Gewicht ≥ Preis → Zusage. Bis 12 Punkte Lücke → Gegenvorschlag, sonst Ablehnung. Kein Würfel, keine Geldstrafe." : "Regel: Gewicht ≥ Preis → Zusage. Bis 10 Punkte Lücke → Gegenangebot, wenn Zusagen sie decken. Sonst Ablehnung. Kein Würfel, keine Geldstrafe."}</p>
      </div>
    </section>
  );

  /* ---------------------------------------------------------------- Mitte */
  const opt = (gr: "ambition" | "ruecklage", k: BudgetAmbition | BudgetRuecklage, name: string, txt: string, effB: string, effS: string, dis?: boolean) => (
    <button
      type="button"
      key={k}
      className="opt"
      aria-pressed={wahl.ambition !== "alles" && wahl[gr] === k}
      disabled={dis || wahl.ambition === "alles"}
      onClick={() => setze({ [gr]: k } as Partial<BudgetWahl>)}
    >
      <span className="punkt" />
      <span><strong>{name}</strong><span className="txt">{txt}</span></span>
      <span className="eff"><b className="t">{effB}</b>{effS}</span>
    </button>
  );
  const q = u.quoteBasis;
  const qHoch = [0.5, 0.7, 0.8, 0.9, 1].find((x) => x > q + 1e-9) ?? 1;
  const qTief = [...[0.5, 0.7, 0.8, 0.9, 1]].reverse().find((x) => x < q - 1e-9) ?? 0.5;
  const zr = v0.zielRang;
  const ruecklageVoll = v0.stand.herleitung.ruecklageZiel * (saisonNr <= 2 ? 2 : 1);
  const ruecklageFest = ruecklageImStartdraftFest(gameState);
  const dl = (d: number) => (Math.abs(d) < 0.05 ? "" : d > 0 ? "plus" : "minus");
  const dv = (d: number) => (Math.abs(d) < 0.05 ? "±0,0" : `${d > 0 ? "+" : "−"}${f1(Math.abs(d))}`);
  const um = sA.umschichten;
  const grenzeProzent = alles ? 0.25 : UMSCHICHT_GRENZE_ANTEIL[s.wirksamerAnteil] ?? UMSCHICHT_GRENZE_ANTEIL[q] ?? 0.25;
  const deckel = wahl.zusagen.includes("deckel") || (u.hebel && (wahl.gehaltsrahmen === "diszipliniert" || wahl.gehaltsrahmen === "sparkurs"));
  const schiebMin = Math.floor(um.moeglichVon * 2) / 2;
  const schiebMax = Math.floor(um.moeglichBis * 2) / 2;

  const lage = (
    <>
      <div className="pk"><h2>Die Lage {saisonNr <= 1 ? "vor dem Draft" : "vor dem Fenster"}</h2><span className="sp" /><span className="hin">So kommt der Vorstand auf seinen Vorschlag</span></div>
      <div className="kb">
        <div className="raster lage" data-testid="budget-lage">
          <div className="karte">
            <h3>Vertrauen → Freigabe</h3>
            <div className="unter">{saisonNr <= 1 ? "In Saison 1 gibt es kein Vorjahr. Das Startvertrauen ist das Vertrauen aus der Team-Identität." : "Das Vertrauen aus der abgelaufenen Saison bestimmt die Stufe."}</div>
            <div className="leiter">
              {stufenTab.map((st, i) => (
                <div key={st.stufe} className={Math.abs(st.anteil - q) < 1e-9 ? "an" : ""}>
                  <span>{i === stufenTab.length - 1 ? "darunter" : `ab ${f1(st.abVertrauen)}`}</span>
                  <span>{STUFEN_NAME[st.stufe]}{Math.abs(st.anteil - q) < 1e-9 ? ` · ${team?.name} steht bei ${f1(u.vertrauen ?? 5)}` : ""}</span>
                  <b className="t">{prozent(st.anteil)}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="karte">
            <h3>Transfertopf<span className="sp" /><span className="marke" style={{ background: "var(--heim)" }}>Ablösen · Gebäude</span></h3>
            <div className="unter">{kasseV0 ? <span title={draftKasseHover(kasseV0, c1)}>Im Startdraft gibt der Vorstand alles frei, was über der Rücklage liegt. Aus dieser Kasse zahlst du auch hohe Gehälter.</span> : "Das Geld bleibt auf dem Konto. Der Vorstand gibt nur einen Teil zum Ausgeben frei."}</div>
            <div className="rech">
              <div><span>Kasse zum Start</span><b className="t">{C(v0.stand.herleitung.anfangskasse, 1)}</b></div>
              {kasseV0 ? (
                <div data-testid="bg-draft-ruecklage"><span>− Rücklage nach Finanzwert {f1(v0.stand.herleitung.finanzwert)}<small>bleibt im Startdraft ganz stehen</small></span><b className="t">−{C(Math.max(0, v0.stand.herleitung.anfangskasse - v0.stand.investition.gesamt), 1)}</b></div>
              ) : (
                <>
                  <div><span>− Rücklage nach Finanzwert {f1(v0.stand.herleitung.finanzwert)}<small>{saisonNr <= 1 ? "in Saison 1 die Hälfte von " : "voll: "}{C(v0.stand.herleitung.ruecklageZiel * (saisonNr <= 1 ? 2 : 1), 1)}</small></span><b className="t">−{C(v0.stand.herleitung.ruecklageZiel, 1)}</b></div>
                  <div><span>− Gehaltspuffer<small>7 Spieltage Gehalt, soweit die Rücklage sie nicht deckt{saisonNr <= 1 ? "; Saison 1 halb" : ""}</small></span><b className="t">{v0.stand.herleitung.gehaltspuffer > 0.04 ? "−" : ""}{C(v0.stand.herleitung.gehaltspuffer, 1)}</b></div>
                  <div><span>× Freigabe</span><b className="t">{prozent(v0.stand.wirksamerAnteil)}</b></div>
                </>
              )}
              <div className="summe"><span>Transfertopf</span><b className="t">{C(v0.stand.investition.gesamt, 1)}<small>{C(v0.stand.investition.gesperrt + v0.stand.investition.ausgegeben * 0, 1)} bleiben gesperrt auf dem Konto</small></b></div>
            </div>
          </div>
          <div className="karte">
            <h3>Gehaltstopf<span className="sp" /><span className="marke" style={{ background: "var(--gast)" }}>Verträge</span></h3>
            <div className="unter">
              {wunsch
                ? "Der Wunsch richtet sich danach, was sich voraussichtlich trägt."
                : v0.stand.herleitung.festeEinnahmen != null
                ? nachDraft != null
                  ? "Feste Einnahmen, voller Kader höchstens +10 %, gekürzt höchstens auf 75 %."
                  : v0.stand.herleitung.eigeneEinnahmen != null
                    ? "Basis sind alle erwarteten Einnahmen. Das Gehalt eines vollen Kaders hebt sie höchstens um 10 %. Gekürzt wird höchstens auf 75 %."
                    : "Basis sind die festen Einnahmen. Das Gehalt eines vollen Kaders hebt sie höchstens um 10 %. Gekürzt wird höchstens auf 75 %."
                : `Tragbar ist das Höhere aus den erwarteten Einnahmen (${v0.stand.herleitung.tvErwartung != null ? "TV-Gelder und Sponsor" : "Sponsor"}) und dem Gehalt eines vollen Kaders. Gekürzt wird höchstens auf 75 %.`}
              {v0.stand.herleitung.ohneEinnahmen ? <b data-testid="bg-gehalt-vorlaeufig"> Vorläufig: ohne Sponsor. Nach der Sponsorwahl rechnet der Vorstand mit den festen Einnahmen neu.</b> : null}
              {nachDraft != null ? <b data-testid="bg-gehalt-nach-draft"> {nachDraftSatz(nachDraft, (v) => C(v, 1))}</b> : !wunsch && v0.stand.herleitung.draftGeldFaktor ? <b data-testid="bg-gehalt-startgeld"> Mit Startgeld: gilt nur im Draft, danach wird ohne den Faktor neu gerechnet.</b> : null}
            </div>
            <div className="rech">
              {v0.stand.herleitung.tvErwartung != null ? (
                <>
                  <div data-testid="bg-gehalt-tv"><span>TV-Gelder{rechenwertImDraft ? ", Rechenwert nur im Draft" : ", erwartet"}</span><b className="t">{C(v0.stand.herleitung.tvErwartung, 1)}</b></div>
                  <div data-testid="bg-gehalt-sponsor"><span>Sponsor, sicher eingeplant<small>ohne Sonderziele</small></span><b className="t">{C(v0.stand.herleitung.sponsorErwartung - v0.stand.herleitung.tvErwartung, 1)}</b></div>
                </>
              ) : v0.stand.herleitung.festeEinnahmen == null ? (
                <div data-testid="bg-gehalt-sponsor"><span>Sponsor, sicher eingeplant<small>ohne Sonderziele</small></span><b className="t">{C(v0.stand.herleitung.sponsorErwartung, 1)}</b></div>
              ) : null}
              {wunsch ? (
                <div data-testid="bg-gehalt-feste"><span>= feste Einnahmen<small>TV-Gelder und Sponsor</small></span><b className="t">{C(v0.stand.herleitung.sponsorErwartung, 1)}</b></div>
              ) : null}
              {!wunsch && v0.stand.herleitung.eigeneEinnahmen != null ? (
                <div data-testid="bg-gehalt-eigene"><span>Eigene Einnahmen, erwartet<small>Tickets, Marketing, Partner, Boni, Prämien</small></span><b className="t">{C(v0.stand.herleitung.eigeneEinnahmen, 1)}</b></div>
              ) : null}
              {wunsch ? null : (
                <>
                  {v0.stand.herleitung.festeEinnahmen != null ? (
                    <div><span>{v0.stand.herleitung.eigeneEinnahmen != null ? "= erwartete Einnahmen" : v0.stand.herleitung.tvErwartung != null ? "= feste Einnahmen" : "Feste Einnahmen"}<small>{v0.stand.herleitung.draftGeldFaktor ? `mit Startgeld × ${f1(v0.stand.herleitung.draftGeldFaktor)}` : v0.stand.herleitung.eigeneEinnahmen != null ? "alle Einnahmen der Saison" : "TV-Gelder und Sponsor"}</small></span><b className="t">{C(v0.stand.herleitung.festeEinnahmen, 1)}</b></div>
                  ) : null}
                  <div data-testid="bg-gehalt-aufschlag"><span>+ Aufschlag für den Soll-Kader<small>er kostet {C(v0.stand.herleitung.zielgehalt, 1)}</small></span><b className="t">{C(v0.stand.herleitung.tragbaresGehalt - (v0.stand.herleitung.festeEinnahmen ?? v0.stand.herleitung.sponsorErwartung), 1)}</b></div>
                  <div><span>× Gehaltsquote</span><b className="t">{prozent(v0.stand.gehalt.quote)}</b></div>
                  {v0.stand.kaderpflicht.zuschlagGehalt > 0.004 ? (
                    <div data-testid="bg-gehalt-kaderpflicht"><span>+ Plätze für den Kader<small>zum Marktpreis, schrumpft mit jedem Spieler</small></span><b className="t">{C(v0.stand.kaderpflicht.zuschlagGehalt, 1)}</b></div>
                  ) : null}
                  {v0.stand.gehalt.ausKasse ? <AusKasseZeilen gehalt={v0.stand.gehalt} ak={v0.stand.gehalt.ausKasse} /> : null}
                </>
              )}
              {wunsch ? (
                <div className="summe" data-testid="bg-gehalt-empfohlen"><span>Wunsch des Vorstands je Saison<small>{wunsch.grund}</small></span><b className="t">{C(wunsch.wunsch, 1)}</b></div>
              ) : draftLage ? (
                <div className="summe" data-testid="bg-gehalt-empfohlen"><span>Empfohlen je Saison<small>{draftLage.line1 < draftLage.einnahmen ? "bis zum geschätzten 1st Apron" : "so viel trägt sich ohne Startgeld"}</small></span><b className="t">{C(empfohlen(v0.stand.gehalt.gesamt)!, 1)}<small>höchstens möglich {C(v0.stand.gehalt.gesamt, 1)}</small></b></div>
              ) : (
                <div className="summe"><span>Gehaltstopf je Saison</span><b className="t">{C(v0.stand.gehalt.gesamt, 1)}<small>{C(v0.stand.gehalt.gesamt / SPIELTAGE)} je Spieltag</small></b></div>
              )}
            </div>
            {wunsch ? <div className="kassensatz" data-testid="bg-gehalt-wunsch">{wunschSatz(wunsch, (v) => C(v, 1))}</div> : null}
            {wunsch?.warnung ? <div className="kassensatz bgs-warnung" role="alert" data-testid="bg-gehalt-warnung">{wunsch.warnung}</div> : null}
            {kasseV0 ? <div className="kassensatz" data-testid="bg-draft-kasse" title={draftKasseHover(kasseV0, c1)}>{draftKasseSatz(kasseV0, c1)}</div> : null}
          </div>
          <div className="karte">
            <h3>Saisonziel</h3>
            <div className="unter">Der Vorstand erwartet einen Rang. Erfüllt bringt Vertrauen, verfehlt kostet Vertrauen. Geld nimmt er nie weg.</div>
            <div className="zielzeile">
              <div className="rang t">{v0.zielRang != null ? `${v0.zielRang}.` : "—"}<small> von {ligaGroesse(gameState, teamId)}</small></div>
              <div className="folgen">
                <ZielFolgeZeilen buchung={buchungVorschlag} zielRang={v0.zielRang} zusatz={v0.folge} einheit=" Vertrauen" herkunft={herkunft} />
                <div><span>Folge im nächsten Jahr</span><b>neue Freigabe-Stufe</b></div>
              </div>
            </div>
            <div className="neu">{kasseV0 ? <><b>Startdraft:</b> Die Kasse ist die Grenze, für Mensch und KI gleich. Der Pflichtkader von {pflicht} ist nie gesperrt.</> : <><b>Neu ab Saison 1:</b> beide Töpfe gelten vom ersten Pick an, für Mensch und KI gleich. Der Pflichtkader von {pflicht} ist nie gesperrt.</>}</div>
          </div>
        </div>
      </div>
      <div className="fuss" data-testid="budget-weg">
        <span className="hin">{tischModus ? "Sie können den Vorschlag so annehmen oder am Tisch verhandeln." : "Sie können den Vorschlag so annehmen oder verhandeln. Höchstens drei Schritte."}</span><span className="sp" />
        {ohneKnopf}
        <button type="button" className="btn ja" onClick={() => setSchritt(2)}>Verhandeln<BcIcon name="rechts" /></button>
      </div>
    </>
  );

  const aufteilungKarte = (
          <div className="karte breit">
            <h3>{u.hebel ? "Aufteilung" : "3 · Aufteilung"}<span className="sp" /><span className="gk">{um.verhaeltnis > 1 ? `${um.verhaeltnis} C Transfer = 1 C Jahresgehalt` : "1 C Transfer = 1 C Jahresgehalt"} · Grenze {prozent(grenzeProzent)} des Gehaltstopfs{deckel ? (u.hebel ? " · ins Gehalt gesperrt (Hebel 3)" : " · Gehaltsdeckel zugesagt") : ""}</span></h3>
            {kasse ? <div className="kassensatz">Das Verschieben gilt ab dem Ende des Drafts. Im Startdraft zählt nur die Kasse.</div> : null}
            <div className="schieb">
              <div className="seite"><span className="gk" style={{ color: "var(--heim)" }}>Transfertopf</span><strong className="t">{C(sA.investition.gesamt, 1)}{u.hebel ? <span className={`delta ${dl(sA.investition.gesamt - v0.stand.investition.gesamt)}`}>{dv(sA.investition.gesamt - v0.stand.investition.gesamt)} C</span> : null}</strong><small>davon {C(sA.investition.freiAbloese ?? sA.investition.frei, 1)} für Ablösen</small></div>
              <div className="mitte">
                <div className="wert t">{Math.abs(um.aktuell) < 0.05 ? "Vorschlag des Vorstands, nichts verschoben" : um.aktuell > 0 ? `${f1(um.aktuell * um.verhaeltnis)} C Transfer ins Gehalt (${f1(um.aktuell)} C Gehalt je Saison)` : `${f1(-um.aktuell)} C Gehalt je Saison in den Transfer (${f1(-um.aktuell * um.verhaeltnis)} C Transfer)`}</div>
                <input
                  type="range"
                  aria-label="Aufteilung Transfer und Gehalt"
                  min={schiebMin}
                  max={deckel ? Math.min(0, schiebMax) : schiebMax}
                  step={0.5}
                  value={Math.max(schiebMin, Math.min(schiebMax, wahl.umschichtung))}
                  disabled={schiebMin > -0.5 && schiebMax < 0.5}
                  onChange={(e) => setWahl((w) => ({ ...w, umschichtung: Number(e.target.value) }))}
                />
                <div className="skala t"><span>← bis {f1(-schiebMin)} C mehr Transfer</span><span>bis {f1(schiebMax)} C mehr Gehalt →</span></div>
              </div>
              <div className="seite r"><span className="gk" style={{ color: "var(--gast)" }}>{wunsch ? "Wunsch des Vorstands" : draftLage ? "Empfohlen je Saison" : "Gehaltstopf je Saison"}</span><strong className="t">{u.hebel ? <span className={`delta ${dl(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)}`}>{dv(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)} C</span> : null}{C(empfohlen(sA.gehalt.gesamt) ?? sA.gehalt.gesamt, 1)}</strong><small className="t">{wunsch ? "je Saison, keine harte Grenze" : draftLage ? `höchstens möglich ${C(sA.gehalt.gesamt, 1)}` : `${C(sA.gehalt.gesamt / SPIELTAGE)} je Spieltag`}</small></div>
            </div>
          </div>
  );

  const verhandelnHebel = (
    <>
      <div className="pk"><h2>Verhandeln</h2><span className="sp" /><span className="hin"><span className="pkt g">+</span> Zusage: bringt Gewicht · <span className="pkt p">−</span> Bitte: kostet Preis · heller Strich links = Vorschlag des Vorstands</span></div>
      <div className="kb">
        <BudgetHebelSpalten gameState={gameState} teamId={teamId} wahl={wahl} urteil={u} setWahl={(f) => setWahl(f)} zielRang={v0.zielRang} saisonNr={saisonNr} imDraft={Boolean(kasse)} />
        {aufteilungKarte}
      </div>
      <div className="fuss">
        <button type="button" className="btn" onClick={() => setSchritt(1)}><BcIcon name="zurueck" />Lage</button><span className="sp" />
        <span className="hin">{u.urteil === "zustimmung" ? "Der Vorstand sagt zu. Weiter zur Vereinbarung." : u.urteil === "gegenangebot" ? "Gegenangebot annehmen oder anders balancieren." : "Abgelehnt: so kommt keine Vereinbarung zustande."}</span>
        {ohneKnopf}
        <button type="button" className="btn ja" disabled={u.urteil !== "zustimmung"} onClick={() => setSchritt(3)}>Zur Vereinbarung<BcIcon name="rechts" /></button>
      </div>
    </>
  );

  const verhandeln = (
    <>
      <div className="pk"><h2>Verhandeln</h2><span className="sp" /><span className="hin">Drei Hebel und ein Sonderantrag. Die Antwort links ändert sich sofort.</span></div>
      <div className="kb">
        <div className="raster hebel" data-testid="budget-hebel">
          <div className="karte">
            <h3>1 · Ambition</h3>
            <div className="unter">Höheres Ziel: mehr Freigabe jetzt, mehr Risiko für das Vertrauen.</div>
            <div className="wahl">
              {opt("ambition", "tief", "Bescheiden", zr != null ? `Rang ${zr + 2}, weniger Druck` : "weniger Druck", prozent(qTief), "Freigabe", q <= 0.5 || (saisonNr <= 1 && q <= 0.8))}
              {opt("ambition", "ziel", "Ziel des Vorstands", zr != null ? `Rang ${zr}, sein Vorschlag` : "sein Vorschlag", prozent(q), "Freigabe")}
              {opt("ambition", "hoch", "Ehrgeizig", zr != null ? `Rang ${Math.max(1, zr - 1)}, dazu verfehlt −0,5` : "dazu verfehlt −0,5", prozent(qHoch), q >= 1 ? "schon voll" : "Freigabe")}
            </div>
          </div>
          <div className="karte">
            <h3>2 · Rücklage</h3>
            <div className="unter">{ruecklageFest ? DRAFT_RUECKLAGE_GRUND : "Die Rücklage ist weich: Sie bestimmt, wie viel der Topf zurückhält."}</div>
            <div className="wahl">
              {opt("ruecklage", "vorsichtig", "Vorsichtig", saisonNr <= 2 ? "Volle Rücklage" : "Rücklage halten", C(ruecklageVoll, 1), "+0,2 Vertrauen", ruecklageFest)}
              {opt("ruecklage", "normal", "Normal", saisonNr <= 2 ? "Halbe Rücklage in der ersten Saison" : "Die Regel", C(ruecklageVoll * (saisonNr <= 2 ? 0.5 : 1), 1), "Regel", ruecklageFest)}
              {opt("ruecklage", "mutig", "Mutig", "Die Hälfte davon anzapfen", C(ruecklageVoll * (saisonNr <= 2 ? 0.25 : 0.5), 1), "−0,5 Vertrauen", ruecklageFest)}
            </div>
          </div>
          <div className="karte">
            <h3>Sonderantrag</h3>
            <div className="unter">Einmal je Saison, ersetzt Ambition und Rücklage.</div>
            <div className="sonder">
              <ul>
                <li>Bis auf 5 % Puffer ist alles ausgebbar, beide Töpfe 100 %.</li>
                <li>Dafür ein Ziel zwei Plätze besser{zr != null ? `: Rang ${Math.max(1, zr - 2)}` : ""}.</li>
                <li>Dazu erreicht +0,75 Vertrauen, verfehlt −1,0.</li>
                <li>Antrag erst ab Vertrauen 4.</li>
              </ul>
              <button type="button" className="btn" aria-pressed={wahl.ambition === "alles"} onClick={() => setWahl((w) => ({ ...w, ambition: w.ambition === "alles" ? "ziel" : "alles", ruecklage: "normal", zusagen: [] }))}>
                {wahl.ambition === "alles" ? "Antrag zurückziehen" : "Alles auf eine Karte beantragen"}
              </button>
            </div>
          </div>
          {aufteilungKarte}
        </div>
      </div>
      <div className="fuss">
        <button type="button" className="btn" onClick={() => setSchritt(1)}><BcIcon name="zurueck" />Lage</button><span className="sp" />
        <span className="hin">{u.urteil === "zustimmung" ? "Der Vorstand sagt zu. Weiter zur Vereinbarung." : u.urteil === "gegenangebot" ? "Gegenangebot annehmen oder kleiner bitten." : "Abgelehnt: so kommt keine Vereinbarung zustande."}</span>
        {ohneKnopf}
        <button type="button" className="btn ja" disabled={u.urteil !== "zustimmung"} onClick={() => setSchritt(3)}>Zur Vereinbarung<BcIcon name="rechts" /></button>
      </div>
    </>
  );

  const schrittW = (u.wirksam.ambitionSchritt ?? (u.wirksam.ambition === "hoch" ? 1 : u.wirksam.ambition === "tief" ? -1 : 0)) as -2 | -1 | 0 | 1 | 2;
  const ambTxt = lageTisch && u.zielRang !== lageTisch.zielRang ? `statt Rang ${lageTisch.zielRang}` : alles ? "Alles auf eine Karte" : u.hebel ? AMBITION_NAME[schrittW] : u.wirksam.ambition === "hoch" ? "Ehrgeizig" : u.wirksam.ambition === "tief" ? "Bescheiden" : "Ziel des Vorstands";
  const rlTxt = alles
    ? "entfällt, 5 % Puffer"
    : u.wirksam.ruecklage === "eisern"
      ? "eisern, mehr als die Regel"
      : u.wirksam.ruecklage === "vorsichtig"
        ? "vorsichtig, volle Rücklage"
        : u.wirksam.ruecklage === "locker"
          ? "locker, ein Viertel angezapft"
          : u.wirksam.ruecklage === "mutig"
            ? "mutig, zur Hälfte angezapft"
            : saisonNr <= 2
              ? "normal, halbe Rücklage"
              : "normal";
  const rahmenW = u.wirksam.gehaltsrahmen ?? (u.wirksam.zusagen.includes("deckel") ? "diszipliniert" : "vorschlag");
  const rahmenTxt = { stars: "Stars holen, Gehaltstopf +10 %", grosszuegig: "großzügig, Gehaltstopf +5 %", vorschlag: "wie vorgeschlagen", diszipliniert: "diszipliniert, Topf wächst nicht mit", sparkurs: "Sparkurs, Gehaltstopf −10 %" }[rahmenW];
  const investW = u.wirksam.investition ?? 0;
  const ang = s.ruecklageAnzapfen.bereitsAngezapft;
  const blatt = (
    <>
      <div className="pk"><h2>Vereinbarung für Saison {saisonNr}</h2><span className="sp" /><span className="hin">{unterschrieben ? "So steht es im Spielstand" : u.urteil === "zustimmung" ? "So wird es im Spielstand gestempelt" : "Ohne Zusage gilt der Vorschlag des Vorstands"}</span></div>
      <div className="kb">
        <div className="blatt">
          <div className="spalte">
            <div className="gtopf" style={{ ["--c" as string]: "var(--heim)" }}>
              <h3>Transfertopf</h3><span className="gk">Ablösen und Gebäude · harte Grenze</span>
              {unterschrieben ? <div className="stempel">Vereinbart<small>Saison {saisonNr} · {team?.name}</small></div> : null}
              <div className="rech">
                <div><span>Kasse zum Start</span><b className="t">{C(kassen, 1)}</b></div>
                {kasse ? (
                  <div><span>− Rücklage, bleibt im Startdraft ganz stehen</span><b className="t">−{C(Math.max(0, kassen - s.investition.gesamt), 1)}</b></div>
                ) : alles ? (
                  <div><span>− 5 % Puffer, sonst alles frei</span><b className="t">−{C(kassen * 0.05, 1)}</b></div>
                ) : (
                  <>
                    <div><span>− Rücklage und Gehaltspuffer{ang > 0 ? ` (angezapft: +${f1(ang)} C)` : ""}</span><b className="t">−{C(s.herleitung.ruecklageZiel + s.herleitung.gehaltspuffer - ang, 1)}</b></div>
                    <div><span>× Freigabe</span><b className="t">{prozent(s.wirksamerAnteil)}</b></div>
                  </>
                )}
                {kasse ? null : <div><span>Aufteilung</span><b className="t">{Math.abs(um.aktuell) < 0.05 ? "±0,0" : um.aktuell > 0 ? `−${f1(um.aktuell)}` : `+${f1(-um.aktuell)}`} C</b></div>}
              </div>
              <div className="riesig t">{f1(s.investition.gesamt)} <small>C</small></div>
              <div className="dazu">von <b className="t">{C(kassen, 1)}</b> Kasse · <b className="t">{C(Math.max(0, kassen - s.investition.gesamt), 1)}</b> bleiben auf dem Konto</div>
            </div>
            <div className="gtopf" style={{ ["--c" as string]: "var(--gast)" }}>
              <h3>Gehaltstopf</h3><span className="gk">{kasse ? "Neue Verträge und Erhöhungen" : "Neue Verträge und Erhöhungen · harte Grenze"}</span>
              {wunsch ? (
                <div className="rech">
                  <div><span>Feste Einnahmen (TV-Gelder und Sponsor)</span><b className="t">{C(s.herleitung.sponsorErwartung, 1)}</b></div>
                  <div><span>Wunsch des Vorstands<small> · {wunsch.grund}</small></span><b className="t">{C(wunsch.wunsch, 1)}</b></div>
                </div>
              ) : (
                <div className="rech">
                  <div><span>{s.herleitung.festeEinnahmen != null ? `Tragbar aus ${s.herleitung.eigeneEinnahmen != null ? "erwarteten" : "festen"} Einnahmen ${f1(s.herleitung.festeEinnahmen)} C${s.herleitung.tvErwartung != null ? ` (TV-Gelder ${f1(s.herleitung.tvErwartung)} C, Sponsor ${f1(s.herleitung.sponsorErwartung - s.herleitung.tvErwartung)} C${s.herleitung.eigeneEinnahmen != null ? `, eigene Einnahmen ${f1(s.herleitung.eigeneEinnahmen)} C` : ""})` : ""}${s.herleitung.draftGeldFaktor ? " (mit Startgeld, nur im Draft)" : ""}` : `Tragbar: das Höhere aus ${s.herleitung.tvErwartung != null ? `TV-Geldern ${f1(s.herleitung.tvErwartung)} C plus Sponsor ${f1(s.herleitung.sponsorErwartung - s.herleitung.tvErwartung)} C` : `Sponsor ${f1(s.herleitung.sponsorErwartung)} C`} und Zielgehalt ${f1(s.herleitung.zielgehalt)} C${s.herleitung.ohneEinnahmen ? " (vorläufig, ohne Sponsor)" : ""}`}</span><b className="t">{C(s.herleitung.tragbaresGehalt, 1)}</b></div>
                  <div><span>× Gehaltsquote, nie unter 75 %</span><b className="t">{prozent(s.gehalt.quote)}</b></div>
                  {s.kaderpflicht.zuschlagGehalt > 0.004 ? <div><span>+ Plätze für den Kader zum Marktpreis (schrumpft mit dem Kader)</span><b className="t">{C(s.kaderpflicht.zuschlagGehalt, 1)}</b></div> : null}
                  {s.gehalt.ausKasse ? <AusKasseZeilen gehalt={s.gehalt} ak={s.gehalt.ausKasse} /> : null}
                  <div><span>Aufteilung</span><b className="t">{Math.abs(um.aktuell) < 0.05 ? "±0,0" : um.aktuell > 0 ? `+${f1(um.aktuell)}` : `−${f1(-um.aktuell)}`} C</b></div>
                </div>
              )}
              <div className="riesig t">{f1(empfohlen(s.gehalt.gesamt) ?? s.gehalt.gesamt)} <small>{wunsch ? "C Wunsch" : draftLage ? "C empfohlen" : "C je Saison"}</small></div>
              <div className="dazu"><span className="t">{wunsch ? "In Saison 1 keine harte Grenze" : draftLage ? `höchstens möglich ${C(s.gehalt.gesamt, 1)} je Saison` : `${C(s.gehalt.gesamt / SPIELTAGE)} je Spieltag`}</span>{kasse ? null : <> · reicht für etwa <b className="t">{f1(nG)}</b> Spieler zu {C(platzGeh, 1)}</>}</div>
              {kasse ? <div className="kassensatz" title={draftKasseHover(kasse, c1)}>{draftKasseSatz(kasse, c1)}</div> : null}
            </div>
          </div>
          <div className="spalte">
            <div className="klauseln">
              <h3>Was vereinbart ist</h3>
              <dl>
                <dt>Freigabe</dt><dd className="t">{prozent(s.wirksamerAnteil)} Transfer · {prozent(s.gehalt.quote)} Gehalt<small>Vertrauen {f1(u.vertrauen ?? 5)} aus {saisonNr <= 1 ? "der Team-Identität" : "der Vorsaison"}{s.wirksamerAnteil !== q ? `, im Gespräch ${s.wirksamerAnteil > q ? "angehoben" : "gesenkt"}` : ""}</small></dd>
                <dt>Saisonziel</dt><dd className="t">{u.zielRang != null ? `Rang ${u.zielRang} von ${ligaGroesse(gameState, teamId)} · ` : ""}{ambTxt}<small>{zielBuchungSatz(buchung, u.zielRang, u.folge, herkunft)}</small></dd>
                <dt>Rücklage</dt><dd className="t">{kasse ? <>{C(Math.max(0, kassen - s.investition.gesamt), 1)} im Draft, danach </> : null}{C(Math.max(0, s.herleitung.ruecklageZiel - ang), 1)} · {rlTxt}<small>weich: Unterschreiten kostet Vertrauen, sperrt aber nichts</small></dd>
                {u.hebel ? <><dt>Gehaltsrahmen</dt><dd className="t">{rahmenTxt}<small>freiwillige Zusage für diese Saison, kein Deckel; kein Geldabzug</small></dd></> : null}
                {u.hebel ? <><dt>Investitionen</dt><dd className="t">{investW > 0 ? `${INVESTITION_NAME[investW]}: ${C(s.hebel?.gebunden ?? 0, 1)} (${Math.round((s.hebel?.anteil ?? investW) * 100)} %) fest für Arena und Gebäude` : "alles in den Kader"}<small>{investW > 0 && u.investFolge ? `investiert ${vz(u.investFolge.ok, 2)} · nicht ${vz(u.investFolge.nein, 2)} Vertrauen am Saisonende; das Geld bleibt sonst in der Kasse` : "keine Zweckbindung"}</small></dd></> : null}
                <dt>Aufteilung</dt><dd className="t">{Math.abs(um.aktuell) < 0.05 ? "wie vorgeschlagen" : um.aktuell > 0 ? `${f1(um.aktuell)} C ins Gehalt verschoben` : `${f1(-um.aktuell)} C in den Transfer verschoben`}</dd>
                {lageTisch ? (
                  <>
                    <dt>Du gibst</dt><dd>{tischZeilen(lageTisch.angebot.gib, gezeigtePunkte)}</dd>
                    <dt>Du bekommst</dt><dd>{tischZeilen(lageTisch.angebot.nimm, gezeigtePunkte)}</dd>
                  </>
                ) : (
                  <>
                  <dt>Zusagen</dt><dd>{u.urteil === "zustimmung" && u.wirksam.zusagen.filter((a) => !(u.hebel && a === "deckel")).length ? u.wirksam.zusagen.filter((a) => !(u.hebel && a === "deckel")).map((a) => BUDGET_ZUSAGE_TEXT[a]).join(" · ") : "keine weiteren"}{u.folge.sofort ? <small>Vertrauen bei der nächsten Festlegung: {vz(u.folge.sofort, 2)}</small> : null}</dd>
                  </>
                )}
                <dt>Geführt von</dt><dd>{stempel ? (stempel.gefuehrtVon === "mensch" ? "dir (Mensch)" : stempel.gefuehrtVon === "ki" ? "der KI" : "dem Vorschlag des Vorstands") : "dir (Mensch)"}<small>delegiert führt die KI dasselbe Gespräch nach derselben Regel</small></dd>
              </dl>
              <div className="gilt">{kasse ? <><b className="plus">Im Startdraft zählt die Kasse.</b> Ablösen und hohe Gehälter zusammen höchstens <span className="t">{C(kasse.frei, 1)}</span>.</> : <><b className="plus">Gezeigt = gebucht.</b> Planer, Draft und Kaufsperre lesen genau diese Zahlen (<span className="t">kaufRahmen</span>).</>} Der Pflichtkader von {pflicht} ist nie gesperrt. Nachverhandeln: zwei Gespräche in der Saison.</div>
            </div>
          </div>
        </div>
      </div>
      <div className="fuss">
        <button type="button" className="btn" onClick={() => setSchritt(2)} disabled={gekauft}><BcIcon name="zurueck" />Nachverhandeln</button><span className="sp" />
        <span className="hin">{meldung ?? (gekauft ? "Es wurde schon gekauft: die Vereinbarung steht." : unterschrieben ? "Gestempelt. Die Töpfe gelten ab dem ersten Pick." : "Mit der Unterschrift gelten die Töpfe für die ganze Saison.")}</span>
        {unterschrieben ? null : ohneKnopf}
        {unterschrieben && onFertig ? (
          <button type="button" className="btn ja" onClick={onFertig} disabled={wartetAuf.length > 0} title={wartetAuf.length > 0 ? `Der Draft wartet auf ${wartetAuf.join(", ")}.` : undefined}>{fertigLabel}<BcIcon name="rechts" /></button>
        ) : (
          <button type="button" className="btn ja" data-testid="budget-unterschreiben" disabled={!darf} onClick={() => void unterschreibe(u.wirksam, u.urteil === "zustimmung" ? punkte : {})} title={kannSchreiben ? undefined : "Nur der Manager dieses Teams kann unterschreiben."}>
            <BcIcon name="liste" />{unterschrieben ? "Neu unterschreiben" : u.urteil === "zustimmung" ? "Unterschreiben" : "Vorschlag unterschreiben"}
          </button>
        )}
      </div>
    </>
  );

  /* ---------------------------------------------------------------- rechts: Entwurf */
  const pr = (x: number) => (kassen > 0 ? (Math.max(0, x) / kassen) * 100 : 0);
  const rechts = (
    <section className="pan" aria-label="Vereinbarung, Entwurf">
      <div className="pk"><h2>{unterschrieben ? "Vereinbarung" : "Entwurf"}</h2><span className="sp" /><span className={`marke ${unterschrieben ? "gut" : u.urteil === "zustimmung" ? "gold" : antragOffen ? "acht" : "leer"}`}>{unterschrieben ? "gestempelt" : u.urteil === "zustimmung" ? "zugesagt" : antragOffen ? "Antrag · noch nicht zugesagt" : "Vorschlag gilt"}</span></div>
      <div className="kb">
        <div className="topf">
          <span className="gk" style={{ color: "var(--heim)" }}>Transfertopf</span>
          <div className="zeile"><div className={`gross t${antragOffen ? " antrag" : ""}`}>{f1(sA.investition.gesamt)} <small>C</small>{u.hebel ? <span className={`delta ${dl(sA.investition.gesamt - v0.stand.investition.gesamt)}`}>{dv(sA.investition.gesamt - v0.stand.investition.gesamt)} C</span> : null}</div><div className="klein">Kasse <b className="t">{C(kassen, 1)}</b><br />gesperrt <b className="t">{C(Math.max(0, kassen - sA.investition.gesamt), 1)}</b></div></div>
          <div className="balken"><i className="frei" style={{ width: `${pr(sA.investition.gesamt)}%` }} /><i className="rl" style={{ width: `${pr(kasse ? kassen - sA.investition.gesamt : sA.herleitung.ruecklageZiel - ang + sA.herleitung.gehaltspuffer + Math.max(0, um.aktuell))}%` }} /><i className="vb" style={{ flex: 1 }} /></div>
          <div className="leg"><span style={{ ["--c" as string]: "var(--heim)" }}>frei</span><span style={{ ["--c" as string]: "#5b6578" }}>Rücklage, Puffer{um.aktuell > 0 ? ", ins Gehalt" : ""}</span><span style={{ ["--c" as string]: "#3a4254" }}>Vorbehalt des Vorstands</span></div>
          {sA.hebel && sA.hebel.vorgriff > 0.04 ? <div className="vorgriff">Vorgriff aus der Rücklage <b className="t">{C(sA.hebel.vorgriff, 1)}</b>{sA.hebel.vorgriffGedeckelt ? " · gedeckelt: 5 % der Kasse bleiben stehen" : ""}</div> : null}
          {sA.hebel && sA.hebel.gebunden > 0.04 ? <div className="vorgriff">Fest für Arena und Gebäude <b className="t">{C(sA.hebel.gebunden, 1)}</b> · für Ablösen frei <b className="t">{C(sA.investition.freiAbloese ?? sA.investition.frei, 1)}</b></div> : null}
        </div>
        <div className="topf">
          <span className="gk" style={{ color: "var(--gast)" }}>Gehaltstopf</span>
          <div className="zeile"><div className={`gross t${antragOffen ? " antrag" : ""}`}>{f1(empfohlen(sA.gehalt.gesamt) ?? sA.gehalt.gesamt)} <small>{wunsch ? "C Wunsch" : draftLage ? "C empfohlen" : "C je Saison"}</small>{u.hebel ? <span className={`delta ${dl(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)}`}>{dv(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)} C</span> : null}</div><div className="klein">{wunsch ? <>je Saison<br />keine harte Grenze</> : draftLage ? <>höchstens möglich<br /><span className="t">{C(sA.gehalt.gesamt, 1)}</span></> : <><span className="t">{C(sA.gehalt.gesamt / SPIELTAGE)}</span><br />je Spieltag</>}</div></div>
          {wunsch ? (
            // Der Balken gehört zur gezeigten Zahl: belegt (Gehälter der Picks) und frei bis zum Wunsch; darüber ganz rot.
            <div className="balken" title={`Gehälter ${C(wunsch.gehalt, 1)} von ${C(wunsch.wunsch, 1)}`}>
              {wunsch.ueber > 0 ? <i className="ueber" style={{ width: "100%" }} /> : <><i className="rl" style={{ width: `${Math.min(100, (wunsch.gehalt / Math.max(0.1, wunsch.wunsch)) * 100)}%` }} /><i className="frei g" style={{ flex: 1 }} /></>}
            </div>
          ) : (
            <div className="balken"><i className="frei g" style={{ width: `${Math.min(100, (sA.gehalt.gesamt / Math.max(0.1, sA.herleitung.tragbaresGehalt)) * 100)}%` }} /><i className="vb" style={{ flex: 1 }} /></div>
          )}
          {wunsch?.warnung ? <div className="kassensatz bgs-warnung" data-testid="bg-gehalt-warnung-entwurf">{wunsch.warnung}</div> : null}
          {kasse ? (
            <div className="kassensatz" data-testid="bg-draft-kasse-entwurf" title={draftKasseHover(kasse, c1)}>{draftKasseSatz(kasse, c1)}</div>
          ) : (
            <div className="leg"><span style={{ ["--c" as string]: "var(--gast)" }}>frei für Verträge</span><span style={{ ["--c" as string]: "#3a4254" }}>tragbar wären {C(sA.herleitung.tragbaresGehalt, 1)}</span></div>
          )}
        </div>
        <div className="eck">
          <div><span className="gk">Freigabe</span><strong className="t">{prozent(sA.wirksamerAnteil)}</strong></div>
          <div><span className="gk">Zielrang</span><strong className="t">{u.zielRang != null ? `${u.zielRang}.` : "—"}</strong></div>
          <div><span className="gk">Rücklage</span><strong className="t">{C(kasse ? Math.max(0, kassen - sA.investition.gesamt) : Math.max(0, sA.herleitung.ruecklageZiel - ang), 1)}</strong>{kasse ? <small className="t" data-testid="bg-draft-ruecklage-danach">im Draft, danach {C(Math.max(0, sA.herleitung.ruecklageZiel - ang), 1)}</small> : null}</div>
        </div>
        <div className="kader">
          <span className="gk">Kader-Ausblick · Marktpreise ({C(platzFee, 1)} Ablöse, {C(platzGeh, 1)} Gehalt)</span>
          <div className="plaetze" style={{ gridTemplateColumns: `repeat(${maxKader},1fr)${jungPlaetze ? ` .5fr repeat(${jungPlaetze},1fr)` : ""}` }}>
            {Array.from({ length: maxKader }, (_, i) => <i key={i} className={`${i < kader ? "voll" : ""}${i < pflicht ? " pflicht" : ""}${i === kaderZiel - 1 ? " ziel" : ""}`} />)}
            {jungPlaetze ? <span /> : null}
            {Array.from({ length: jungPlaetze }, (_, i) => <i key={`jung-${i}`} data-testid="bg-jungplatz" className={`jung${maxKader + i < kader ? " voll" : ""}`} title="Entwicklungsplatz: nur für Spieler bis 23" />)}
          </div>
          {jungPlaetze ? <small className="jungsatz">{maxKader} Plätze + {jungPlaetze} Entwicklungsplätze (gestrichelt, nur Spieler bis {ENTWICKLUNGS_ALTER_MAX})</small> : null}
          <p>
            Zu diesen Preisen reicht es für etwa <b className="t" style={{ color: "var(--tinte)" }}>{kader} Spieler</b> (Pflicht {pflicht}, Ziel {kaderZiel}), mit günstigeren für mehr. {kasse ? "Ablösen und hohe Gehälter kommen aus derselben Kasse." : <>Es bindet der <b style={{ color: nT < nG ? "var(--heim)" : "var(--gast)" }}>{nT < nG ? "Transfertopf" : "Gehaltstopf"}</b>: Ablösen für {f1(nT)}, Gehälter für {f1(nG)} Spieler.</>}
            {kader < pflicht ? <b style={{ color: "var(--gut)" }}> Der Pflichtkader von {pflicht} ist trotzdem frei.</b> : null}
          </p>
        </div>
        <div className="gegen-v">
          <span className="gk">Gegenüber dem Vorschlag des Vorstands</span>
          <div><span>Transfertopf</span><b className={`t ${dl(sA.investition.gesamt - v0.stand.investition.gesamt)}`}>{dv(sA.investition.gesamt - v0.stand.investition.gesamt)} C</b></div>
          {u.hebel ? <div><span>davon für Ablösen</span><b className={`t ${dl((sA.investition.freiAbloese ?? sA.investition.gesamt) - (v0.stand.investition.freiAbloese ?? v0.stand.investition.gesamt))}`}>{dv((sA.investition.freiAbloese ?? sA.investition.gesamt) - (v0.stand.investition.freiAbloese ?? v0.stand.investition.gesamt))} C</b></div> : null}
          <div><span>{wunsch ? "Gehalt, Wunsch des Vorstands" : draftLage ? "Gehalt höchstens möglich" : "Gehaltstopf je Saison"}</span><b className={`t ${dl(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)}`}>{dv(wunsch ? wunschAbweichung(sA.gehalt.gesamt) : sA.gehalt.gesamt - v0.stand.gehalt.gesamt)} C</b></div>
          <div><span>Kader-Ausblick</span><b className={`t ${dl(kader - kaderV0)}`}>{kader === kaderV0 ? "gleich" : `${kader > kaderV0 ? "+" : "−"}${Math.abs(kader - kaderV0)} Spieler`}</b></div>
          <div><span>{lageTisch ? "Wenn Zusagen scheitern" : "Zusätzlich bei verfehltem Ziel"}</span><b className={`t ${dl(u.folge.nein - v0.folge.nein)}`}>{u.folge.nein ? `${vz(u.folge.nein, 2)} Vertrauen` : "nichts"}</b></div>
        </div>
        <div className={tisch.length > 2 ? "tisch eng" : "tisch"}>
          <span className="gk">Am Tisch · jeder Manager verhandelt für sich</span>
          {tisch.map((z) => (
            <div key={z.teamId} title={z.fuehrung === "ki" ? "Halbautomatik: KI führt das Gespräch" : "selbst"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <TeamBildLink id={z.teamId}>
                <img src={getStaticTeamLogoUrl(z.teamId) ?? ""} alt="" />
              </TeamBildLink>
              <span><b>{z.ownerLabel} · <TeamLink id={z.teamId}>{z.teamName}</TeamLink></b><small>{z.fuehrung === "ki" ? "Halbautomatik: KI führt das Gespräch" : "selbst"}</small></span>
              <span className={`marke ${z.status === "unterschrieben" ? "gut" : "gold"}`}>{z.teamId === teamId && !unterschrieben ? `Schritt ${schritt}` : z.status === "unterschrieben" ? "unterschrieben" : "verhandelt"}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );

  /* ---------------------------------------------------------------- Verhandlungstisch (Schritt 2, neue Spiele) */
  const tischAnsicht = (() => {
    if (!lageTisch || schritt !== 2) return null;
    // Die Kacheln zeigen, was der Tisch bewirkt, auch solange die Waage noch nicht aufgeht.
    const sT = u.standAntrag ?? u.stand;
    const v = v0.stand;
    const kT = draftKasseAus(gameState, sT);
    const spielerFuer = (st: typeof sT, k: ReturnType<typeof draftKasseAus>) =>
      Math.min(maxKader + jungPlaetze, Math.floor((k ? draftKassenPlaetze(k, platzFee, platzGeh) : Math.min(st.investition.gesamt / platzFee, st.gehalt.gesamt / platzGeh)) + 1e-9));
    const art = (x: number) => (x > 0.05 ? "plus" : x < -0.05 ? "minus" : "") as TischKachel["art"];
    const unter = (x: number) => (Math.abs(x) < 0.05 ? "unverändert" : `${x > 0 ? "+" : "−"}${f1(Math.abs(x))} C`);
    const betrag = (name: string, jetzt: number, vorher: number): TischKachel => ({ name, wert: C(jetzt, 1), klein: unter(jetzt - vorher), art: art(jetzt - vorher) });
    const tief = punkte.tief == null ? null : lageTisch.angebot.nimm.find((p) => p.id === "tief")?.stufen[punkte.tief] ?? null;
    const rang: TischKachel = { name: "Saisonziel", wert: u.zielRang != null ? `Rang ${u.zielRang}` : "—", klein: tief ? (u.zielRang !== lageTisch!.zielRang ? `statt Rang ${lageTisch!.zielRang}` : `dazu ${tief.text}`) : "sein Vorschlag" };
    const ruecklage = (st: typeof sT, k: ReturnType<typeof draftKasseAus>) => (k ? Math.max(0, st.herleitung.anfangskasse - st.investition.gesamt) : Math.max(0, st.herleitung.ruecklageZiel - st.ruecklageAnzapfen.bereitsAngezapft));
    const rl = betrag("Rücklage", ruecklage(sT, kT), ruecklage(v, kasseV0));
    let kacheln: TischKachel[];
    if (kasseV0) {
      const n = spielerFuer(sT, kT);
      const n0 = spielerFuer(v, kasseV0);
      const start = startZielFuer(gameState, teamId);
      const tausch = punkte.tausch == null ? null : lageTisch.angebot.nimm.find((p) => p.id === "tausch")?.stufen[punkte.tausch] ?? null;
      const bereich = start ? (tausch?.id === "stimmung" ? "Moral ab 60" : `${BEREICH_WORT[start.bereich]} Top ${tausch?.wert ?? start.bereichRang}`) : "—";
      kacheln = [
        betrag("Draft-Kasse", sT.investition.freiAbloese ?? sT.investition.gesamt, v.investition.freiAbloese ?? v.investition.gesamt),
        { name: "Reicht für etwa", wert: `${n} Spieler`, klein: n === n0 ? `Ziel ${kaderZiel}, Pflicht ${pflicht}` : `${n > n0 ? "+" : "−"}${Math.abs(n - n0)} Spieler`, art: art(n - n0) },
        rang,
        { name: "Bereichsziel", wert: bereich, klein: tausch ? `statt ${start ? `${BEREICH_WORT[start.bereich]} Top ${start.bereichRang}` : "—"}` : "sein Vorschlag" },
        rl,
      ];
    } else {
      kacheln = [
        betrag("Für Ablösen", sT.investition.freiAbloese ?? sT.investition.frei, v.investition.freiAbloese ?? v.investition.frei),
        betrag("Für Gebäude", sT.hebel?.gebunden ?? 0, v.hebel?.gebunden ?? 0),
        betrag("Gehaltstopf", sT.gehalt.gesamt, v.gehalt.gesamt),
        rang,
        rl,
      ];
    }
    const eroeffnung = (() => {
      const start = startZielFuer(gameState, teamId);
      const q = prozent(lageTisch.q0).replace(" %", " Prozent");
      if (lageTisch.angebot.charakter === "antreiber") return `„${v0.zielRang != null ? `Rang ${v0.zielRang}` : "Gute Ergebnisse"}${start ? ` und unter die besten ${start.bereichRang} in ${BEREICH_WORT[start.bereich]}` : ""}. Was haben Sie anzubieten?“`;
      if (lageTisch.angebot.charakter === "kaufmann") return `„${q} Freigabe liegen bereit. Was legen Sie auf den Tisch?“`;
      return `„${q}, wie besprochen. Was wollen Sie?“`;
    })();
    return (
      <Verhandlungstisch
        werk={tischWerk(lageTisch)}
        wahl={punkte}
        onWahl={(w) => setPunkte(w as TischWahl)}
        wappen={wappen}
        teamId={teamId}
        teamName={team?.name ?? teamId}
        manager={tisch.find((z) => z.teamId === teamId)?.ownerLabel ?? "Manager"}
        portraet={`/portraits/vorstand/${p.datei}.png`}
        typName={CHARAKTER_TEXT[ch.charakter].name}
        typSatz={TISCH_SATZ[ch.charakter]}
        eroeffnung={eroeffnung}
        kacheln={kacheln}
        vertrauenKachel={{ gut: u.folge.ok, schlecht: u.folge.nein }}
        onLage={() => setSchritt(1)}
        onOhneAenderung={() => void ohneAenderung()}
        onAbschliessen={(w) => void unterschreibe(u.wirksam, w as TischWahl)}
        darf={darf}
        meldung={meldung ?? (gekauft ? "Es wurde schon gekauft: die Vereinbarung steht." : null)}
      />
    );
  })();

  return (
    <div className="bgs" data-testid="budget-gespraech">
      {vorstandTeam}
      {tischAnsicht ? (
        <div className="work vt" data-testid="budget-hebel">{tischAnsicht}</div>
      ) : (
        <div className="work">
          {links}
          <section className="pan" aria-label="Schritt">{schritt === 1 ? lage : schritt === 2 ? (u.hebel ? verhandelnHebel : verhandeln) : blatt}</section>
          {rechts}
        </div>
      )}
    </div>
  );
}

/** Der Tisch vor dem Draft für die Seite: die Punkte und die Rechnung aus `lib/finance/verhandlungstisch.ts`. */
function tischWerk(lage: TischLage): TischWerk {
  return {
    charakter: lage.angebot.charakter,
    gib: lage.angebot.gib,
    nimm: lage.angebot.nimm,
    vertrauen: lage.vertrauen,
    sperre: lage.sperre,
    bereinige: (w) => bereinigeTischWahl(lage.angebot, w as TischWahl),
    gesperrt: (w) => tischGesperrt(lage.angebot, w as TischWahl),
    rechne: (w) => rechneTisch(lage, w as TischWahl),
    brauche: (w) => wasBrauchstDu(lage, w as TischWahl),
    gibst: (w) => wasGibstDu(lage, w as TischWahl),
  };
}

/** Eine Seite des Tisches für die Vereinbarung: eine Zeile in Worten, die Einzelheiten im Hover. */
function tischZeilen(punkte: Array<{ id: string; titel: string; stufen: Array<{ kurz: string; folge: string }> }>, wahl: TischWahl) {
  const drin = punkte.flatMap((p) => {
    const stufe = wahl[p.id as keyof TischWahl];
    const s = stufe == null ? undefined : p.stufen[stufe];
    return s ? [{ titel: p.titel, ...s }] : [];
  });
  if (!drin.length) return "nichts";
  return <span title={drin.map((s) => `${s.titel}: ${s.folge}`).join("\n")}>{drin.map((s) => s.kurz).join(" · ")}</span>;
}

/** Die Posten einer Seite als eine Summenzeile (Verhandlungstisch). */
function postenSumme(posten: Array<{ text: string; punkte: number }>, name: string) {
  if (!posten.length) return [];
  return [{ name: `${name} am Tisch (${posten.length})`, punkte: posten.reduce((x, p) => x + p.punkte, 0), hover: posten.map((p) => `${p.text}: ${f1(p.punkte)}`).join("\n") }];
}

/** Was das Saisonziel wirklich bucht: nach Endplatz, dazu der Zusatz aus dem gewählten Ehrgeiz. */
function ZielFolgeZeilen({ buchung, zielRang, zusatz, einheit = "", herkunft }: { buchung: BudgetZielBuchung; zielRang: number | null; zusatz: { ok: number; nein: number }; einheit?: string; herkunft: string }) {
  const amZiel = zielRang != null ? buchung.fuerPlatz(zielRang) : null;
  return (
    <>
      {amZiel != null ? <div><span>Platz {zielRang}, das Ziel</span><b className={`t ${amZiel >= 0 ? "plus" : "minus"}`}>{vz(amZiel, 2)}{einheit}</b></div> : null}
      <div><span>{buchung.erwartung != null ? `Platz ${buchung.erwartung}, die Erwartung` : "Erwartung treffen"}</span><b className="t plus">+0,10{einheit}</b></div>
      <div><span>Jeder Platz besser oder schlechter</span><b className="t">±0,12{einheit}</b></div>
      {zusatz.ok || zusatz.nein ? (
        <div><span>Dazu aus {herkunft}: erreicht / verfehlt</span><b className="t"><span className="plus">{vz(zusatz.ok, 2)}</span> / <span className="minus">{vz(zusatz.nein, 2)}</span></b></div>
      ) : null}
    </>
  );
}

/** GEHALT_AUS_KASSE: was schon gebunden ist und was noch frei dazukommt, getrennt. */
function AusKasseZeilen({ gehalt, ak }: { gehalt: { ausgegeben: number }; ak: { zuschlag: number; zuschlagBasis: number; regelBudget: number } }) {
  const teile = gehaltAusKasseTeile(ak.zuschlag, gehalt.ausgegeben, ak.regelBudget);
  return (
    <>
      {teile.gebunden > 0.004 ? <div data-testid="bg-gehalt-schon-gebunden"><span>+ Über dem Budget, schon gebunden<small>die Kasse trägt die laufenden Gehälter</small></span><b className="t">{C(teile.gebunden, 1)}</b></div> : null}
      {teile.frei > 0.004 ? <div data-testid="bg-gehalt-aus-kasse"><span>+ Frei aus der Kasse<small>bis zur Hälfte von {C(ak.zuschlagBasis, 1)} übriger Kasse, nur diese Saison</small></span><b className="t">{C(teile.frei, 1)}</b></div> : null}
    </>
  );
}

function normiere(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 5;
  return v > 10 ? v / 10 : v;
}

function wahlAlles(u: { wirksam: BudgetWahl; stand: { alleAufEineKarte: { aktiv: boolean } } }): boolean {
  return u.wirksam.ambition === "alles" && u.stand.alleAufEineKarte.aktiv;
}

function ligaGroesse(gameState: GameState, teamId: string): number {
  if (!isLeagueSplitActive(gameState)) return gameState.teams.length;
  const liga = getLeagueOf(gameState, teamId);
  return gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).length || gameState.teams.length;
}
