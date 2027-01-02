"use client";

/**
 * Office, Ansicht „Budget“ (Mockup public/mockups/office-neu-22-12/office.html?kachel=budget). Solange es eine Vereinbarung gibt, zeigt
 * die Ansicht sie mit den gebuchten Töpfen; ohne Vereinbarung (oder beim Neuverhandeln) läuft das Budget-Gespräch wie bisher.
 * Die Rechnung ist unverändert: alles kommt aus `vorstand-budget-gespraech.ts` und `vorstand-budgetfreigabe.ts`.
 */
import { gehaltAusKasseGrund, gehaltAusKasseTeile } from "@/lib/finance/gehalt-aus-kasse";
import { useMemo, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GameState, BudgetVereinbarungStempel } from "@/lib/data/olyDataTypes";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { erwartungsVertrauen } from "@/lib/board/ziel-vertrauen";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import {
  AMBITION_FOLGE,
  AMBITION_PLAETZE,
  GEHALTSRAHMEN_FOLGE_VERFEHLT,
  INVESTITION_NAME,
  RUECKLAGE_STUFEN,
  type AmbitionSchritt,
  type GehaltsrahmenStufe,
} from "@/lib/finance/budget-hebel-tabellen";
import { baueHebelSpalten } from "@/lib/finance/budget-hebel-zeilen";
import { budgetZielBuchung } from "@/lib/finance/budget-ziel-buchung";
import { vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import {
  BUDGET_ZUSAGE_TEXT,
  beurteileBudgetWahl,
  budgetGespraechSperre,
  budgetTisch,
  kaeufeDieserSaison,
  lesBudgetVereinbarung,
  standFuerWahl,
  vorstandZielRang,
  type BudgetWahl,
  type BudgetZusage,
} from "@/lib/finance/vorstand-budget-gespraech";
import { berechneVorstandBudgetStand, investitionAnteilWirksam, pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  CHARAKTER_TEXT,
  CHARAKTER_TEXT_VERHANDLUNG,
  VERHANDLUNG_VERTRAUEN_FAKTOR,
  gespraechCharakter,
  verhandlungNeuFuer,
} from "@/lib/finance/vorstand-gespraech";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { TeamLink } from "@/components/foundation/broadcast";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";

import BudgetGespraech from "./BudgetGespraech";
import { C, prozent, zahl } from "./office-format";

import "./office-vorstand.css";
import "./office-budget.css";

const SPIELTAGE = 20;
const f1 = (v: number) => zahl(v, 1);
/** Vorzeichen mit echtem Minus; „±0,0“ für null. */
const vzf = (v: number, stellen = 1) => `${v > 0.004 ? "+" : v < -0.004 ? "−" : "±"}${zahl(Math.abs(v), stellen)}`;

export type OfficeBudgetTabProps = {
  saveId?: string | null;
  gameState: GameState;
  teamId: string;
  spieltag: number;
  spieltageGesamt: number;
  onAktion?: VorstandAktionFn;
  kannSchreiben: boolean;
  onZurueck: () => void;
  onGespraech: () => void;
};

export default function OfficeBudgetTab(props: OfficeBudgetTabProps) {
  const [neu, setNeu] = useState(false);
  const stempel = lesBudgetVereinbarung(props.gameState, props.teamId);
  if (!stempel || neu) {
    return (
      <div className="obu-gespraech">
        <BudgetGespraech
          saveId={props.saveId}
          gameState={props.gameState}
          teamId={props.teamId}
          onAktion={props.onAktion}
          kannSchreiben={props.kannSchreiben}
          onZurueck={neu ? () => setNeu(false) : props.onZurueck}
        />
      </div>
    );
  }
  return <Vereinbarung {...props} stempel={stempel} onNeu={() => setNeu(true)} />;
}

/** Aus dem Stempel wieder die Wahl, die unterschrieben wurde. */
function wahlAusStempel(s: BudgetVereinbarungStempel): BudgetWahl {
  return {
    ambition: s.ambition,
    ruecklage: s.ruecklageStufe,
    umschichtung: s.umschichtung,
    zusagen: s.zusagen as BudgetZusage[],
    ...(s.ambitionSchritt != null ? { ambitionSchritt: s.ambitionSchritt as AmbitionSchritt } : {}),
    ...(s.gehaltsrahmen ? { gehaltsrahmen: s.gehaltsrahmen } : {}),
    ...(s.investition != null ? { investition: s.investition as BudgetWahl["investition"] } : {}),
  };
}

function Zeilen({ zeilen }: { zeilen: Array<{ l: ReactNode; w: ReactNode; farbe?: "gut" | "schlecht"; tip?: string; key: string }> }) {
  return (
    <ul className="obu-zeilen">
      {zeilen.map((z) => (
        <li key={z.key} data-bc-tip={z.tip} tabIndex={z.tip ? 0 : undefined}>
          <span>{z.l}</span>
          <b className={z.farbe ? `is-${z.farbe}` : ""}>{z.w}</b>
        </li>
      ))}
    </ul>
  );
}

/** Ein Balken, der zeigt, woraus ein Betrag besteht. */
function Anteile({ titel, teile }: { titel: string; teile: Array<{ name: string; wert: number; farbe: string }> }) {
  const summe = teile.reduce((n, t) => n + t.wert, 0);
  if (summe <= 0) return null;
  return (
    <div className="obu-anteile">
      <span className="obu-ul">{titel}</span>
      <div className="obu-anteile__balken">
        {teile.map((t) => (
          <i key={t.name} style={{ width: `${(t.wert / summe) * 100}%`, background: t.farbe }} data-bc-tip={`${t.name}: ${C(t.wert, 1)}`} />
        ))}
      </div>
      <div className="obu-anteile__leg">
        {teile.map((t) => (
          <span key={t.name}>
            <i style={{ background: t.farbe }} />
            {t.name} <b>{C(t.wert, 1)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function Vereinbarung({
  gameState,
  teamId,
  spieltag,
  spieltageGesamt,
  kannSchreiben,
  onGespraech,
  stempel,
  onNeu,
}: OfficeBudgetTabProps & { stempel: BudgetVereinbarungStempel; onNeu: () => void }) {
  const wahl = useMemo(() => wahlAusStempel(stempel), [stempel]);
  const stand = useMemo(() => berechneVorstandBudgetStand(gameState, teamId), [gameState, teamId]);
  const u = useMemo(() => beurteileBudgetWahl(gameState, teamId, wahl), [gameState, teamId, wahl]);
  const buchung = useMemo(() => budgetZielBuchung(gameState, teamId), [gameState, teamId]);
  const tisch = useMemo(() => budgetTisch(gameState), [gameState]);
  const kader = useMemo(() => entwicklungsKaderVon(gameState, teamId), [gameState, teamId]);

  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const ch = gespraechCharakter(gameState, teamId).charakter;
  const chText = (verhandlungNeuFuer(gameState) ? CHARAKTER_TEXT_VERHANDLUNG : CHARAKTER_TEXT)[ch];
  const faktor = verhandlungNeuFuer(gameState) ? VERHANDLUNG_VERTRAUEN_FAKTOR : 2;
  const saisonNr = Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1);
  const halbzeit = Math.round(spieltageGesamt / 2);

  const h = stand.herleitung;
  const um = stand.umschichten;
  const vertrauen = stand.vertrauen;
  const vertrauenStart = stempel.vertrauenStart ?? vertrauen ?? 5;
  const gewichtZusagen = u.zusagen.reduce((x, z) => x + z.punkte, 0);
  const gewicht = vertrauenStart * faktor + gewichtZusagen;
  const luft = gewicht - u.preis;

  // Saisonziel und was daran gebucht wird.
  const alles = stempel.ambition === "alles";
  const schritt = (stempel.ambitionSchritt ?? (stempel.ambition === "hoch" ? 1 : stempel.ambition === "tief" ? -1 : 0)) as AmbitionSchritt;
  const vorstandsZiel = vorstandZielRang(gameState, teamId);
  // EIN ZIEL: hat die Vereinbarung das Ziel ersetzt, steht nur das neue da, ohne Zusatzwette.
  const verschiebung = vereinbarteZielVerschiebung(gameState, teamId);
  const zielRang = alles ? stempel.zielRang : vorstandsZiel != null ? Math.max(1, vorstandsZiel + (verschiebung || -AMBITION_PLAETZE[schritt])) : stempel.zielRang;
  const teams = buchung.teams ?? gameState.teams.length;
  const rahmen: GehaltsrahmenStufe = stempel.gehaltsrahmen ?? (stempel.zusagen.includes("deckel") ? "diszipliniert" : "vorschlag");
  const rahmenExtra = rahmen === "stars" || rahmen === "grosszuegig" ? GEHALTSRAHMEN_FOLGE_VERFEHLT[rahmen] : 0;
  const folge = alles ? { ok: 0.75, nein: -1 } : verschiebung ? { ok: 0, nein: 0 } : AMBITION_FOLGE[schritt];
  const zusatz = { ok: folge.ok, nein: folge.nein + rahmenExtra };
  const nachPlatz = (p: number) => (buchung.erwartung != null ? erwartungsVertrauen(buchung.erwartung, p) : null);
  const zielZeilen = [
    zielRang != null && nachPlatz(zielRang) != null
      ? { key: "ziel", l: `Platz ${zielRang}, das Ziel`, w: vzf(nachPlatz(zielRang)!, 2), farbe: nachPlatz(zielRang)! >= 0 ? ("gut" as const) : ("schlecht" as const) }
      : null,
    buchung.erwartung != null
      ? { key: "erw", l: `Platz ${buchung.erwartung}, die Erwartung`, w: vzf(nachPlatz(buchung.erwartung)!, 2), farbe: "gut" as const, tip: "Die Erwartung kommt aus der Kaderstärke. Wird sie getroffen, gibt es +0,10." }
      : { key: "erw", l: "Erwartung der Kaderstärke treffen", w: "+0,10", farbe: "gut" as const },
    nachPlatz(teams) != null
      ? { key: "letzter", l: `Platz ${teams}`, w: vzf(nachPlatz(teams)!, 2), farbe: nachPlatz(teams)! >= 0 ? ("gut" as const) : ("schlecht" as const) }
      : null,
    { key: "je", l: "Jeder Platz besser oder schlechter", w: "±0,12" },
    zusatz.ok || zusatz.nein
      ? { key: "extra", l: "Dazu aus deinem Ziel", w: `${vzf(zusatz.ok, 2)} / ${vzf(zusatz.nein, 2)}`, tip: "Zusätzlich am Saisonende: erreicht / verfehlt." }
      : null,
  ].filter((z): z is NonNullable<typeof z> => z != null);

  // Die beiden Töpfe mit den Posten, aus denen sie entstehen. Ein Rest (z. B. Sonderfälle) wird als eigene Zeile gezeigt.
  const inv = stand.investition;
  const geh = stand.gehalt;
  const ang = stand.ruecklageAnzapfen.bereitsAngezapft;
  const rueckhalt = h.ruecklageZiel + h.gehaltspuffer - ang;
  const umschichtInv = -um.aktuell * um.verhaeltnis;
  const invRest = inv.gesamt - (Math.max(0, h.anfangskasse - rueckhalt) * stand.wirksamerAnteil + umschichtInv);
  const gehBasis = h.tragbaresGehalt * geh.quote;
  const gehRest = geh.gesamt - (gehBasis + h.gehaltSonder + stand.kaderpflicht.zuschlagGehalt + um.aktuell + (geh.ausKasse?.zuschlag ?? 0));
  // Mehr ausgegeben als der Topf heute hergibt: sagen, woraus die Ausgaben bestehen (gemeldet 23.12., Rechnung unverändert).
  const gebaeudeKosten = (gameState.seasonState.facilityEvents ?? [])
    .filter((e) => e.seasonId === gameState.season.id && e.teamId === teamId && !e.ausUeberschuss && Number.isFinite(e.cost))
    .reduce((x, e) => x + e.cost, 0);
  const transferTopfHinweis =
    inv.ausgegeben - inv.gesamt > 0.05
      ? ` Ausgegeben ist mehr als der Topf von heute${gebaeudeKosten > 0.05 && stand.bau.gesamt <= 0 ? `: Ablösen ${C(inv.ausgegeben - gebaeudeKosten, 1)} und Ausbau ${C(gebaeudeKosten, 1)}` : ""}. Für offene Kaderplätze kann der Vorstand zusätzlich Geld freigeben; diese Freigabe zählt heute nicht mehr mit.`
      : "";

  const invZeilen = [
    { key: "kasse", l: "Kasse zum Start", w: C(h.anfangskasse, 1) },
    { key: "rl", l: "Rücklage und Gehaltspuffer", w: `−${C(rueckhalt, 1)}` },
    { key: "q", l: "Freigabe", w: prozent(stand.wirksamerAnteil), tip: inv.grund },
    { key: "um", l: "Umschichten zwischen den Töpfen", w: `${vzf(umschichtInv)} C` },
    ...(Math.abs(invRest) > 0.05 ? [{ key: "rest", l: "Verkäufe und Sonderregeln", w: `${vzf(invRest)} C` }] : []),
  ];
  const gehZeilen = [
    {
      key: "trag",
      l: h.eigeneEinnahmen != null ? "Tragbar aus erwarteten Einnahmen" : h.festeEinnahmen != null ? "Tragbar aus festen Einnahmen" : "Tragbar aus Sponsor und Zielgehalt",
      w: C(h.tragbaresGehalt, 1),
      tip:
        h.festeEinnahmen != null
          ? h.eigeneEinnahmen != null
            ? `Erwartete Einnahmen ${f1(h.festeEinnahmen)} C: TV und Sponsor ${f1(h.sponsorErwartung)} C, eigene ${f1(h.eigeneEinnahmen)} C (Tickets, Marketing, Partner, Boni, Prämien).`
            : `Feste Einnahmen ${f1(h.festeEinnahmen)} C.`
          : `Das Höhere aus Sponsor ${f1(h.sponsorErwartung)} C und Zielgehalt ${f1(h.zielgehalt)} C.`,
    },
    { key: "q", l: "Freigabe, nie unter 75 %", w: prozent(geh.quote), tip: geh.grund },
    ...(h.gehaltSonder > 0.004 ? [{ key: "sonder", l: "Sondergeld aus dem Gespräch", w: `+${C(h.gehaltSonder, 1)}` }] : []),
    ...(stand.kaderpflicht.zuschlagGehalt > 0.004
      ? [{ key: "kader", l: "Plätze für den Kader zum Marktpreis", w: `+${C(stand.kaderpflicht.zuschlagGehalt, 1)}`, tip: "Schrumpft mit jedem Spieler, den du holst." }]
      : []),
    ...(geh.ausKasse
      ? (() => {
          const ak = geh.ausKasse;
          const teile = gehaltAusKasseTeile(ak.zuschlag, geh.ausgegeben, ak.regelBudget);
          const tip = `Bis zur Hälfte von ${C(ak.zuschlagBasis, 1)}. Übrig heute ${C(ak.uebrig, 1)}: Kasse ${C(ak.kasse, 1)} minus Rücklage ${C(ak.ruecklage, 1)} minus verplant ${C(ak.verplant, 1)}. ${gehaltAusKasseGrund(ak)}`;
          return [
            ...(teile.gebunden > 0.004 ? [{ key: "auskasse-gebunden", l: "Über dem Budget, schon gebunden (Kasse)", w: `+${C(teile.gebunden, 1)}`, tip }] : []),
            ...(teile.frei > 0.004 ? [{ key: "auskasse", l: "Frei aus der Kasse, nur diese Saison", w: `+${C(teile.frei, 1)}`, tip }] : []),
          ];
        })()
      : []),
    { key: "um", l: "Umschichten zwischen den Töpfen", w: `${vzf(um.aktuell)} C` },
    ...(Math.abs(gehRest) > 0.05 ? [{ key: "rest", l: "Verkäufe und Sonderregeln", w: `${vzf(gehRest)} C` }] : []),
  ];

  const invTxt = (stempel.investition ?? 0) > 0 ? `${INVESTITION_NAME[stempel.investition as 0.05 | 0.1 | 0.15]} · ${Math.round(investitionAnteilWirksam(gameState, stempel.investition!) * 100)} %` : "alles in den Kader";
  const rahmenTxt = { stars: "Stars holen, +10 %", grosszuegig: "großzügig, +5 %", vorschlag: "wie vorgeschlagen", diszipliniert: "diszipliniert", sparkurs: "Sparkurs, −10 %" }[rahmen];
  const zusagen = stempel.zusagen.filter((a) => !(u.hebel && a === "deckel"));
  const gefuehrt = stempel.gefuehrtVon === "mensch" ? "dir selbst" : stempel.gefuehrtVon === "ki" ? "der KI" : "dem Vorschlag des Vorstands";
  const rl = Math.max(0, h.ruecklageZiel - ang);
  const ver: Array<{ l: string; w: string; tip: string }> = [
    { l: "Freigabe", w: `${prozent(stand.wirksamerAnteil)} Transfer · ${prozent(geh.quote)} Gehalt`, tip: `Aus dem Vertrauen ${f1(vertrauenStart)} beim Unterschreiben.` },
    {
      l: "Saisonziel",
      w: zielRang != null ? `Platz ${zielRang} von ${teams}` : "—",
      tip: `Gebucht wird nach Endplatz.${stempel.zielRang != null && stempel.zielRang !== zielRang ? ` Beim Unterschreiben geschätzt: Platz ${stempel.zielRang}; nach dem Draft gilt Platz ${zielRang}.` : ""}`,
    },
    { l: "Rücklage", w: `${C(rl, 1)} · ${stempel.ruecklageStufe}`, tip: "Unterschreiten kostet Vertrauen, sperrt aber nichts." },
    { l: "Gehaltsrahmen", w: rahmenTxt, tip: "Eine freiwillige Zusage, kein Deckel und kein Geldabzug." },
    { l: "Geld für Gebäude", w: invTxt, tip: (stempel.investition ?? 0) > 0 ? "Dieser Teil des Transfertopfs ist für Arena und Gebäude gebunden." : "Nichts ist zweckgebunden." },
    { l: "Zusagen", w: zusagen.length ? zusagen.map((a) => BUDGET_ZUSAGE_TEXT[a as BudgetZusage] ?? a).join(" · ") : "keine weiteren", tip: "Was du für diese Vereinbarung zugesagt hast." },
    { l: "Geführt von", w: gefuehrt, tip: "Gibst du den Bereich ab, führt die KI dasselbe Gespräch nach derselben Regel." },
  ];

  // Die vier Hebel: Namen und Folgen aus derselben Liste wie im Gespräch, die Beträge je Stufe aus der Rechnung.
  const hebel = useMemo(() => {
    if (!budgetHebelAktivFuer(gameState)) return null;
    const spalten = baueHebelSpalten(gameState, teamId, wahl, u.quoteBasis, false);
    const rlBetrag = RUECKLAGE_STUFEN.map((stufe) => {
      const s = standFuerWahl(gameState, teamId, { ...wahl, ruecklage: stufe });
      if (!s) return null;
      // Anzapfen geht nur im Transferfenster: außerhalb bliebe die Rücklage gleich, dann keine Zahl erfinden.
      if ((stufe === "locker" || stufe === "mutig") && s.ruecklageAnzapfen.bereitsAngezapft <= 0) return null;
      return Math.max(0, s.herleitung.ruecklageZiel - s.ruecklageAnzapfen.bereitsAngezapft);
    });
    return { spalten, rlBetrag };
  }, [gameState, teamId, wahl, u.quoteBasis]);

  // Gezeigt wird, was beim Unterschreiben zur Wahl stand. Der Spielstand hält davon nur die gewählten Töpfe fest. Die
  // Rücklage-Stufen lassen sich in Saison 1 nachrechnen, weil sie dann allein an der Kasse zum Saisonstart hängen; der
  // Gehaltstopf je Stufe hängt am damaligen Kader und bleibt deshalb ohne Zahl.
  const ruecklageNachrechenbar = saisonNr === 1 && h.ruecklageQuote * h.anfangskasse >= 0.35 * h.zielgehalt;
  const fehltImStand = "Was diese Stufe beim Unterschreiben gebracht hätte, steht nicht im Spielstand.";
  const gehaltHeute =
    stempel.gehaltsTopf != null && Math.abs(geh.gesamt - stempel.gehaltsTopf) > 0.05
      ? ` Heute steht der Topf bei ${C(geh.gesamt, 1)}${h.gehaltSonder > 0.05 ? `, darin ${C(h.gehaltSonder, 1)} Sonderbudget aus dem Gespräch` : ""}.`
      : "";

  const spalte = (
    titel: string,
    was: string,
    zeilen: Array<{ key: string; name: string; wert: string; an: boolean; tip: string }>,
  ) => (
    <div className="obu-hb">
      <h4>{titel}</h4>
      <span className="obu-ul">{was}</span>
      {zeilen.map((z) => (
        <div key={z.key} className={z.an ? "is-an" : ""} data-bc-tip={z.tip} tabIndex={0}>
          <span>{z.name}</span>
          <b>{z.wert}</b>
        </div>
      ))}
    </div>
  );

  const platzG = Math.max(0.1, stand.kaderpflicht.platzGehalt);
  const passt = Math.max(0, Math.floor(geh.frei / platzG + 1e-9));
  const pflicht = pflichtKaderFuer(gameState);
  const voll = kader.normalMax + kader.plaetze;
  const freiePlaetze = Math.max(0, voll - kader.groesse);
  const sperre = budgetGespraechSperre(gameState, teamId);
  const gekauft = kaeufeDieserSaison(gameState, teamId) > 0;
  const balken = (benutzt: number, gesamt: number) => (gesamt > 0 ? Math.min(100, (benutzt / gesamt) * 100) : 0);

  const zeitleiste: Array<{ wann: string; was: string; ok: boolean }> = [
    { wann: saisonNr <= 1 ? "Vor dem Draft" : "Vor der Saison", was: stempel.gefuehrtVon === "vorschlag" ? "Vorschlag des Vorstands gilt" : "Vereinbarung unterschrieben", ok: true },
    { wann: `Nach Spieltag ${halbzeit}`, was: "Transferfenster zur Saisonmitte", ok: spieltag > halbzeit },
    { wann: `Nach Spieltag ${spieltageGesamt}`, was: zielRang != null ? `Abrechnung: Ziel Platz ${zielRang}` : "Abrechnung des Saisonziels", ok: false },
    { wann: `Vor Saison ${saisonNr + 1}`, was: "Neues Budget-Gespräch, Pflichttermin", ok: false },
  ];

  return (
    <div className="ov obu" data-testid="budget-gespraech">
      {/* ------------------------------------------------------------ Links: der Vorstand und wo du stehst */}
      <section className="ov-tafel">
        <header>
          <h2>{chText.name}</h2>
          <small>antwortet nach fester Regel</small>
        </header>
        <p className="obu-leise">{chText.satz}</p>
        <div className="ov-drei">
          <div className="ov-box" tabIndex={0} data-bc-tip="Das Vertrauen des Vorstands, 0 bis 10.">
            <span>Vertrauen</span>
            <b>{vertrauen == null ? "—" : f1(vertrauen)}</b>
          </div>
          <div className="ov-box" tabIndex={0} data-bc-tip="Kasse, Gehälter und Einnahmen, 0 bis 10. Je höher, desto kleiner darf die Rücklage sein.">
            <span>Finanzwert</span>
            <b>{f1(normiere(identity?.finances))}</b>
          </div>
          <div className="ov-box" tabIndex={0} data-bc-tip="Wie ehrgeizig der Verein ist, 0 bis 10. Ein ehrgeiziger Vorstand setzt höhere Ziele.">
            <span>Ehrgeiz</span>
            <b>{f1(normiere(identity?.ambition))}</b>
          </div>
        </div>
        <div className="ov-zw obu-oben">
          Gewicht gegen Preis <small>beim Unterschreiben: {f1(gewicht)} gegen {f1(u.preis)}</small>
        </div>
        <div className="obu-waage">
          <i style={{ width: `${Math.min(100, (gewicht / Math.max(25, gewicht, u.preis)) * 100)}%` }} />
          {u.preis > 0 ? <u style={{ left: `${(u.preis / Math.max(25, gewicht, u.preis)) * 100}%` }} /> : null}
        </div>
        <Zeilen
          zeilen={[
            { key: "v", l: `Vertrauen ${f1(vertrauenStart)} mal ${String(faktor).replace(".", ",")}`, w: `+${f1(vertrauenStart * faktor)}` },
            ...u.zusagen.map((z) => ({ key: z.text, l: z.text, w: `+${f1(z.punkte)}` })),
            { key: "b", l: "Bitten über den Vorschlag hinaus", w: u.preis > 0 ? `−${f1(u.preis)}` : "0,0", tip: u.bitten.map((b) => `${b.text} ${f1(b.punkte)}`).join(" · ") || undefined },
            { key: "l", l: luft >= 0 ? "So viel Luft hattest du" : "So viel fehlte", w: `${vzf(luft)} Punkte`, farbe: luft >= 0 ? ("gut" as const) : ("schlecht" as const) },
          ]}
        />
        <div className="ov-zw obu-oben">
          Was das Ziel fürs Vertrauen heißt <small>{zielRang != null ? `Ziel Platz ${zielRang}` : "Ziel noch offen"}</small>
        </div>
        <Zeilen zeilen={zielZeilen} />
        <div className="ov-zw obu-oben">
          Wo du heute stehst <small>nach Spieltag {spieltag}</small>
        </div>
        <div className="obu-stand">
          <div className="ov-box" tabIndex={0} data-bc-tip={`Unterschrieben mit ${f1(stempel.transferTopf)} C.${transferTopfHinweis}`}>
            <span>Transfertopf</span>
            <b>
              {f1(inv.ausgegeben)}
              <small>von {C(inv.gesamt, 1)} ausgegeben</small>
            </b>
            <div className="obu-fuell">
              <i style={{ width: `${balken(inv.ausgegeben, inv.gesamt)}%`, background: "var(--stufe-orange)" }} />
            </div>
            <em>
              Frei <strong>{C(inv.frei, 1)}</strong>
            </em>
          </div>
          <div className="ov-box" tabIndex={0} data-bc-tip={`Unterschrieben mit ${f1(stempel.gehaltsTopf)} C je Saison.`}>
            <span>Gehaltstopf</span>
            <b>
              {f1(geh.ausgegeben)}
              <small>von {C(geh.gesamt, 1)} gebunden</small>
            </b>
            <div className="obu-fuell">
              <i style={{ width: `${balken(geh.ausgegeben, geh.gesamt)}%`, background: "var(--stufe-blau)" }} />
            </div>
            <em>
              Frei <strong>{C(geh.frei, 1)}</strong> je Saison
            </em>
          </div>
        </div>
        <div className="ov-zw obu-oben">
          Kader <small>{kader.groesse} Spieler · mindestens {pflicht} · voll sind {voll}</small>
        </div>
        <div className="obu-plaetze" style={{ gridTemplateColumns: `repeat(${voll}, 1fr)` }}>
          {Array.from({ length: voll }, (_, i) => (
            <i key={i} className={`${i < kader.groesse ? "is-voll" : ""}${i === pflicht - 1 ? " is-pflicht" : ""}${i >= kader.normalMax ? " is-jung" : ""}`} />
          ))}
        </div>
        <p className="obu-leise obu-klein">
          {freiePlaetze} {freiePlaetze === 1 ? "Platz ist" : "Plätze sind"} frei{kader.plaetze > 0 ? `, die letzten ${kader.plaetze} nur für Spieler bis 23` : ""}. Mit {C(geh.frei, 1)} freiem Gehalt passen noch{" "}
          <b>
            {passt} Spieler
          </b>{" "}
          zum üblichen Gehalt{inv.frei < 0.05 ? ", ohne Ablöse" : ""}.
        </p>
      </section>

      {/* ------------------------------------------------------------ Mitte: die Vereinbarung */}
      <section className="ov-tafel obu-mitte">
        <header>
          <h2>Vereinbarung für Saison {saisonNr}</h2>
          <small>{stempel.gefuehrtVon === "vorschlag" ? "Vorschlag des Vorstands" : saisonNr <= 1 ? "unterschrieben vor dem Draft" : "unterschrieben"}</small>
          <span className="ov-chip is-gut obu-rechts">✓ Vereinbart</span>
        </header>
        <div className="obu-toepfe">
          <div className="obu-rech" style={{ ["--rf" as string]: "var(--bc-gold)" }}>
            <h3>Transfertopf</h3>
            <span className="obu-ul">Ablösen und Gebäude · feste Grenze</span>
            <Zeilen zeilen={invZeilen} />
            <Anteile
              titel={`Die Kasse zum Start, ${C(h.anfangskasse, 1)}`}
              teile={[
                { name: "freigegeben", wert: Math.min(h.anfangskasse, inv.gesamt), farbe: "var(--bc-gold)" },
                { name: "Rücklage", wert: Math.max(0, rueckhalt), farbe: "#5b6578" },
                { name: "Vorbehalt des Vorstands", wert: Math.max(0, h.anfangskasse - inv.gesamt - rueckhalt), farbe: "#353d4f" },
              ]}
            />
            <div className="obu-summe">
              <b>{f1(inv.gesamt)}</b>
              <small>C</small>
            </div>
            <p>
              Heute auf dem Konto: <b>{C(Number(gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0), 1)}</b>.
            </p>
          </div>
          <div className="obu-rech" style={{ ["--rf" as string]: "var(--stufe-blau)" }}>
            <h3>Gehaltstopf</h3>
            <span className="obu-ul">Neue Verträge und Erhöhungen · feste Grenze</span>
            <Zeilen zeilen={gehZeilen} />
            <Anteile
              titel={`Der Gehaltstopf, ${C(geh.gesamt, 1)}`}
              teile={[
                { name: "gebunden", wert: Math.min(geh.ausgegeben, geh.gesamt), farbe: "var(--stufe-blau)" },
                { name: "frei", wert: Math.max(0, geh.frei), farbe: "#353d4f" },
              ]}
            />
            <div className="obu-summe">
              <b>{f1(geh.gesamt)}</b>
              <small>C je Saison</small>
            </div>
            <p>
              Das sind <b>{C(geh.gesamt / SPIELTAGE)}</b> je Spieltag.
            </p>
          </div>
          <div className="obu-rech" style={{ ["--rf" as string]: "var(--stufe-gruen)" }}>
            <h3>Was vereinbart ist</h3>
            <span className="obu-ul">so steht es im Spielstand</span>
            <div className="obu-ver">
              {ver.map((v) => (
                <div key={v.l} data-bc-tip={v.tip} tabIndex={0}>
                  <span>{v.l}</span>
                  <b>{v.w}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
        {hebel ? (
          <>
            <div className="ov-zw obu-oben">
              Die vier Hebel des Gesprächs <small>gold ist, was du gewählt hast</small>
            </div>
            <div className="obu-hebel">
              {spalte(
                "Ehrgeiz",
                "Saisonziel",
                hebel.spalten.ambition.map((z) => {
                  const s = Number(z.schluessel) as AmbitionSchritt;
                  const rang = vorstandsZiel != null ? Math.max(1, vorstandsZiel - AMBITION_PLAETZE[s]) : null;
                  return {
                    key: z.schluessel,
                    name: z.name,
                    wert: rang != null ? `Platz ${rang}` : "—",
                    an: !alles && s === schritt,
                    tip: `${z.text} · ${z.folge}`,
                  };
                }),
              )}
              {spalte(
                "Rücklage",
                "bleibt liegen",
                hebel.spalten.ruecklage.map((z, i) => {
                  const an = z.schluessel === stempel.ruecklageStufe;
                  const anzapfen = z.schluessel === "locker" || z.schluessel === "mutig";
                  const zahl = an ? rl : ruecklageNachrechenbar && !anzapfen ? (hebel.rlBetrag[i] ?? null) : null;
                  return {
                    key: z.schluessel,
                    name: z.name.toLowerCase(),
                    wert: zahl != null ? C(zahl, 1) : "—",
                    an,
                    tip: `${z.text} · ${z.folge}${zahl != null ? "" : anzapfen ? " · anzapfen geht nur im Transferfenster" : ` · ${fehltImStand}`}`,
                  };
                }),
              )}
              {spalte(
                "Gehaltsrahmen",
                "beim Unterschreiben",
                hebel.spalten.gehaltsrahmen.map((z) => {
                  const an = z.schluessel === rahmen;
                  return {
                    key: z.schluessel,
                    name: z.name,
                    wert: an && stempel.gehaltsTopf != null ? C(stempel.gehaltsTopf, 1) : "—",
                    an,
                    tip: `${z.text} · ${z.folge} · ${an ? `Beim Unterschreiben vereinbart.${gehaltHeute}` : fehltImStand}`,
                  };
                }),
              )}
              {spalte(
                "Geld für Gebäude",
                "Anteil am Topf",
                hebel.spalten.investition.map((z) => {
                  const stufe = Number(z.schluessel);
                  return {
                    key: z.schluessel,
                    name: z.name,
                    wert: `${Math.round((stufe === 0 ? 0 : investitionAnteilWirksam(gameState, stufe)) * 100)} %`,
                    an: stufe === (stempel.investition ?? 0),
                    tip: `${z.text} · ${z.folge}`,
                  };
                }),
              )}
            </div>
          </>
        ) : null}
        <div className="obu-unten">
          <div>
            <div className="ov-zw">Wie es weitergeht</div>
            <ol className="obu-weiter">
              {zeitleiste.map((z) => (
                <li key={z.wann} className={z.ok ? "is-ok" : ""}>
                  <i />
                  <span>{z.wann}</span>
                  <b>{z.was}</b>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <div className="ov-zw">
              Am Tisch <small>jeder Manager verhandelt für sich</small>
            </div>
            {tisch.map((z) => (
              <div key={z.teamId} className="ov-weg obu-tisch">
                <TeamBildLink id={z.teamId}>
                  <OptimizedMediaImage src={getStaticTeamLogoUrl(z.teamId)} alt="" className="obu-logo" fallbackLabel={z.teamId} />
                </TeamBildLink>
                <div>
                  <h4>
                    {z.ownerLabel} · <TeamLink id={z.teamId}>{z.teamName}</TeamLink>
                  </h4>
                  <p>{z.fuehrung === "ki" ? "die KI führt das Gespräch" : "selbst geführt"}</p>
                </div>
                <span className={`ov-chip ${z.status === "unterschrieben" ? "is-gut" : "is-warn"}`}>{z.status === "unterschrieben" ? "Unterschrieben" : "verhandelt"}</span>
              </div>
            ))}
            {!sperre ? (
              <div className="ov-weg">
                <div>
                  <h4>Neu verhandeln</h4>
                  <p>Geht, solange noch nicht gekauft wurde.</p>
                </div>
                <button type="button" className="ov-chip is-gold" onClick={onNeu} disabled={!kannSchreiben} data-testid="budget-neu">
                  Neu verhandeln
                </button>
              </div>
            ) : (
              <div className="ov-weg is-zu">
                <div>
                  <h4>Neu verhandeln</h4>
                  <p>{gekauft ? "Es wurde schon gekauft: die Vereinbarung steht. Nachbessern geht im Gespräch." : sperre}</p>
                </div>
                <button type="button" className="ov-chip" onClick={onGespraech}>
                  Zum Gespräch
                </button>
              </div>
            )}
          </div>
        </div>
        <p className="ov-warum obu-fuss">
          <strong>Gezeigt ist gebucht.</strong> Planer, Draft und Kaufsperre rechnen mit genau diesen Zahlen.
        </p>
      </section>
    </div>
  );
}

function normiere(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 5;
  return v > 10 ? v / 10 : v;
}
