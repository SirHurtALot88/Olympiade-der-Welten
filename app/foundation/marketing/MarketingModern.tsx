"use client";

/**
 * MARKETING im Broadcast-Stil (22.11., Bau nach docs/design/marketing-22-11.md, Runde 3). Vorlage: public/mockups/marketing-22-11.html.
 * Neu gebaut, nicht in eine alte Seite eingehaengt. NUR der eigene Kader (Chris: „im Marketing brauch ich nur meine eigenen Spieler und
 * wie die sich warum und wie aufs Marketing auswirken“): je Spieler die Zerlegung in drei Schritten, Reichweite, Passung zu den Fans,
 * Team-Anteil. Alle Zahlen kommen aus `marketingTeamUebersicht` (dieselbe Funktion, die die Buchung je Spieltag und die GuV lesen):
 * gezeigt = gebucht. Je Manager getrennt: die Seite liest nur das aktive Team (`activeManagerTeamId`).
 * Fremde Spieler gibt es hier nicht; ihre Marketability steht als Spalte im Transfermarkt (mit Scouting-Nebel).
 */

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { pronomen } from "@/lib/text/pronomen";
import { BcHero, BcIcon, BcMoralGesicht, BcReiter } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { FARB_NAMEN, FANPROFILE, KLASSEN_FARBE, type Fanfarbe } from "@/lib/marketing/marketing-daten";
import { gueltigerMarketingStempel, marketingAktiv } from "@/lib/marketing/marketing-regel";
import { MARKETING_KONFIG, satzMoralGrundText } from "@/lib/marketing/marketing-modell";
import { marketingTeamUebersicht, type MarketingKaderZeile } from "@/lib/marketing/marketing-team";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { teamAnteilMaxFuer, werbeKurveFuer, werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import WerbesatzWahl from "./WerbesatzWahl";
import AushaengeschildAnsicht from "./AushaengeschildAnsicht";

import "@/app/foundation/finances/finanzen-modern.css";
import "./marketing-modern.css";
import { MarketingName } from "@/app/foundation/marketing/MarketingName";
import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

export type MarketingKontextReiter = "fan" | "spieler" | "verlauf";
export type MarketingAnsicht = "kader" | "gesicht";

export type MarketingModernProps = {
  gameState: GameState;
  /** Das aktive Team des Managers (`activeManagerTeamId`); nie ein fremdes. */
  teamId: string | null;
  startKontext?: MarketingKontextReiter;
  /** Vorgewaehlter Spieler (Tests, Aufnahmen). */
  startSpieler?: string | null;
  /** Aushaengeschild waehlen (`POST /api/marketing`); ohne Funktion nur lesen. */
  onAktion?: MarketingAktionFn;
  /** Darf der Aufrufer fuer dieses Team schreiben (eigener Manager)? */
  kannSchreiben?: boolean;
  startAnsicht?: MarketingAnsicht;
  /** Klick auf einen Spielernamen. */
  onOpenPlayer?: (playerId: string) => void;
};

const FARB_VAR = ["var(--bc-p1)", "var(--bc-p4)", "var(--bc-p5)", "var(--bc-p6)"];
const MINUS = "−";

function z1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? MINUS : ""}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
const C1 = (v: number) => `${z1(v)} C`;
function vz(v: number): string {
  return `${v > 0 ? "+" : v < 0 ? MINUS : "±"}${Math.abs(v).toLocaleString("de-DE", { maximumFractionDigits: 2 })}`;
}
/** Beitrag als ganze Prozentpunkte: +12 / −7 / ±0. */
function pp(v: number): string {
  const r = Math.round(v * 100);
  return `${r > 0 ? "+" : r < 0 ? MINUS : "±"}${Math.abs(r)}`;
}
const tonKlasse = (v: number) => (v > 0.004 ? "bc-delta bc-plus" : v < -0.004 ? "bc-delta bc-minus" : "bc-delta bc-null");

function tonWort(ton: number): string {
  if (ton <= -0.6) return "Bösewicht-Seite";
  if (ton <= -0.2) return "eher Schurke";
  if (ton < 0.2) return "Mitte";
  if (ton < 0.6) return "eher Liebling";
  return "Liebling-Seite";
}

function Marke({ text, art, ikon }: { text: string; art?: "po" | "ne" | "neu" | "leer"; ikon?: ReactNode }) {
  return <span className={`mk-marke${art ? ` is-${art}` : ""}`}>{ikon}{text}</span>;
}

function SortKopf({
  text,
  kopf,
  re,
}: {
  text: string;
  kopf: { aktiv: boolean; pfeil: string; ariaSort: "ascending" | "descending" | "none"; onKlick: () => void };
  re?: boolean;
}) {
  return (
    <button type="button" className={`fin-sk${re ? " fin-re" : ""}${kopf.aktiv ? " is-an" : ""}`} onClick={kopf.onKlick} aria-sort={kopf.ariaSort}>
      {text}
      {kopf.pfeil}
    </button>
  );
}

