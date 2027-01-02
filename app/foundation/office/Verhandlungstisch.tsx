"use client";

/**
 * VERHANDLUNGSTISCH (24.12., Chris: „ja genau so!“). Vorlage: public/mockups/verhandlungstisch-24-12.html (Fassung mit zwei Fällen), Regeltext
 * docs/regeln/verhandlungstisch.md. Links „Du kannst geben“, Mitte der Tisch mit Waage, rechts „Er kann geben“: Schritt 2 des Budget-Gesprächs
 * und das Gespräch in der Saison (`SaisonTisch.tsx`). Die Seite rechnet nichts selbst: das `TischWerk` kommt aus `lib/finance/verhandlungstisch(-saison).ts`
 * (dieselben Funktionen wie auf dem Server).
 */

import { useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcIcon, TeamLink } from "@/components/foundation/broadcast";
import type { TischGruppe, TischPunkt } from "@/lib/finance/verhandlungstisch-punkte";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";

import "./verhandlungstisch.css";

/** Zeichen je Gruppe (24er-Raster, Strich). */
const ZEICHEN: Record<TischGruppe, ReactNode> = {
  Erfolg: <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8M18 2H6v7a6 6 0 0 0 12 0V2Z" />,
  Geld: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M18.1 10.4A6 6 0 1 1 10.3 18M7 6h1v4M16.7 13.9l.7.7-2.8 2.8" />
    </>
  ),
  Bauen: <path d="m15 12-8.4 8.4a2.1 2.1 0 1 1-3-3L12 9M17.6 15 22 10.6l-6.9-6.9-4.4 4.4 2.7 2.7M14 4.7 11.3 7.4" />,
  Kader: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21c0-3.9 3.1-6 7-6s7 2.1 7 6M16 4.3a4 4 0 0 1 0 7.4M22 21c0-3-1.8-5-4.5-5.7" />
    </>
  ),
  Vertrauen: <path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6l-8-3ZM8.5 12l2.5 2.5 4.5-4.5" />,
  Freiheit: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.8 12.2 8.7-8.7M16 7l3 3M13.5 9.5l2.5 2.5" />
    </>
  ),
};

const vz = (v: number, n = 1) => (Math.abs(v) < 10 ** -n / 2 ? `±${(0).toFixed(n).replace(".", ",")}` : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(n).replace(".", ",")}`);
const liste = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} und ${a[a.length - 1]}`);
const gross = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

export type TischKachel = { name: string; wert: string; klein: string; art?: "plus" | "minus" | "" };

/** Je Punkt die gewählte Stufe (Index). */
export type WahlAllgemein = Record<string, number | undefined>;

/** Was die Seite vom Tisch wissen muss: die Punkte und wie gerechnet wird. */
export type TischWerk = {
  charakter: "antreiber" | "kaufmann" | "kassenwart";
  gib: Array<TischPunkt<string>>;
  nimm: Array<TischPunkt<string>>;
  vertrauen: number | null;
  sperre: string | null;
  bereinige: (wahl: WahlAllgemein) => WahlAllgemein;
  gesperrt: (wahl: WahlAllgemein) => Set<string>;
  rechne: (wahl: WahlAllgemein) => { netto: number; urteil: "zustimmung" | "gegenangebot" | "ablehnung" };
  brauche: (wahl: WahlAllgemein) => { wahl: WahlAllgemein; neu: string[] } | null;
  gibst: (wahl: WahlAllgemein) => { wahl: WahlAllgemein; neu: string[] } | null;
  /** In der Saison braucht es eine Bitte: nur Zusagen abgeben kostet kein Gespräch. */
  brauchtBitte?: boolean;
};

export type VerhandlungstischProps = {
  werk: TischWerk;
  wahl: WahlAllgemein;
  onWahl: (wahl: WahlAllgemein) => void;
  wappen: string | null;
  teamId?: string | null;
  teamName: string;
  manager: string;
  portraet: string;
  typName: string;
  typSatz: string;
  /** Seine Eröffnung bei leerem Tisch. */
  eroeffnung: string;
  /** Urteil bei leerem Tisch: vor dem Draft liegt sein Vorschlag da, in der Saison noch nichts. */
  leerWort?: string;
  kacheln: TischKachel[];
  vertrauenKachel: { gut: number; schlecht: number };
  /** Zurück zur Lage (nur vor dem Draft). */
  onLage?: () => void;
  /** „Vorstandsforderungen ohne Änderung akzeptieren“: immer sichtbar. */
  onOhneAenderung: () => void;
  onAbschliessen: (wahl: WahlAllgemein) => void;
  darf: boolean;
  meldung: string | null;
};

