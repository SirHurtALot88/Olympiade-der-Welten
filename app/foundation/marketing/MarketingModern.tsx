"use client";

/**
 * MARKETING im Broadcast-Stil (22.11., docs/design/marketing-22-11.md). Seit 22.12. vier volle Ansichten (Fans, Marketing, Verlauf,
 * Markenbotschafter; docs/design/marketing-preisgeld-konzept-21-12.md, Mockup public/mockups/marketing-preisgeld-21-12.html).
 * Neu gebaut, nicht in eine alte Seite eingehaengt. NUR der eigene Kader (Chris: „im Marketing brauch ich nur meine eigenen Spieler und
 * wie die sich warum und wie aufs Marketing auswirken“): je Spieler die Zerlegung in drei Schritten, Reichweite, Passung zu den Fans,
 * Team-Anteil. Alle Zahlen kommen aus `marketingTeamUebersicht` (dieselbe Funktion, die die Buchung je Spieltag und die GuV lesen):
 * gezeigt = gebucht. Je Manager getrennt: die Seite liest nur das aktive Team (`activeManagerTeamId`).
 * Fremde Spieler gibt es hier nicht; ihre Marketability steht als Spalte im Transfermarkt (mit Scouting-Nebel).
 */

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { pronomen } from "@/lib/text/pronomen";
import { BcHero, BcIcon, BcMoralGesicht, BcReiter, TeamLink } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { hoereAufSeitenReiter } from "@/lib/foundation/seiten-reiter-anfrage";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { FARB_NAMEN, FANPROFILE, KLASSEN_FARBE, type Fanfarbe } from "@/lib/marketing/marketing-daten";
import { gewaehltesAushaengeschild } from "@/lib/marketing/marketing-kontext";
import { buildMoraleLookupIndex } from "@/lib/morale/player-morale-service";
import { getLeagueOf } from "@/lib/season/league-split";
import { gueltigerMarketingStempel, marketingAktiv } from "@/lib/marketing/marketing-regel";
import { MARKETING_KONFIG, WERBE_STAR, satzMoralGrundText } from "@/lib/marketing/marketing-modell";
import { marketingTeamUebersicht, type MarketingKaderZeile, type MarketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { teamAnteilMaxFuer, werbeKurveFuer, werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import WerbesatzWahl from "./WerbesatzWahl";
import AushaengeschildAnsicht from "./AushaengeschildAnsicht";
import AktionAnsicht from "./AktionAnsicht";
import { aktionsLage } from "@/lib/marketing/marketing-aktionen";
import MarketingFans from "./MarketingFans";
import { C1, FARB_VAR, MINUS, Marke, ganz, tonKlasse, tonWort, vz, z1 } from "./marketing-bausteine";

import "@/app/foundation/finances/finanzen-modern.css";
import "./marketing-modern.css";
import { MarketingName } from "@/app/foundation/marketing/MarketingName";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type MarketingAnsicht = "aktion" | "fans" | "marketing" | "verlauf" | "botschafter";

export type MarketingModernProps = {
  gameState: GameState;
  /** Das aktive Team des Managers (`activeManagerTeamId`); nie ein fremdes. */
  teamId: string | null;
  /** Ansicht beim Oeffnen (Tests, Aufnahmen). */
  startAnsicht?: MarketingAnsicht;
  /** Vorgewaehlter Spieler (Tests, Aufnahmen). */
  startSpieler?: string | null;
  /** Aushaengeschild waehlen (`POST /api/marketing`); ohne Funktion nur lesen. */
  onAktion?: MarketingAktionFn;
  /** Darf der Aufrufer fuer dieses Team schreiben (eigener Manager)? */
  kannSchreiben?: boolean;
  /** Klick auf einen Spielernamen. */
  onOpenPlayer?: (playerId: string) => void;
};

/** pp: Beitrag als ganze Prozentpunkte: +12 / −7 / ±0. */
function pp(v: number): string {
  const r = Math.round(v * 100);
  return `${r > 0 ? "+" : r < 0 ? MINUS : "±"}${Math.abs(r)}`;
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
  const grund = satzMoralGrundText(e.satzMoralGewicht, e.satzMoralGruende);
  const marken = (
    <>
      {e.netzGreift ? <Marke text="GEDECKELT" /> : null} {bremse && e.ansTeam > 0 ? <Marke text="TEAMBREMSE" /> : null}
    </>
  );
  // Genau zwei Zeilen, damit der Kader ohne Rollen steht; die Wesenszuege dahinter nennen Tipp und „Spieler im Detail“.
  return (
    <div className="mk-aq mk-satzzelle" title={grund ?? undefined}>
      <div className="mk-aqt">
        <b className="bc-t">{e.teamAnteilProzent} %</b>
        <small>
          Grenze {Math.round(e.netzAnteil * 100)} % · Moral {moralZahl(e.satzMoral)}
          <br />
          {grund ? grund.split(":")[0] : null} {marken}
        </small>
      </div>
    </div>
  );
}

function AnteilZelle({ z, bremse }: { z: MarketingKaderZeile; bremse: boolean }) {
  const e = z.ergebnis;
  if (e.star) return <SatzZelle z={z} bremse={bremse} />;
  const gruende = e.bausteine.filter((b) => b.punkte !== 0).sort((a, b) => Math.abs(b.punkte) - Math.abs(a.punkte));
  const haupt = gruende[0];
  const kurz = (b: (typeof gruende)[number]) => `${b.label} ${b.punkte > 0 ? "+" : MINUS}${Math.abs(b.punkte).toLocaleString("de-DE")}`;
  return (
    <div className="mk-aq" title={gruende.map((b) => `${kurz(b)}: ${b.text}`).join("\n")}>
      <div className="mk-balken">
        <i style={{ width: `${e.teamAnteilProzent}%` }} />
      </div>
      <div className="mk-aqt">
        <b className="bc-t">{e.teamAnteilProzent} %</b>
        <small>{haupt ? kurz(haupt) : "Standard"}</small>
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
              <span className="mk-nz">
                <b><MarketingName id={z.playerId} name={z.name} onOpenPlayer={onOpenPlayer} /></b>
                {z.istGesicht ? <Marke text="BOTSCHAFTER" art="neu" /> : null}
                {z.ergebnis.verletztHalb ? <Marke text="VERLETZT" art="ne" /> : null}
              </span>
              <small>
                <i className="mk-kl" />
                <KlassenFarbTag className={z.className} mitAchse={false} /> · {z.race}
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

function Kasten({ titel, wert, unten, art, tipp }: { titel: string; wert: string; unten: string; art?: "grau" | "ziel"; tipp?: string }) {
  return (
    <div className={`mk-fk${art ? ` is-${art}` : ""}`} data-bc-tip={tipp}>
      <em>{titel}</em>
      <b className="bc-t">{wert}</b>
      <span>{unten}</span>
    </div>
  );
}

/** Die Rechenzeile „Wohin das Werbegeld geht“: Werbegeld, davon an die Spieler, Team-Anteile plus Teammarke mal Weltlage gleich Kasse. */
function Geldfluss({ u, spieltage, grenze, liga, children }: { u: MarketingTeamUebersicht; spieltage: number; grenze: number; liga: { name: string; rang: number; von: number } | null; children?: ReactNode }) {
  const star = Boolean(u.zeilen[0]?.ergebnis.star);
  const satz = u.zeilen[0]?.ergebnis.teamAnteilProzent ?? 0;
  const satzText = u.mittlererAnteilProzent === satz ? `Satz ${satz} % bei allen` : `Satz ${satz} %, wirksam ${u.mittlererAnteilProzent} %`;
  const teamAnteilTipp = star
    ? `Team-Anteil: der Werbesatz des Teams, bei jedem Spieler gleich. Je Spieler höchstens die Grenze vom Gehalt (15 / 20 / 24 % je Satz, mal Form, nie über 25 %). Über ${Math.round(WERBE_STAR.teamBremseAnteil * 100)} % der Gehaltssumme zählt jeder weitere C nur halb.`
    : `Team-Anteil: dynamisch. Ausgangswert ${MARKETING_KONFIG.teamAnteilBasis} % · Persönlichkeit ±20 · Klausel · Laufzeit ±10 · ±5 · Moral · Markenbotschafter ±5 · +8 · Grenzen: 15 bis ${grenze} % · Sicherheitsnetz 22 / 25 / 28 % vom Gehalt (je Klausel) · Deckel ${MARKETING_KONFIG.teamAnteileDeckel} C je Team. Teamerfolg der Vorsaison: ${vz(u.erfolg.punkte)} (${u.erfolg.grund}).`;
  const vorFaktor = u.teammarke + u.teamAnteile;
  const faktor = vorFaktor > 0 ? u.ansKasse / vorFaktor : 1;
  const bringen = u.zeilen.filter((z) => z.ergebnis.werbegeld >= 0.05).length;
  return (
    <section className="fin-pan mk-fluss" aria-label="Wohin das Werbegeld geht">
      <div className="fin-pk">
        <h2>Wohin das Werbegeld geht</h2>
        {children}
        <span className="fin-sp" />
        <span className="fin-hin">Je Saison · gebucht je Spieltag als Posten „Marketing“</span>
      </div>
      <div className="mk-fluss-zeile">
        <Kasten titel="Werbegeld im Kader" wert={C1(u.werbegeld)} unten={`${bringen} von ${u.zeilen.length} Spielern bringen etwas`} />
        <span className="mk-op" aria-hidden="true">→</span>
        <Kasten titel="An die Spieler" wert={C1(u.spielerAnteile)} unten="hebt ihre Moral, nicht die Kasse" art="grau" />
        <span className="mk-op" aria-hidden="true">·</span>
        <Kasten
          titel="Team-Anteile"
          wert={C1(u.teamAnteile)}
          unten={star ? (u.deckelGreift ? `${satzText} · Bremse greift` : satzText) : u.deckelGreift ? `Deckel ${MARKETING_KONFIG.teamAnteileDeckel} C greift` : `im Mittel ${u.mittlererAnteilProzent} % vom Werbegeld`}
          tipp={teamAnteilTipp}
        />
        <span className="mk-op" aria-hidden="true">+</span>
        <Kasten titel="Teammarke" wert={C1(u.teammarke)} unten={u.teammarkeNachFans ? "Sockel nach Fans und Beliebtheit" : "fester Sockel nach Budget-Rang"} />
        <span className="mk-op" aria-hidden="true">×</span>
        <Kasten
          titel="Weltlage"
          wert={faktor.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          unten="Einnahmen-Faktor der Saison"
          tipp="Teammarke plus Team-Anteile, mit dem Einnahmen-Faktor der Saison malgenommen (Weltlage)."
        />
        <span className="mk-op" aria-hidden="true">=</span>
        <Kasten titel="In deiner Kasse" wert={C1(u.ansKasse)} unten={`${(u.ansKasse / spieltage).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C je Spieltag`} art="ziel" />
        {liga ? <Kasten titel={liga.name} wert={`Platz ${liga.rang} von ${liga.von}`} unten="beim Werbegeld im Kader" /> : null}
      </div>
    </section>
  );
}

function KontextSpieler({ z, u, onOpenPlayer }: { z: MarketingKaderZeile | null; u: MarketingTeamUebersicht; onOpenPlayer?: (playerId: string) => void }) {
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
        {Math.round(e.schub) !== 0 ? <div className="mk-zl"><span>Schub durch Aktionen</span><b className="bc-t">{Math.round(e.schub)}</b></div> : null}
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
        <h4 data-bc-tip={e.star ? `Verletzte zählen zur Hälfte. Kasse und Moral werden bei jedem Spieltag zusammen festgehalten${u.vorschau ? " (Vorschau: noch nicht gebucht, die Zahlen rechnen mit dem heutigen Stand)" : ""}; je Spieltag wird ein Zwanzigstel gebucht.` : `Verletzte zählen zur Hälfte. Team-Anteile gelten je Saison und Kaderstand (Moral im Anteil eingefroren${u.vorschau ? "; Vorschau: noch nicht gebucht, die Zahlen rechnen mit dem heutigen Stand" : ""}); je Spieltag wird ein Zwanzigstel gebucht. Der Teamerfolg der Vorsaison gilt für alle Spieler des Teams (${u.erfolg.grund}).`}>3 · Wie viel davon bekommt das Team?</h4>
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
      </div>
    </div>
  );
}

function KontextVerlauf({ gameState, u }: { gameState: GameState; u: MarketingTeamUebersicht }) {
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

export default function MarketingModern({ gameState, teamId, startAnsicht, startSpieler = null, onAktion, kannSchreiben = false, onOpenPlayer }: MarketingModernProps) {
  const lage = useMemo(() => (teamId ? aktionsLage(gameState, teamId) : null), [gameState, teamId]);
  // „Aktion“ ist der Standard, solange in diesem Abschnitt noch nichts gewählt ist; der Schlüssel je Abschnitt holt ihn nach vorn.
  const [ansichtRoh, setAnsicht] = useSeitenStand<MarketingAnsicht>(
    lage ? `marketing:ansicht:${gameState.season.id}:${lage.block}` : "marketing:ansicht",
    startAnsicht ?? (lage?.offen ? "aktion" : "fans"),
  );
  const ansicht: MarketingAnsicht = ansichtRoh === "aktion" && !lage ? "fans" : ansichtRoh;
  useEffect(() => hoereAufSeitenReiter("marketing", setAnsicht), [setAnsicht]);
  const [wahl, setWahl] = useState<string | null>(startSpieler);
  const aktiv = marketingAktiv(gameState);
  const u = useMemo(() => (teamId ? marketingTeamUebersicht(gameState, teamId) : null), [gameState, teamId]);
  const liga = useMemo(() => {
    if (!teamId || !u || ansicht !== "marketing") return null;
    const meine = getLeagueOf(gameState, teamId);
    const index = buildMoraleLookupIndex(gameState);
    const werte = gameState.teams
      .filter((t) => meine == null || getLeagueOf(gameState, t.teamId) === meine)
      .map((t) => marketingTeamUebersicht(gameState, t.teamId, index).werbegeld);
    return {
      name: meine === "liga1" ? "Liga 1" : meine === "liga2" ? "Liga 2" : "Liga",
      rang: werte.filter((w) => w > u.werbegeld + 1e-9).length + 1,
      von: werte.length,
    };
  }, [gameState, teamId, u, ansicht]);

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
  const spieltage = Math.max(1, gameState.season.matchdayIds?.length ?? 20);
  const gesicht = u.zeilen.find((z) => z.istGesicht) ?? null;
  const wahlArt = gewaehltesAushaengeschild(gameState, teamId)?.von === "mensch" ? "steht bis Saisonende" : "KI-Wahl";
  const gewaehlt = u.zeilen.find((z) => z.playerId === wahl) ?? gesicht ?? u.zeilen[0] ?? null;
  const arenaAn = arenaAktiv(gameState);
  const stand = arenaAn ? holeArenaStand(gameState, teamId) : null;
  const fanDelta = stand ? Math.round(stand.fanbasis) - Math.round(stand.fanStart ?? stand.fanbasis) : 0;
  const saisonen = Math.max(1, gueltigerMarketingStempel(gameState)?.verlauf?.[teamId]?.length ?? 1);

  return (
    <div className="bc fin mk" data-testid="marketing-modern">
      <SeitenInfo seite="marketing" />
      <BcHero
        wappen={wappen}
        wappenAlt={teamName}
        dachzeile={<>Saison {saisonNr} · Kader · Marketing{u.vorschau ? <> · <b data-testid="marketing-vorschau">Vorschau</b></> : null}</>}
        untertitel={
          <>
            <TeamLink id={teamId}>{teamName}</TeamLink> · Fans: <b>{u.profil.zielgruppe}</b>
          </>
        }
        mitte={
          <>
            {lage ? (
              <BcReiter testId="mk-reiter-aktion" aktiv={ansicht === "aktion"} onClick={() => setAnsicht("aktion")} eyebrow={`Bis Spieltag ${lage.bis}`} titel="Aktion" symbol={<BcIcon name="blitz" />} wertNote={lage.gewaehlt ? "gewählt" : lage.offen ? "offen" : ""} />
            ) : null}
            <BcReiter testId="mk-reiter-fans" aktiv={ansicht === "fans"} onClick={() => setAnsicht("fans")} eyebrow={stand ? "Fanbasis" : "Fanprofil"} titel="Fans" symbol={<BcIcon name="team" />} wert={stand ? ganz(stand.fanbasis) : undefined} wertNote={stand ? `${vz(fanDelta)} seit Start` : undefined} />
            <BcReiter testId="mk-reiter-marketing" aktiv={ansicht === "marketing"} onClick={() => setAnsicht("marketing")} eyebrow="Kasse je Saison" titel="Marketing" symbol={<BcIcon name="karte" />} wert={z1(u.ansKasse)} wertNote="C" />
            <BcReiter testId="mk-reiter-verlauf" aktiv={ansicht === "verlauf"} onClick={() => setAnsicht("verlauf")} eyebrow="Geschichte" titel="Verlauf" symbol={<BcIcon name="krone" />} wert={String(saisonen)} wertNote={saisonen === 1 ? "Saison" : "Saisons"} />
            <BcReiter testId="mk-gesicht-kopf" aktiv={ansicht === "botschafter"} onClick={() => setAnsicht("botschafter")} eyebrow={gesicht ? `${gesicht.name} · ${wahlArt}` : "Wahl"} titel="Markenbotschafter" symbol={<BcIcon name="zauber" />} wertNote={werbeklauselAktiv(gameState) ? "" : "ab Saisonwechsel"} />
          </>
        }
        rechts={
          stand ? (
            <div className="fin-hr">
              <div className="fin-frist" data-testid="mk-stimmung-kopf">
                <em>Stimmung</em>
                <strong className="bc-t">{Math.round(stand.stimmung)} <small>von 100</small></strong>
              </div>
            </div>
          ) : undefined
        }
      />
      {!aktiv && ansicht !== "botschafter" ? (
        <div className="fin-hinweis mk-hinweis" data-testid="mk-nicht-aktiv">
          <span>
            <b>Marketing gilt in dieser Saison noch nicht.</b> Ein bestehender Spielstand bekommt Werbegeld, Team-Anteil, Teammarke und den Moral-Zuschlag mit dem nächsten Saisonwechsel. Die Zahlen zeigen, was dein
            Kader bei den heutigen Fans einbrächte; gebucht wird noch nichts.
          </span>
        </div>
      ) : null}
      {ansicht === "aktion" && lage ? (
        <AktionAnsicht gameState={gameState} teamId={teamId} onAktion={onAktion} kannSchreiben={kannSchreiben} onOpenPlayer={onOpenPlayer} />
      ) : null}
      {ansicht === "fans" ? <MarketingFans gameState={gameState} teamId={teamId} u={u} /> : null}
      {ansicht === "marketing" ? (
        <div className="fin-work mk-werbung" data-testid="mk-marketing">
          <Geldfluss u={u} spieltage={spieltage} grenze={teamAnteilMaxFuer(gameState)} liga={liga}>
            {werbeKurveFuer(gameState) && aktiv ? <WerbesatzWahl gameState={gameState} teamId={teamId} onAktion={onAktion} kannSchreiben={kannSchreiben} /> : null}
          </Geldfluss>
          <section className="fin-pan mk-kaderpan" aria-label="Dein Kader">
            <div className="fin-pk">
              <h2 data-bc-tip="Je Spieler: Auffälligkeit, Passung zu deinen Fans und der Teil davon, der beim Team bleibt.">Dein Kader: wer wirbt, und warum?</h2>
              <span className="fin-sp" />
              <span className="fin-hin">Zeile anklicken · Spalten sortieren</span>
            </div>
            <div className="fin-kb">
              {u.zeilen.length === 0 ? (
                <div className="fin-leer">Dein Kader ist leer. Ohne Spieler gibt es kein Werbegeld, nur die Teammarke.</div>
              ) : (
                <KaderTabelle zeilen={u.zeilen} bremse={u.deckelGreift} gewaehlt={gewaehlt?.playerId ?? null} onWahl={setWahl} onOpenPlayer={onOpenPlayer} />
              )}
            </div>
            <div className="fin-kf">
              <span><i style={{ background: "var(--bc-gold)" }} />Leistung</span>
              <span><i style={{ background: "var(--bc-p1)" }} />Ausstrahlung</span>
              <span><i style={{ background: "var(--bc-p6)" }} />Typ</span>
              <span className="fin-sp" />
              <span>Einheit C je Saison · Marktwert und Sponsor bleiben unverändert</span>
            </div>
          </section>
          <aside className="fin-pan mk-detail" aria-label="Spieler im Detail">
            <div className="fin-pk">
              <h2>Spieler im Detail</h2>
              <span className="fin-sp" />
              <span className="fin-hin">Drei Fragen</span>
            </div>
            <div className="fin-kb">
              <KontextSpieler z={gewaehlt} u={u} onOpenPlayer={onOpenPlayer} />
            </div>
          </aside>
        </div>
      ) : null}
      {ansicht === "verlauf" ? (
        <div className="fin-work mk-verlauf" data-testid="mk-verlauf">
          <section className="fin-pan" aria-label="Verlauf">
            <div className="fin-pk">
              <h2>Farbe der Fans je Saison</h2>
            </div>
            <div className="fin-kb">
              <KontextVerlauf gameState={gameState} u={u} />
            </div>
          </section>
        </div>
      ) : null}
      {ansicht === "botschafter" ? (
        <AushaengeschildAnsicht gameState={gameState} teamId={teamId} onAktion={onAktion} kannSchreiben={kannSchreiben} onOpenPlayer={onOpenPlayer} />
      ) : null}
    </div>
  );
}