/** Reichweite als gestapelter Balken: Leistung (Gold), Ausstrahlung (Rosa), Typ (Violett). */
function ReichweiteBalken({ z }: { z: MarketingKaderZeile }) {
  const e = z.ergebnis;
  const teile: Array<[string, number, string]> = [
    ["Leistung", e.leistung, "var(--bc-gold)"],
    ["Ausstrahlung", e.ausstrahlung, "var(--bc-p1)"],
    ["Typ", e.typ, "var(--bc-p6)"],
  ];
  return (
    <div className="mk-rw" title={`Reichweite ${Math.round(e.reichweite)}: Leistung ${Math.round(e.leistung)} · Ausstrahlung ${Math.round(e.ausstrahlung)} · Typ ${Math.round(e.typ)}`}>
      <div className="mk-stapel">
        {teile.map(([n, v, f]) => (
          <i key={n} style={{ flex: Math.max(v, 0.001), background: f }} />
        ))}
      </div>
      <small className="bc-t">
        <b>{Math.round(e.reichweite)}</b> · {Math.round(e.leistung)} · {Math.round(e.ausstrahlung)} · {Math.round(e.typ)}
      </small>
    </div>
  );
}

function PassungZelle({ z }: { z: MarketingKaderZeile }) {
  const e = z.ergebnis;
  const teile: Array<[string, number]> = [
    ["Kante", e.passKante],
    ["Ton", e.passTon],
    ["Thema", e.passThema],
    ["Farbe", e.passFarbe],
  ];
  return (
    <div className="mk-pz">
      <strong className="bc-t">×{e.passung.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
      <span className="mk-chips">
        {teile.map(([n, v]) => (
          <i key={n} className={`mk-pc ${v > 0.004 ? "is-po" : v < -0.004 ? "is-ne" : "is-nu"}`}>
            {n} {pp(v)}
          </i>
        ))}
      </span>
    </div>
  );
}

const moralZahl = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `${MINUS}${Math.abs(x)}` : "±0");

/** Star-Kurve: der Satz ist bei allen gleich, die Grenze vom Gehalt kann ihn senken; die Wesenszuege wirken auf die Moral. */
function SatzZelle({ z, bremse }: { z: MarketingKaderZeile; bremse: boolean }) {
  const e = z.ergebnis;
  const wirksam = e.werbegeld > 0 ? Math.min(100, (e.ansTeam / e.werbegeld) * 100) : e.teamAnteilProzent;
  const grund = satzMoralGrundText(e.satzMoralGewicht, e.satzMoralGruende);
  return (
    <div className="mk-aq">
      <div className="mk-balken">
        <i style={{ width: `${wirksam}%` }} />
      </div>
      <div className="mk-aqt">
        <b className="bc-t">{e.teamAnteilProzent} %</b>
        <small>
          Grenze {Math.round(e.netzAnteil * 100)} % · Moral {moralZahl(e.satzMoral)} {e.netzGreift ? <Marke text="GEDECKELT" /> : null} {bremse && e.ansTeam > 0 ? <Marke text="TEAMBREMSE" /> : null}
          {grund ? (
            <>
              <br />
              {grund}
            </>
          ) : null}
        </small>
      </div>
    </div>
  );
}

function AnteilZelle({ z, bremse }: { z: MarketingKaderZeile; bremse: boolean }) {
  const e = z.ergebnis;
  if (e.star) return <SatzZelle z={z} bremse={bremse} />;
  const gruende = e.bausteine
    .filter((b) => b.punkte !== 0)
    .sort((a, b) => Math.abs(b.punkte) - Math.abs(a.punkte))
    .slice(0, 2);
  return (
    <div className="mk-aq">
      <div className="mk-balken">
        <i style={{ width: `${e.teamAnteilProzent}%` }} />
      </div>
      <div className="mk-aqt">
        <b className="bc-t">{e.teamAnteilProzent} %</b>
        <small>
          {gruende.length === 0
            ? "Standard"
            : gruende.map((b) => `${b.label === "Persönlichkeit" ? (b.text.split(" · ")[0] ?? b.label) : b.label} ${b.punkte > 0 ? "+" : MINUS}${Math.abs(b.punkte).toLocaleString("de-DE")}`).join(" · ")}
        </small>
      </div>
    </div>
  );
}

type SpaltenKey = "name" | "reichweite" | "passung" | "m" | "wg" | "q" | "gt" | "gs";