export function Verhandlungstisch(props: VerhandlungstischProps) {
  const { werk, onWahl, wappen, teamId, teamName, manager, portraet, typName, typSatz, eroeffnung, kacheln, vertrauenKachel, onLage, onOhneAenderung, onAbschliessen, darf, meldung, leerWort = "Sein Vorschlag" } = props;
  const [antwort, setAntwort] = useState<{ text: string; fuer: string } | null>(null);
  const [neu, setNeu] = useState<string[]>([]);
  const wahl = werk.bereinige(props.wahl);
  const waage = werk.rechne(wahl);
  const gesperrt = werk.gesperrt(wahl);
  const gebe = werk.gibst(wahl);
  const sc = werk.charakter === "antreiber";
  const km = werk.charakter === "kaufmann";
  const punkte = [...werk.gib, ...werk.nimm];
  const finde = (id: string) => punkte.find((p) => p.id === id)!;
  const liegtEtwas = Object.keys(wahl).length > 0;

  const aendere = (naechste: WahlAllgemein, neue: string[] = [], satz: string | null = null) => {
    setNeu(neue);
    setAntwort(satz ? { text: satz, fuer: JSON.stringify(naechste) } : null);
    onWahl(naechste);
  };
  const ohne = (id: string) => {
    const n = { ...wahl };
    delete n[id];
    return n;
  };
  /** Der Punkt mit dieser Stufe, oder null, wenn er so nicht auf den Tisch passt. */
  const mit = (id: string, i: number): WahlAllgemein | null => {
    const n = { ...wahl, [id]: i };
    const sauber = werk.bereinige(n);
    return sauber[id] === i && Object.keys(sauber).length === Object.keys(n).length ? n : null;
  };
  const dazu = (p: TischPunkt<string>) => {
    if (wahl[p.id] != null) return aendere(ohne(p.id));
    for (let i = 0; i < p.stufen.length; i += 1) {
      const n = mit(p.id, i);
      if (n) return aendere(n);
    }
  };

  const brauche = () => {
    const z = werk.brauche(wahl);
    if (!z) {
      setNeu([]);
      setAntwort({ text: "„Dafür reicht nichts, was Sie haben.“", fuer: JSON.stringify(wahl) });
      return;
    }
    aendere(z.wahl, z.neu, `„Geben Sie mir ${liste(z.neu.map((id) => finde(id).stufen[z.wahl[id]!]!.kurz))}, dann steht es.“`);
  };
  const gibst = () => {
    if (gebe) aendere(gebe.wahl, gebe.neu, `„Dafür bekommen Sie ${finde(gebe.neu[0]!).stufen[gebe.wahl[gebe.neu[0]!]!]!.kurz}.“`);
  };

  const gibt = werk.gib.filter((p) => wahl[p.id] != null);
  const nimmt = werk.nimm.filter((p) => wahl[p.id] != null);
  const rede = (() => {
    if (werk.sperre) return werk.sperre;
    if (antwort && antwort.fuer === JSON.stringify(wahl)) return antwort.text;
    if (!liegtEtwas) return eroeffnung;
    if (waage.urteil === "zustimmung") {
      if (nimmt.length === 0) return sc ? "„Das höre ich gern. Und was wollen Sie dafür?“" : km ? "„Gern. Und was wollen Sie dafür?“" : "„Vernünftig. Und was soll mich das kosten?“";
      if (gibt.length === 0) return "„Meinetwegen. Dafür brauche ich nichts.“";
      return `„${gross(gibt[0]!.stufen[wahl[gibt[0]!.id]!]!.kurz)}? ${sc ? "So redet ein Gewinner. Einverstanden" : km ? "Das rechnet sich. Einverstanden" : "Das kann ich verantworten"}.“`;
    }
    if (waage.urteil === "gegenangebot") return sc ? "„Klingt gut. Aber da fehlt mir noch etwas.“" : km ? "„Die Rechnung geht noch nicht auf.“" : "„Das ist mir noch zu teuer.“";
    return sc ? "„Sie wollen viel und versprechen wenig.“" : km ? "„Das ist ein schlechtes Geschäft.“" : "„So nicht. Das ist unser ganzes Polster.“";
  })();
  const klasse = waage.urteil === "zustimmung" ? "zusage" : waage.urteil === "gegenangebot" ? "gegen" : "nein";
  const wort = !liegtEtwas && !werk.sperre ? leerWort : waage.urteil === "zustimmung" ? "Einverstanden" : waage.urteil === "gegenangebot" ? "Noch nicht" : "Ablehnung";
  const pos = Math.max(6, Math.min(94, 50 + waage.netto * 2));

  const vorrat = (alle: Array<TischPunkt<string>>) => {
    const gruppen = [...new Set(alle.map((p) => p.gruppe))];
    return gruppen.map((gr) => (
      <div className="grp" key={gr}>
        <div className="gr">
          <svg viewBox="0 0 24 24" aria-hidden="true">{ZEICHEN[gr]}</svg>
          {gr}
        </div>
        {alle
          .filter((p) => p.gruppe === gr)
          .map((p) => {
            const drin = wahl[p.id] != null;
            const zu = p.zu ?? (!drin && gesperrt.has(p.id) ? "Passt nicht zu dem, was auf dem Tisch liegt." : null);
            return (
              <button type="button" key={p.id} className={`iz${drin ? " drin" : ""}${zu ? " zu" : ""}`} aria-disabled={zu ? true : undefined} title={zu ?? p.stufen[0]?.folge} onClick={() => (zu ? undefined : dazu(p))} data-testid={`vt-punkt-${p.id}`}>
                <i>{drin ? "✓" : zu ? "–" : "+"}</i>
                <b>{p.titel}</b>
                <em>{!p.zu && zu ? "passt nicht" : p.hinweis}</em>
              </button>
            );
          })}
      </div>
    ));
  };
  const seite = (kopf: string, alle: Array<TischPunkt<string>>, wer: ReactNode) => (
    <section className="pan" aria-label={kopf}>
      <div className="pk">
        <h2>{kopf}</h2>
        <span className="sp" />
        <span className="hin">{alle.filter((p) => !p.zu).length} von {alle.length} möglich</span>
      </div>
      <div className="kb">
        <div className="wer">{wer}</div>
        <div className="vorrat">{vorrat(alle)}</div>
      </div>
    </section>
  );
  const spalte = (kopf: string, drin: Array<TischPunkt<string>>, leer: string) => (
    <div className="ablage">
      <h3>{kopf}</h3>
      {drin.map((p) => {
        const i = wahl[p.id]!;
        const s = p.stufen[i]!;
        const kleiner = i > 0 ? mit(p.id, i - 1) : null;
        const groesser = i < p.stufen.length - 1 ? mit(p.id, i + 1) : null;
        return (
          <div className={`pz${neu.includes(p.id) ? " frisch" : ""}`} key={p.id} data-testid={`vt-tisch-${p.id}`}>
            <div>
              <h4>{p.titel}</h4>
              <small>{s.folge}</small>
            </div>
            {p.regler === "schieber" && p.stufen.length > 4 ? (
              <span className="regler schieber">
                <input type="range" min={0} max={p.stufen.length - 1} step={1} value={i} aria-label={`${p.titel}: Betrag`} onChange={(e) => { const n = mit(p.id, Number(e.target.value)); if (n) aendere(n); }} />
                <span className="wt t">{s.text}</span>
              </span>
            ) : p.stufen.length > 1 ? (
              <span className="regler">
                <button type="button" aria-label="weniger" disabled={!kleiner} onClick={() => kleiner && aendere(kleiner)}>−</button>
                <span className="wt t">{s.text}</span>
                <button type="button" aria-label="mehr" disabled={!groesser} onClick={() => groesser && aendere(groesser)}>+</button>
              </span>
            ) : (
              <span />
            )}
            <button type="button" className="ex" aria-label="vom Tisch nehmen" onClick={() => aendere(ohne(p.id))}>×</button>
          </div>
        );
      })}
      {drin.length < 6 ? <div className="leer">{leer}</div> : null}
    </div>
  );

  return (
    <>
      {seite(
        "Du kannst geben",
        werk.gib,
        <>
          <span className="bi logo"><TeamBildLink id={teamId}><OptimizedMediaImage className="vt-bild" alt={`${teamName} Wappen`} src={wappen} /></TeamBildLink></span>
          <div>
            <h3><TeamLink id={teamId}>{teamName}</TeamLink></h3>
            <p>{manager}</p>
          </div>
        </>,
      )}
      <section className="pan" aria-label="Verhandlungstisch">
        <div className="pk">
          <h2>Verhandlungstisch</h2>
          <span className="sp" />
          <span className="hin">Links und rechts anklicken, in der Mitte einstellen</span>
        </div>
        <div className="kb">
          <div className={`rede ${klasse}`} data-testid="vt-rede">
            <p>{rede}</p>
            <span className="urt">{wort}</span>
          </div>
          <div className="platte">
            {spalte("Du gibst", gibt, "links etwas dazulegen")}
            {spalte("Du bekommst", nimmt, "rechts etwas dazulegen")}
          </div>
          <div className="sbar">
            {waage.netto < 0 ? (
              <button type="button" className="btn ja" onClick={brauche}>Was brauchst du dafür?</button>
            ) : (
              <button type="button" className="btn" onClick={() => aendere({})}>Tisch leeren</button>
            )}
            <div className="skala" title="Links: Er lehnt ab. Mitte: Es passt genau. Rechts: Du gibst mehr als nötig.">
              <u />
              <i className={`t ${klasse}`} style={{ left: `${pos}%` }} data-testid="vt-netto">{vz(waage.netto)}</i>
            </div>
            <button type="button" className={`btn${waage.netto > 1 && nimmt.length === 0 && gebe ? " ja" : ""}`} disabled={!gebe} onClick={gibst}>Was gibst du mir dafür?</button>
          </div>
          <div className="wirkung" style={{ gridTemplateColumns: `repeat(${kacheln.length + 1},minmax(0,1fr))` }}>
            {kacheln.map((k) => (
              <div key={k.name}>
                <span className="gk">{k.name}</span>
                <strong className="t">{k.wert}</strong>
                <small className={k.art ?? ""}>{k.klein}</small>
              </div>
            ))}
            <div>
              <span className="gk">Vertrauen</span>
              <strong className="t">
                <span className={vertrauenKachel.gut < 0 ? "minus" : "plus"}>{vz(vertrauenKachel.gut, 2)}</span> / <span className={vertrauenKachel.schlecht < 0 ? "minus" : ""}>{vz(vertrauenKachel.schlecht, 2)}</span>
              </strong>
              <small>alles geschafft / verfehlt</small>
            </div>
          </div>
        </div>
        <div className="fuss">
          {onLage ? <button type="button" className="btn" onClick={onLage}><BcIcon name="zurueck" />Lage</button> : null}
          {waage.netto < 0 ? <button type="button" className="btn" onClick={() => aendere({})}>Tisch leeren</button> : null}
          <span className="sp" />
          {meldung ? <span className="hin">{meldung}</span> : null}
          <button type="button" className="btn" data-testid="vt-ohne-aenderung" onClick={onOhneAenderung}>
            Vorstandsforderungen ohne Änderung akzeptieren
          </button>
          <button type="button" className="btn ja" data-testid="budget-unterschreiben" disabled={!darf || !liegtEtwas || (werk.brauchtBitte && nimmt.length === 0) || waage.urteil !== "zustimmung"} title={werk.brauchtBitte && liegtEtwas && nimmt.length === 0 ? "Lege rechts etwas dazu." : undefined} onClick={() => onAbschliessen(wahl)}>
            <BcIcon name="liste" />Abschließen
          </button>
        </div>
      </section>
      {seite(
        "Er kann geben",
        werk.nimm,
        <>
          <span className="bi"><OptimizedMediaImage className="vt-bild" alt={`${typName} Porträt`} src={portraet} /></span>
          <div>
            <h3>{typName}</h3>
            <p>{typSatz} Vertrauen <b className="t">{(werk.vertrauen ?? 5).toFixed(1).replace(".", ",")}</b></p>
          </div>
        </>,
      )}
    </>
  );
}
