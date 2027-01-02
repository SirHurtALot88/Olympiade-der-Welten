"use client";

/**
 * KASSE UND SPONSORZIEL unter „Das braucht dich“ (27.12.). Keine eigene Rechnung: dieselben Objekte wie die Startseite ohne
 * Kalender (`startseite.neu`), also die Zahlen der Finanzseite und der Sponsorseite.
 */
import { zahlDe } from "@/lib/finance/finanzseite-modell";
import type { StartKasse, StartSponsor } from "@/lib/foundation/startseite-neu";

// Gerundet wie auf der Finanzseite (`zahlDe`), sonst steht dort −2,8 und hier −2,9.
const zahl = (x: number) => zahlDe(x).replace("-", "−");
const coins = (x: number) => `${zahl(x)} C`;

/** Kasse je Spieltag bis Saisonende: gebucht durchgezogen, Hochrechnung gestrichelt, Punkt am tiefsten Stand. */
function Linie({ k, tief }: { k: StartKasse; tief: StartKasse["punkte"][number] }) {
  const werte = k.punkte.map((p) => p.kasse);
  const min = Math.min(0, ...werte);
  const spanne = Math.max(...werte, 1) - min;
  const x = (v: number) => (v / (k.gesamtSpieltage + 1)) * 100;
  const y = (v: number) => 6 + (1 - (v - min) / spanne) * 88;
  const pfad = (liste: StartKasse["punkte"]) => liste.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(2)} ${y(p.kasse).toFixed(2)}`).join(" ");
  const offen = k.punkte.findIndex((p) => !p.gebucht);
  const ist = offen < 0 ? k.punkte : k.punkte.slice(0, Math.max(1, offen));
  const prognose = offen < 0 ? [] : k.punkte.slice(Math.max(0, offen - 1));
  return (
    <div className="skal-linie-feld">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2="100" y1={y(0)} y2={y(0)} className="skal-nulllinie" />
        {prognose.length > 1 ? <path d={pfad(prognose)} className="skal-prognose" /> : null}
        <path d={pfad(ist)} className="skal-ist" />
      </svg>
      <span className="skal-null" style={{ top: `${y(0)}%` }}>0</span>
      <i className={tief.kasse < 0 ? "is-minus" : ""} style={{ left: `${x(tief.x)}%`, top: `${y(tief.kasse)}%` }} />
    </div>
  );
}

function Kasse({ k, onOeffnen }: { k: StartKasse; onOeffnen: () => void }) {
  // „Ab heute“, dieselbe Regel wie auf der Finanzseite: der letzte gebuchte Stand zaehlt mit, die Vergangenheit nicht.
  const offen = k.punkte.findIndex((p) => !p.gebucht);
  const abHeute = offen < 0 ? k.punkte.slice(-1) : k.punkte.slice(Math.max(0, offen - 1));
  const tief = abHeute.reduce((a, b) => (b.kasse < a.kasse ? b : a));
  const wann = tief.x > k.gesamtSpieltage ? "am Saisonende" : tief.gebucht || tief.x <= 0 ? "heute" : `an Spieltag ${tief.x}`;
  return (
    <button type="button" className="skal-tafel skal-geld" data-testid="start-kasse" onClick={onOeffnen}>
      <header>
        <h2>Kasse</h2>
        <small>bis Saisonende</small>
      </header>
      <Linie k={k} tief={tief} />
      <p className="skal-zwei">
        <span>
          <small>Tiefster Stand, {wann}</small>
          <b className={tief.kasse < 0 ? "is-schlecht" : ""}>{coins(tief.kasse)}</b>
        </span>
        <span>
          <small>Saisonende</small>
          <b className={k.ende < 0 ? "is-schlecht" : ""}>{coins(k.ende)}</b>
        </span>
      </p>
    </button>
  );
}

function Sponsor({ sp, leer, onOeffnen }: { sp: StartSponsor | null; leer: string; onOeffnen: () => void }) {
  const platz = sp?.platzZiel && sp.stand != null && sp.ziel != null ? { stand: sp.stand, ziel: sp.ziel } : null;
  const fehlt = platz ? platz.stand - platz.ziel : null;
  const chip = !sp
    ? null
    : fehlt != null
      ? fehlt <= 0
        ? "Ziel erreicht"
        : fehlt === 1
          ? "ein Platz fehlt"
          : `${fehlt} Plätze fehlen`
      : sp.erfuellung != null
        ? `${Math.round(sp.erfuellung * 100)} % erreicht`
        : null;
  const erreicht = fehlt != null ? fehlt <= 0 : (sp?.erfuellung ?? 0) >= 1;
  return (
    <button type="button" className="skal-tafel skal-geld" data-testid="start-sponsorziel" onClick={onOeffnen}>
      <header>
        <h2>Sponsorziel</h2>
        {sp ? <small>{sp.marke}</small> : null}
      </header>
      {!sp ? (
        <p className="skal-still">{leer}</p>
      ) : (
        <>
          <p className="skal-aufgabe">{sp.aufgabe ?? "Kein Sonderziel in diesem Vertrag."}</p>
          {sp.erfuellung != null ? (
            <div className={`skal-fortschritt${erreicht ? " is-voll" : ""}`}>
              <i style={{ width: `${Math.min(100, sp.erfuellung * 100)}%` }} />
            </div>
          ) : null}
          <p className="skal-zwei">
            <span>
              <small>{platz ? `Heute Platz ${platz.stand}, Ziel ${platz.ziel}` : "Stand heute"}</small>
              <b className={chip == null ? "" : erreicht ? "is-gut" : "is-offen"}>{chip ?? sp.standSatz ?? "noch offen"}</b>
            </span>
            {sp.bringtBis != null ? (
              <span>
                <small>Bringt bis zu</small>
                <b>+{coins(sp.bringtBis)}</b>
              </span>
            ) : null}
          </p>
        </>
      )}
    </button>
  );
}

export default function GeldKacheln({
  kasse,
  sponsor,
  sponsorNachDraft,
  onKasse,
  onSponsor,
}: {
  kasse: StartKasse | null;
  sponsor: StartSponsor | null;
  sponsorNachDraft: boolean;
  onKasse: () => void;
  onSponsor: () => void;
}) {
  return (
    <div className="skal-geldreihe">
      {kasse ? <Kasse k={kasse} onOeffnen={onKasse} /> : null}
      <Sponsor sp={sponsor} leer={sponsorNachDraft ? "Die Sponsoren melden sich nach dem Draft." : "Noch kein Sponsorvertrag."} onOeffnen={onSponsor} />
    </div>
  );
}