function KaderTabelle({
  zeilen,
  gewaehlt,
  onWahl,
  onOpenPlayer,
  bremse,
}: {
  zeilen: MarketingKaderZeile[];
  /** Die weiche Team-Bremse kuerzt gerade die Team-Anteile (Star-Kurve). */
  bremse: boolean;
  gewaehlt: string | null;
  onWahl: (id: string) => void;
  onOpenPlayer?: (playerId: string) => void;
}) {
  const { sortiert, kopf } = useTabellenSortierung<MarketingKaderZeile, SpaltenKey>(
    zeilen,
    {
      name: { wert: (z) => z.name, standard: "auf" },
      reichweite: { wert: (z) => z.ergebnis.reichweite },
      passung: { wert: (z) => z.ergebnis.passung },
      m: { wert: (z) => z.ergebnis.marketability },
      wg: { wert: (z) => z.ergebnis.werbegeld },
      q: { wert: (z) => (z.ergebnis.star ? z.ergebnis.satzMoral : z.ergebnis.teamAnteilProzent) },
      gt: { wert: (z) => z.ergebnis.ansTeam },
      gs: { wert: (z) => z.ergebnis.anIhn },
    },
    { key: "m", richtung: "ab" },
  );
  // Mindestmaße schrumpfen mit dem Fenster (MacBook 1512/1710): sonst fällt „an Spieler“ rechts aus der Tafel.
  const cols = "minmax(min(140px,8.5vw),1.3fr) minmax(min(150px,8vw),1.5fr) minmax(min(190px,10vw),1.9fr) clamp(132px,6.9vw,190px) clamp(72px,3.6vw,140px) minmax(min(150px,9vw),1.5fr) clamp(72px,5vw,92px) clamp(84px,6vw,112px)";
  const summe = zeilen.reduce(
    (s, z) => ({ wg: s.wg + z.ergebnis.werbegeld, gt: s.gt + z.ergebnis.ansTeam, gs: s.gs + z.ergebnis.anIhn }),
    { wg: 0, gt: 0, gs: 0 },
  );
  return (
    <div className="fin-tl mk-tabelle" data-testid="mk-kader">
      <div className="fin-th" style={{ "--cols": cols } as CSSProperties}>
        <SortKopf text="Spieler" kopf={kopf("name")} />
        <SortKopf text="1 · Reichweite" kopf={kopf("reichweite")} />
        <SortKopf text="2 · Passung zu den Fans" kopf={kopf("passung")} />
        <SortKopf text="Vermarktbarkeit" kopf={kopf("m")} re />
        <SortKopf text="Werbegeld" kopf={kopf("wg")} re />
        <SortKopf text={zeilen[0]?.ergebnis.star ? "3 · Satz · Grenze · Moral" : "3 · Team-Anteil"} kopf={kopf("q")} />
        <SortKopf text="ans Team" kopf={kopf("gt")} re />
        <SortKopf text="an Spieler" kopf={kopf("gs")} re />
      </div>
      {sortiert.map((z) => {
        const farbe = KLASSEN_FARBE[z.className];
        return (
          <button
            key={z.playerId}
            type="button"
            className={`fin-tz mk-zeile${gewaehlt === z.playerId ? " is-gew" : ""}`}
            style={{ "--cols": cols, "--pc": farbe == null ? "var(--bc-leise)" : FARB_VAR[farbe] } as CSSProperties}
            onClick={() => onWahl(z.playerId)}
            data-testid={`mk-zeile-${z.playerId}`}
          >
            <span className="mk-name">
              <b><MarketingName id={z.playerId} name={z.name} onOpenPlayer={onOpenPlayer} /></b>
              <small>
                <i className="mk-kl" />
                <KlassenFarbTag className={z.className} mitAchse={false} /> · {z.race}
                {z.istGesicht ? <Marke text="MARKENBOTSCHAFTER" art="neu" /> : null}
                {z.ergebnis.verletztHalb ? <Marke text="VERLETZT" art="ne" /> : null}
              </small>
            </span>
            <ReichweiteBalken z={z} />
            <PassungZelle z={z} />
            <strong className="bc-t fin-re mk-m">{Math.round(z.ergebnis.marketability)}</strong>
            <span className="bc-t fin-re mk-wg">{z.ergebnis.werbegeld < 0.05 ? <span className="bc-null">0</span> : C1(z.ergebnis.werbegeld)}</span>
            <AnteilZelle z={z} bremse={bremse} />
            <span className="fin-re mk-gt">
              <b className="bc-t">{z.ergebnis.ansTeam < 0.05 ? "0" : C1(z.ergebnis.ansTeam)}</b>
              {z.ergebnis.netzGreift && !z.ergebnis.star ? <small>Netz: {Math.round(z.ergebnis.netzAnteil * 100)} % vom Gehalt</small> : z.ergebnis.ansTeam >= 0.05 ? <small>{Math.round((z.ergebnis.ansTeam / Math.max(z.gehalt, 0.1)) * 100)} % vom Gehalt</small> : null}
            </span>
            <span className="fin-re mk-gs">
              <b className="bc-t">{z.ergebnis.anIhn < 0.05 ? "0" : C1(z.ergebnis.anIhn)}</b>
              {z.ergebnis.moralZuschlag > 0 ? <small className="bc-plus">Moral +{z.ergebnis.moralZuschlag}</small> : null}
            </span>
          </button>
        );
      })}
      <div className="fin-tz is-su mk-zeile mk-summe" style={{ "--cols": cols } as CSSProperties}>
        <span className="mk-name">
          <b>Kader gesamt</b>
          <small>{zeilen.length} Spieler</small>
        </span>
        <span />
        <span />
        <span />
        <span className="bc-t fin-re">{C1(summe.wg)}</span>
        <span />
        <span className="bc-t fin-re">{C1(summe.gt)}</span>
        <span className="bc-t fin-re">{C1(summe.gs)}</span>
      </div>
    </div>
  );
}

function Karten({ u, grenze, children }: { u: ReturnType<typeof marketingTeamUebersicht>; grenze: number; children?: ReactNode }) {
  const star = Boolean(u.zeilen[0]?.ergebnis.star);
  const teamAnteilTipp = `Team-Anteil: dynamisch. Ausgangswert ${MARKETING_KONFIG.teamAnteilBasis} % · Persönlichkeit ±20 · Klausel · Laufzeit ±10 · ±5 · Moral · Markenbotschafter ±5 · +8 · Grenzen · Netz · Deckel: 15 bis ${grenze} % · 22 / 25 / 28 % vom Gehalt (je Klausel) · 12 C je Team`;
  const satz = u.zeilen[0]?.ergebnis.teamAnteilProzent ?? 0;
  return (
    <div className={`mk-karten${star ? " is-star" : ""}`}>
      <section className="mk-karte" aria-label="Wohin das Werbegeld geht">
        <h3>Wohin das Werbegeld geht</h3>
        <dl>
          <div><dt>Werbegeld im Kader</dt><dd className="bc-t">{C1(u.werbegeld)}</dd></div>
          <div><dt>an die Spieler (Moral)</dt><dd className="bc-t">{C1(u.spielerAnteile)}</dd></div>
          <div><dt>Team-Anteile{u.deckelGreift ? (star ? " (Bremse ab 10 % der Gehälter)" : " (Deckel 12 C)") : ""}</dt><dd className="bc-t">{C1(u.teamAnteile)} <small>({star ? (u.mittlererAnteilProzent === satz ? `Satz ${satz} %` : `Satz ${satz} %, wirksam ${u.mittlererAnteilProzent} %`) : `${u.mittlererAnteilProzent} %`})</small></dd></div>
          <div><dt>Teammarke (nach Budget-Rang)</dt><dd className="bc-t">{C1(u.teammarke)}</dd></div>
          {(() => {
            const vorFaktor = u.teammarke + u.teamAnteile;
            const faktor = vorFaktor > 0 ? u.ansKasse / vorFaktor : 1;
            return Math.abs(faktor - 1) > 0.005
              ? <div><dt data-bc-tip="Teammarke plus Team-Anteile, mit dem Einnahmen-Faktor der Saison malgenommen (Weltlage).">× Einnahmen-Faktor der Saison</dt><dd className="bc-t">{`×${faktor.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}</dd></div>
              : null;
          })()}
          <div className="is-su"><dt>in der Kasse je Saison</dt><dd className="bc-t">{C1(u.ansKasse)}</dd></div>
        </dl>
      </section>
      {star ? null : (
        <section className="mk-karte" aria-label="Team-Anteil dynamisch">
          <h3 data-bc-tip={teamAnteilTipp}>Team-Anteil</h3>
          <dl>
            <div><dt>Teamerfolg</dt><dd className="bc-t">{vz(u.erfolg.punkte)} <small>{u.erfolg.grund}</small></dd></div>
          </dl>
        </section>
      )}
      {children}
    </div>
  );
}

function Liste({ titel, daten, art }: { titel: string; daten: { rassen: string[]; klassen: string[]; traits: string[] }; art: "po" | "ne" }) {
  const zeile = (name: string, items: string[], ikon?: (m: string) => ReactNode) => (
    <div className="mk-lz">
      <em>{name}</em>
      <span>{items.length ? items.map((m) => <Marke key={m} text={m.toUpperCase()} art={art} ikon={ikon?.(m)} />) : <Marke text="KEINE" art="leer" />}</span>
    </div>
  );
  return (
    <div className="mk-liste">
      <h4>{titel}</h4>
      {zeile("Rassen", daten.rassen, (m) => <RasseIkon race={m} size="1.2em" />)}
      {zeile("Klassen", daten.klassen, (m) => <KlasseIkon klasse={m} size="1.2em" />)}
      {zeile("Wesenszüge", daten.traits.map(traitAnzeige))}
    </div>
  );
}

function FarbeBalken({ farbe, start }: { farbe: Fanfarbe; start: Fanfarbe }) {
  return (
    <div className="mk-farbe">
      {FARB_NAMEN.map((n, i) => {
        const d = Math.round((farbe[i]! - start[i]!) * 10) / 10;
        return (
          <div key={n} className="mk-fz">
            <b style={{ color: FARB_VAR[i] }}>{n}</b>
            <span className="mk-fb"><i style={{ width: `${Math.min(100, (farbe[i]! / 12) * 100)}%`, background: FARB_VAR[i] }} /></span>
            <span className="bc-t">{z1(farbe[i]!)}</span>
            <small className={tonKlasse(d)}>{Math.abs(d) < 0.05 ? "wie am Start" : `${d > 0 ? "+" : MINUS}${z1(Math.abs(d))} seit dem Start`}</small>
          </div>
        );
      })}
    </div>
  );
}

function KontextFan({ u }: { u: ReturnType<typeof marketingTeamUebersicht> }) {
  const p = u.profil;
  const achse = 50 + p.ton * 50;
  const start = FANPROFILE[u.teamId]?.farbeStart ?? ([5, 5, 5, 5] as Fanfarbe);
  return (
    <div className="mk-kb" data-testid="mk-kontext-fan">
      <div className="mk-kopf">
        <span className="gk">Deine Fans</span>
        <h3>{p.zielgruppe}</h3>
        <p className="mk-klein">
          <span data-bc-tip="Schlechte Manieren sind kein schlechtes Marketing: der Ton dreht nur die Richtung, Kante schlägt die brave Mitte.">Ton {vz(Math.round(p.ton * 100) / 100)} · {tonWort(p.ton)}.</span>
        </p>
        <div className="mk-ton"><u style={{ left: `${achse}%` }} /></div>
        <div className="mk-ton-l"><span>Bösewicht</span><span>Mitte</span><span>Liebling</span></div>
      </div>
      <Liste titel="Fans mögen" daten={p.mag} art="po" />
      <Liste titel="Fans meiden" daten={p.meidet} art="ne" />
      <div className="mk-kopf">
        <span className="gk">Farbe der Fans</span>
        <FarbeBalken farbe={p.fanfarbe} start={start} />
      </div>
    </div>
  );
}

function KontextSpieler({ z, u, onOpenPlayer }: { z: MarketingKaderZeile | null; u: ReturnType<typeof marketingTeamUebersicht>; onOpenPlayer?: (playerId: string) => void }) {
  if (!z) return <div className="fin-leer">Wähle links einen Spieler.</div>;
  const e = z.ergebnis;
  const farbe = KLASSEN_FARBE[z.className];
  return (
    <div className="mk-kb" data-testid="mk-kontext-spieler">
      <div className="mk-kopf">
        <span className="gk"><KlassenFarbTag className={z.className} mitAchse={false} /> · {z.race}</span>
        <h3><MarketingName id={z.playerId} name={z.name} onOpenPlayer={onOpenPlayer} /></h3>
        <p className="mk-traits">{z.traits.length ? z.traits.map((t) => <Marke key={t} text={traitAnzeige(t)} />) : <Marke text="KEINE WESENSZÜGE" art="leer" />}</p>
      </div>
      <div className="mk-frage">
        <h4>1 · Warum fällt {pronomen(z).er} auf?</h4>
        <div className="mk-zl"><span>Leistung (Perzentil × 0,30)</span><b className="bc-t">{Math.round(e.leistung)}</b></div>
        <div className="mk-zl"><span>Ausstrahlung aus den Wesenszügen (10 + 1,2 × {vz(e.traitSumme)})</span><b className="bc-t">{Math.round(e.ausstrahlung)}</b></div>
        <div className="mk-zl"><span>Typ (Klasse und Rasse)</span><b className="bc-t">{Math.round(e.typ)}</b></div>
        <div className="mk-zl"><span>Schub durch Aktionen</span><b className="bc-t">{Math.round(e.schub)}</b></div>
        <div className="mk-zl is-su"><span>Reichweite</span><b className="bc-t">{Math.round(e.reichweite)}</b></div>
        <p className="mk-klein">Ton {vz(e.ton)} ({tonWort(e.ton)}) · Kante {e.kante.toLocaleString("de-DE")} {e.kante < 0.2 ? "(brav und farblos)" : e.kante >= 0.6 ? "(viel Profil)" : ""}</p>
      </div>
      <div className="mk-frage">
        <h4>2 · Warum passt {pronomen(z).er} zu deinen Fans?</h4>
        <div className="mk-zl"><span>Kante (Langweiler-Abschlag bis Kanten-Bonus)</span><b className={`bc-t ${tonKlasse(e.passKante)}`}>{pp(e.passKante)} %</b></div>
        <div className="mk-zl"><span>Ton gegen den Ton der Fans</span><b className={`bc-t ${tonKlasse(e.passTon)}`}>{pp(e.passTon)} %</b></div>
        <div className="mk-zl"><span>Thema: {e.themaTexte.length ? e.themaTexte.join(" · ") : "nichts, was die Fans mögen oder meiden"}</span><b className={`bc-t ${tonKlasse(e.passThema)}`}>{pp(e.passThema)} %</b></div>
        <div className="mk-zl"><span>Farbe ({farbe == null ? "ohne" : FARB_NAMEN[farbe]})</span><b className={`bc-t ${tonKlasse(e.passFarbe)}`}>{pp(e.passFarbe)} %</b></div>
        <div className="mk-zl is-su"><span>Passung · Vermarktbarkeit {Math.round(e.reichweite)} × {e.passung.toLocaleString("de-DE")}</span><b className="bc-t">{Math.round(e.marketability)}</b></div>
      </div>
      <div className="mk-frage">
        <h4>3 · Wie viel davon bekommt das Team?</h4>
        {e.star ? (
          <>
            <div className="mk-zl"><span>Werbesatz des Teams, bei allen gleich</span><b className="bc-t">{e.teamAnteilProzent} %</b></div>
            <div className="mk-zl"><span>Grenze vom Gehalt{e.netzGreift ? " (gedeckelt)" : ""}</span><b className="bc-t">{Math.round(e.netzAnteil * 100)} %</b></div>
            <div className="mk-zl"><span>Moral durch den Satz{satzMoralGrundText(e.satzMoralGewicht, e.satzMoralGruende) ? ` (${satzMoralGrundText(e.satzMoralGewicht, e.satzMoralGruende)})` : ""}</span><b className="bc-t">{moralZahl(e.satzMoral)}</b></div>
          </>
        ) : (
          <>
            <div className="mk-zl"><span>Ausgangswert</span><b className="bc-t">{MARKETING_KONFIG.teamAnteilBasis} %</b></div>
            {e.bausteine.map((b) => (
              <div className="mk-zl" key={b.id}>
                <span>{b.label}: {b.text}</span>
                <b className={`bc-t ${tonKlasse(b.punkte)}`}>{b.punkte === 0 ? "±0" : `${b.punkte > 0 ? "+" : MINUS}${Math.abs(b.punkte).toLocaleString("de-DE")}`}</b>
              </div>
            ))}
            <div className="mk-zl is-su"><span>Team-Anteil{e.teamAnteilRoh !== e.teamAnteilProzent ? ` (rechnerisch ${e.teamAnteilRoh} %, begrenzt auf 15 bis ${e.teamAnteilGrenze} %)` : ""}</span><b className="bc-t">{e.teamAnteilProzent} %</b></div>
          </>
        )}
        {e.star ? (
          <>
            <div className="mk-zl"><span>Star-Stufe aus der Stärke {Math.round(e.star.staerke)} (× Vermarktbarkeit {Math.round(e.marketability)})</span><b className="bc-t">{e.star.stufe.toLocaleString("de-DE", { maximumFractionDigits: 2 })}</b></div>
            <div className="mk-zl"><span>Form der letzten Spieltage (Einsätze und Plätze)</span><b className="bc-t">{Math.round(e.star.form * 100)} %</b></div>
          </>
        ) : null}
        <div className="mk-zl"><span>Werbegeld je Saison</span><b className="bc-t">{C1(e.werbegeld)}</b></div>
        <div className="mk-zl"><span>ans Team{e.netzGreift && !e.star ? ` (Sicherheitsnetz: höchstens ${Math.round(e.netzAnteil * 100)} % des Gehalts)` : ""}</span><b className="bc-t">{C1(e.ansTeam)}</b></div>
        <div className="mk-zl"><span>an {pronomen(z).ihn}: {pronomen(z).sein("e")} Werbeverträge</span><b className="bc-t">{C1(e.anIhn)}</b></div>
        <div className="mk-zl"><span>Moral aus den Werbeverträgen</span><b className="bc-t">{e.moralZuschlag !== 0 ? <><BcMoralGesicht wert={Math.max(0, Math.min(100, (z.moralOhne ?? 50) + e.moralZuschlag))} groesse={16} /> {e.moralZuschlag > 0 ? "+" : MINUS}{Math.abs(e.moralZuschlag)}</> : "±0"}</b></div>
        {e.star ? (
          <p className="mk-klein">Verletzte zählen zur Hälfte. Kasse und Moral werden bei jedem Spieltag zusammen festgehalten{u.vorschau ? " (Vorschau: noch nicht gebucht, die Zahlen rechnen mit dem heutigen Stand)" : ""}; je Spieltag wird ein Zwanzigstel gebucht.</p>
        ) : (
          <p className="mk-klein">Verletzte zählen zur Hälfte. Team-Anteile gelten je Saison und Kaderstand (Moral im Anteil eingefroren{u.vorschau ? "; Vorschau: noch nicht gebucht, die Zahlen rechnen mit dem heutigen Stand" : ""}); je Spieltag wird ein Zwanzigstel gebucht. Der Teamerfolg der Vorsaison gilt für alle Spieler des Teams ({u.erfolg.grund}).</p>
        )}
      </div>
    </div>
  );
}

function KontextVerlauf({ gameState, u }: { gameState: GameState; u: ReturnType<typeof marketingTeamUebersicht> }) {
  const stempel = gueltigerMarketingStempel(gameState);
  const start = FANPROFILE[u.teamId]?.farbeStart ?? ([5, 5, 5, 5] as Fanfarbe);
  const verlauf = stempel?.verlauf?.[u.teamId] ?? [];
  const zeilen: Array<{ seasonId: string; farbe: Fanfarbe; grund: string }> = verlauf.length
    ? verlauf
    : [{ seasonId: gameState.season.id, farbe: u.profil.fanfarbe, grund: verlauf.length === 0 && u.profil.fanfarbe.every((x, i) => x === start[i]) ? "Start" : "heute" }];
  const nr = (id: string) => id.replace(/\D+/g, "") || id;
  return (
    <div className="mk-kb" data-testid="mk-kontext-verlauf">
      <div className="mk-kopf">
        <span className="gk">Farbe der Fans je Saison</span>
        <div className="mk-vl">
          <div className="mk-vh"><span>Saison</span>{FARB_NAMEN.map((n, i) => <b key={n} style={{ color: FARB_VAR[i] }}>{n}</b>)}</div>
          {zeilen.map((r) => (
            <div key={r.seasonId} className="mk-vz">
              <span>S{nr(r.seasonId)}<small>{r.grund}</small></span>
              {r.farbe.map((x, i) => <b key={i} className="bc-t">{z1(x)}</b>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MarketingModern({ gameState, teamId, startKontext = "fan", startSpieler = null, onAktion, kannSchreiben = false, startAnsicht = "kader", onOpenPlayer }: MarketingModernProps) {
  const [kontext, setKontext] = useState<MarketingKontextReiter>(startKontext);
  const [ansicht, setAnsicht] = useState<MarketingAnsicht>(startAnsicht);
  const [wahl, setWahl] = useState<string | null>(startSpieler);
  const aktiv = marketingAktiv(gameState);
  const u = useMemo(() => (teamId ? marketingTeamUebersicht(gameState, teamId) : null), [gameState, teamId]);

  if (!teamId || !u) {
    return (
      <div className="bc fin mk" data-testid="marketing-modern">
        <div className="fin-leer">
          <b>Kein Team gewählt.</b> Das Marketing zeigt immer das eigene Team.
        </div>
      </div>
    );
  }

  const wappen = getStaticTeamLogoUrl(teamId) ?? gameState.teams.find((t) => t.teamId === teamId)?.logoPath ?? null;
  const teamName = gameState.teams.find((t) => t.teamId === teamId)?.name ?? u.profil.name;
  const saisonNr = gameState.season.id.replace(/\D+/g, "") || gameState.season.id;
  const gesicht = u.zeilen.find((z) => z.istGesicht) ?? null;
  const gewaehlt = u.zeilen.find((z) => z.playerId === wahl) ?? gesicht ?? u.zeilen[0] ?? null;
  const waehle = (id: string) => {
    setWahl(id);
    setKontext("spieler");
  };

  return (
    <div className="bc fin mk" data-testid="marketing-modern">
      <SeitenInfo seite="marketing" />
      <BcHero
        wappen={wappen}
        wappenAlt={teamName}
        dachzeile={<>Saison {saisonNr} · Kader · Marketing{u.vorschau ? <> · <b data-testid="marketing-vorschau">Vorschau</b></> : null}</>}
        untertitel={
          <>
            {teamName} · Fanprofil <b>{u.profil.zielgruppe}</b> · <b className="bc-t">{C1(u.spielerAnteile)}</b> an die Spieler
          </>
        }
        mitte={
          <>
            <BcReiter aktiv={ansicht === "kader" && kontext === "fan"} onClick={() => { setAnsicht("kader"); setKontext("fan"); }} eyebrow="Fanprofil" titel="Fans" symbol={<BcIcon name="team" />} wert={vz(Math.round(u.profil.ton * 100) / 100)} wertNote="Ton" />
            <BcReiter aktiv={ansicht === "kader" && kontext === "spieler"} onClick={() => { setAnsicht("kader"); setKontext("spieler"); }} eyebrow="Kasse je Saison" titel="Marketing" symbol={<BcIcon name="karte" />} wert={z1(u.ansKasse)} wertNote="C" />
            <BcReiter aktiv={ansicht === "kader" && kontext === "verlauf"} onClick={() => { setAnsicht("kader"); setKontext("verlauf"); }} eyebrow="Farbe der Fans" titel="Verlauf" symbol={<BcIcon name="krone" />} wert={String(Math.max(1, (gueltigerMarketingStempel(gameState)?.verlauf?.[teamId]?.length ?? 1)))} wertNote={Math.max(1, (gueltigerMarketingStempel(gameState)?.verlauf?.[teamId]?.length ?? 1)) === 1 ? "Saison" : "Saisons"} />
            <BcReiter aktiv={ansicht === "gesicht"} onClick={() => setAnsicht("gesicht")} eyebrow="Wahl" titel="Markenbotschafter" symbol={<BcIcon name="zauber" />} wertNote={werbeklauselAktiv(gameState) ? "" : "ab Saisonwechsel"} />
          </>
        }
        rechts={
          <div className="fin-hr">
            <div className="fin-frist" data-testid="mk-gesicht-kopf">
              <em>Markenbotschafter der Saison</em>
              <strong className="bc-t">
                {gesicht ? (
                  <>
                    <MarketingName id={gesicht.playerId} name={gesicht.name} onOpenPlayer={onOpenPlayer} /> · {Math.round(gesicht.ergebnis.marketability)}
                  </>
                ) : "—"}
              </strong>
            </div>
          </div>
        }
      />
      {ansicht === "gesicht" ? (
        <AushaengeschildAnsicht gameState={gameState} teamId={teamId} onAktion={onAktion} kannSchreiben={kannSchreiben} onOpenPlayer={onOpenPlayer} />
      ) : (
      <div className="fin-work">
        <section className="fin-pan" aria-label="Dein Kader">
          <div className="fin-pk">
            <h2 data-bc-tip="Dein Kader: wer wirbt, und warum? Je Spieler: Auffälligkeit, Passung zu deinen Fans und der Teil davon, der beim Team bleibt.">Dein Kader</h2>
            <span className="fin-sp" />
          </div>
          <div className="fin-kb">
            {!aktiv ? (
              <div className="fin-hinweis" data-testid="mk-nicht-aktiv">
                <span>
                  <b>Marketing gilt in dieser Saison noch nicht.</b> Ein bestehender Spielstand bekommt Werbegeld, Team-Anteil, Teammarke und den Moral-Zuschlag mit dem nächsten Saisonwechsel. Die Tabelle
                  zeigt, was dein Kader bei den heutigen Fans einbrächte; gebucht wird noch nichts.
                </span>
              </div>
            ) : null}
            {u.zeilen.length === 0 ? <div className="fin-leer">Dein Kader ist leer. Ohne Spieler gibt es kein Werbegeld, nur die Teammarke.</div> : (
              <>
                <Karten u={u} grenze={teamAnteilMaxFuer(gameState)}>
                  {werbeKurveFuer(gameState) && aktiv ? <WerbesatzWahl gameState={gameState} teamId={teamId} onAktion={onAktion} kannSchreiben={kannSchreiben} /> : null}
                </Karten>
                <KaderTabelle zeilen={u.zeilen} bremse={u.deckelGreift} gewaehlt={gewaehlt?.playerId ?? null} onWahl={waehle} onOpenPlayer={onOpenPlayer} />
              </>
            )}
          </div>
          <div className="fin-kf">
            <span><i style={{ background: "var(--bc-gold)" }} />Leistung</span>
            <span><i style={{ background: "var(--bc-p1)" }} />Ausstrahlung</span>
            <span><i style={{ background: "var(--bc-p6)" }} />Typ</span>
            <span className="fin-sp" />
            <span>Einheit C je Saison · gebucht je Spieltag als Posten „Marketing“ · Marktwert und Sponsor bleiben unverändert</span>
          </div>
        </section>
        <aside className="fin-pan" aria-label="Kontext">
          <div className="fin-ktabs" role="tablist">
            {(
              [
                ["fan", "Fanprofil"],
                ["spieler", "Spieler"],
                ["verlauf", "Verlauf"],
              ] as Array<[MarketingKontextReiter, string]>
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={kontext === id} className={kontext === id ? "is-an" : ""} onClick={() => setKontext(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="fin-kb">
            {kontext === "fan" ? <KontextFan u={u} /> : null}
            {kontext === "spieler" ? <KontextSpieler z={gewaehlt} u={u} onOpenPlayer={onOpenPlayer} /> : null}
            {kontext === "verlauf" ? <KontextVerlauf gameState={gameState} u={u} /> : null}
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}
