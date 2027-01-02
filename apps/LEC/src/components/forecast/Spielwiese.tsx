"use client";

import { useEffect, useMemo, useState } from "react";
import { eur0, MONTHS, signed } from "@/lib/forecast/format";
import type { Adjustment, EuerMonat, Factors, Settings } from "@/lib/forecast/model";
import { buildModel } from "@/lib/forecast/model";
import { SET_KALENDER_2027 } from "@/lib/forecast/setKalender";
import {
  ANSCHAFFUNG_ARTEN,
  FAKTOR_KEYS,
  JAHRE,
  MONATE,
  POSITION_NAME,
  POSITIONEN,
  STANDARD_FAKTOREN,
  baueGrundlage,
  differenz,
  einkaufBudget,
  leeresSzenario,
  liesSpeicher,
  nettoVon,
  ohneSpielwiese,
  pruefeAnschaffung,
  rechneSzenario,
  setzeEingriff,
  uebernahme,
  umsatzVerteilung,
  vergleichVorherNachher,
  vorsteuerVon,
  wirkungZelle,
  type Anschaffung,
  type AnschaffungArt,
  type DisplayArt,
  type Ergebnis,
  type FaktorKey,
  type Position,
  type Speicher,
  type Szenario,
} from "@/lib/forecast/spielwiese";
import type { UstRegel } from "@/lib/tax/zahlung";

const SPEICHER = "lec.forecast.spielwiese.v1";
const ALT = "lec.forecast.wasWaere";
const LANG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const FAKTOR_NAME: Record<FaktorKey, string> = { einzel: "Einzelkarten", core: "Core-Set", sonder: "Sonderset, Premium", deckbuild: "Deck Build Pack", pokemon_magic: "Pokémon, Magic" };
const ART_NAME: Record<AnschaffungArt, string> = {
  computer: "Computer oder Software (sofort, 1 Jahr)",
  gwg: "Geringwertig bis 800 € netto (sofort)",
  sammelposten: "Sammelposten 250 bis 1.000 € netto (5 Jahre)",
  afa: "Abschreibung über mehrere Jahre",
};

export const monatName = (m: string) => `${LANG[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const kurz = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const vorz = (n: number) => (Math.round(n) > 0 ? "pos" : Math.round(n) < 0 ? "neg" : "");
const mit = (n: number) => signed(Math.round(n), eur0);
const neueId = () => Math.random().toString(36).slice(2, 10);

/** Zahlenfeld mit eigenem Rohtext, damit „-“ beim Tippen nicht verschwindet. Leer = kein Eintrag. */
function Feld({ wert, onSetze, label, min, max, platzhalter, disabled }: { wert: number | undefined; onSetze: (n: number | undefined) => void; label: string; min?: number; max?: number; platzhalter?: string; disabled?: boolean }) {
  const [roh, setRoh] = useState(wert === undefined ? "" : String(wert));
  const [letzter, setLetzter] = useState(wert);
  if (letzter !== wert) {
    setLetzter(wert);
    if (roh === "" || Number(roh) !== wert) setRoh(wert === undefined ? "" : String(wert));
  }
  return (
    <input
      type="number"
      step="any"
      min={min}
      max={max}
      value={roh}
      placeholder={platzhalter}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => {
        setRoh(e.target.value);
        if (e.target.value === "") {
          if (!e.target.validity.badInput) onSetze(undefined);
          return;
        }
        const n = Number(e.target.value);
        if (Number.isFinite(n)) onSetze(Math.min(max ?? 1e7, Math.max(min ?? -1e7, n)));
      }}
    />
  );
}

function Kasse({ werte }: { werte: number[] }) {
  const W = 600, H = 110;
  const mx = Math.max(0, ...werte);
  const mn = Math.min(0, ...werte);
  const y = (v: number) => 8 + (1 - (v - mn) / (mx - mn || 1)) * (H - 30);
  const x = (i: number) => 20 + (i * (W - 40)) / 11;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sw-kasse" role="img" aria-label={`Kassenwirkung 2027 kumuliert, tiefster Punkt ${eur0(mn)}`}>
      <line x1={10} x2={W - 10} y1={y(0)} y2={y(0)} stroke="var(--border)" strokeDasharray="4 4" />
      <polyline fill="none" stroke="var(--accent)" strokeWidth={2} points={werte.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      {werte.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r={3} fill={v < 0 ? "var(--crit)" : "var(--accent)"}>
            <title>{`${MONTHS[i]}: ${mit(v)}`}</title>
          </circle>
          <text x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted)">{MONTHS[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export interface SpielwieseProps {
  euer: EuerMonat[];
  settings: Settings;
  adjustments: Adjustment[];
  faktoren: Factors;
  ustRegel: UstRegel;
  /** Gewinngrenzen je Jahr aus den Einstellungen. */
  grenzen: Record<string, number>;
  heuteMonat: string;
  ende: { mitte: number; tief: number; hoch: number };
  einkaufIst: number;
  onUebernehmen: (neu: Adjustment[]) => void;
  /** Meldet die Abweichung beim Umsatz je Monat an das Diagramm darüber. */
  onUmsatz: (dU: Record<string, number>) => void;
}

export function Spielwiese({ euer, settings, adjustments, faktoren, ustRegel, grenzen, heuteMonat, ende, einkaufIst, onUebernehmen, onUmsatz }: SpielwieseProps) {
  const start = MONATE.includes(heuteMonat) ? heuteMonat : MONATE[0];
  const [speicher, setSpeicher] = useState<Speicher>({ aktiv: leeresSzenario(), gespeichert: [] });
  const [geladen, setGeladen] = useState(false);
  const [fokus, setFokus] = useState(start);
  const [name, setName] = useState("");
  const [dazu, setDazu] = useState({ monat: start, art: "core" as DisplayArt, anzahl: "", preis: "", betrag: "" });
  const [neu, setNeu] = useState({ name: "", brutto: "", monat: start, anteil: "100", art: "computer" as AnschaffungArt, jahre: "3" });
  const [vorschau, setVorschau] = useState<{ adj: Adjustment[]; zahlen: ReturnType<typeof vergleichVorherNachher> } | null>(null);
  const [meldung, setMeldung] = useState("");

  useEffect(() => {
    let s: Speicher = { aktiv: leeresSzenario(), gespeichert: [] };
    try {
      s = liesSpeicher(window.localStorage.getItem(SPEICHER), window.localStorage.getItem(ALT), heuteMonat);
    } catch {
      /* Speicher gesperrt: Standard */
    }
    // Erst nach dem ersten Zeichnen lesen, damit Server und Browser gleich starten.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSpeicher(s);
    setGeladen(true);
  }, [heuteMonat]);
  useEffect(() => {
    if (!geladen) return;
    try {
      window.localStorage.setItem(SPEICHER, JSON.stringify(speicher));
    } catch {
      /* Speicher gesperrt: gilt nur bis zum Neuladen */
    }
  }, [speicher, geladen]);

  const sz = speicher.aktiv;
  const aendere = (f: (s: Szenario) => Szenario) => {
    setSpeicher((s) => ({ ...s, aktiv: f(s.aktiv) }));
    setVorschau(null);
    setMeldung("");
  };

  const basisAdj = useMemo(() => ohneSpielwiese(adjustments), [adjustments]);
  const model = useMemo(() => buildModel(euer, settings, basisAdj, faktoren, new Date()), [euer, settings, basisAdj, faktoren]);
  const g = useMemo(() => baueGrundlage({ rows: model.rows, settings, ustRegel, heuteMonat, ende }), [model, settings, ustRegel, heuteMonat, ende]);
  const erg = useMemo(() => rechneSzenario(g, sz), [g, sz]);
  const basis = useMemo(() => rechneSzenario(g, leeresSzenario()), [g]);
  const andere = useMemo(() => speicher.gespeichert.map((x) => ({ name: x.name, erg: rechneSzenario(g, x.szenario) })), [g, speicher.gespeichert]);
  useEffect(() => {
    onUmsatz(Object.fromEntries(erg.monate.map((m) => [m.monat, m.dU])));
  }, [erg, onUmsatz]);

  const grenzeVon = (j: number): number | undefined => sz.grenzen[String(j)] ?? grenzen[String(j)];
  const budgetJahr = Number(start.slice(0, 4));
  const grenzeJetzt = grenzeVon(budgetJahr);
  const budget = grenzeJetzt === undefined ? null : einkaufBudget(g, erg, grenzeJetzt, MONATE.includes(heuteMonat) ? einkaufIst : 0);

  const i = MONATE.indexOf(fokus);
  const basisMonat = g.monate[i];
  const m = erg.monate[i];
  const sets = SET_KALENDER_2027.filter((s) => s.monat === fokus && s.displays > 0);
  const wirkung = useMemo(() => Object.fromEntries(POSITIONEN.filter((p) => sz.werte[p]?.[fokus]).map((p) => [p, wirkungZelle(g, sz, p, fokus)])) as Partial<Record<Position, Record<2027 | 2028, number>>>, [g, sz, fokus]);
  const jahreText = (w: Record<2027 | 2028, number>) =>
    JAHRE.filter((j) => Math.round(w[j]) !== 0).map((j) => <span key={j} className={`num ${vorz(w[j])}`}>{j}: {mit(w[j])} </span>);

  const betragDazu = dazu.anzahl && dazu.preis ? Number(dazu.anzahl) * Number(dazu.preis) : Number(dazu.betrag);
  const entwurf: Anschaffung = { id: "neu", name: neu.name, brutto: Number(neu.brutto), monat: neu.monat, anteil: Math.min(100, Math.max(0, Number(neu.anteil))), art: neu.art, jahre: Number(neu.jahre) };
  const hinweis = neu.brutto ? pruefeAnschaffung(entwurf) : null;

  const vorschlag = () => {
    const e = { euer, settings, adjustments, faktoren, now: new Date() };
    const adj = uebernahme(e, g, erg);
    setVorschau({ adj, zahlen: vergleichVorherNachher(e, adj) });
    setMeldung("");
  };

  const monatsWahl = (wert: string, setze: (m: string) => void, label: string) => (
    <label className="sw-f">
      <span>{label}</span>
      <select value={wert} onChange={(e) => setze(e.target.value)}>
        {MONATE.map((x) => <option key={x} value={x}>{monatName(x)}</option>)}
      </select>
    </label>
  );

  const zahlen = (name: string, e: Ergebnis) => ({ name, u: e.jahre[2027].umsatz, g27: e.jahre[2027].gewinn, g28: e.jahre[2028].gewinn, tief: e.tiefsteKasse });
  const spalten = [zahlen("Basis", basis), zahlen("Aktuell", erg), ...andere.map((x) => zahlen(x.name, x.erg))];

  return (
    <div className="sw">
      <div className="grp">Spielwiese</div>
      {basisAdj.length !== adjustments.length && <p className="note">Der gespeicherte Forecast enthält eine Übernahme aus der Spielwiese. Die Spielwiese rechnet ab dem Stand ohne sie; eine neue Übernahme ersetzt sie.</p>}
      <div className="sw-kopf">
        <div className={`sw-kachel ${budget ? `sw-${budget.status}` : ""}`}>
          <small>Diesen Monat noch frei</small>
          {budget ? (
            <>
              <b className="num">{eur0(budget.frei)}</b>
              <small>{budget.status === "rot" ? "Gewinn liegt unter der Grenze" : budget.status === "gelb" ? "Budget aufgebraucht, Grenze hält noch" : "Grenze hält"}</small>
              <small>Plan {eur0(budget.geplant)} {budget.luft >= 0 ? "+" : "−"} Luft {eur0(Math.abs(budget.luft))} − gekauft {eur0(budget.ist)}</small>
            </>
          ) : (
            <b>Grenze nicht gesetzt</b>
          )}
        </div>
        {JAHRE.map((j) => {
          const e = erg.jahre[j];
          const grenze = grenzeVon(j);
          return (
            <div key={j} className="sw-kachel">
              <small>Gewinn {j} nach USt</small>
              <b className={`num ${vorz(e.gewinn)}`}>{eur0(e.gewinn)}</b>
              <small>vorsichtig {eur0(e.vorsichtig)} · gut {eur0(e.gut)}</small>
              <small>{grenze === undefined ? "Grenze nicht gesetzt" : <>Abstand zur Grenze <span className={`num ${vorz(e.gewinn - grenze)}`}>{mit(e.gewinn - grenze)}</span></>}</small>
              <label className="sw-grenze">
                <small>Grenze {j}</small>
                <Feld label={`Gewinngrenze ${j}`} wert={sz.grenzen[String(j)]} platzhalter={grenzen[String(j)] === undefined ? "Betrag" : String(grenzen[String(j)])} onSetze={(n) => aendere((s) => {
                  const neueGrenzen = { ...s.grenzen };
                  if (n === undefined) delete neueGrenzen[String(j)];
                  else neueGrenzen[String(j)] = n;
                  return { ...s, grenzen: neueGrenzen };
                })} />
              </label>
            </div>
          );
        })}
        <div className="sw-kachel">
          <small>Tiefster Punkt 2027: Kassenwirkung kumuliert</small>
          <b className={`num ${vorz(erg.tiefsteKasse)}`}>{eur0(erg.tiefsteKasse)}</b>
          <small>Einnahmen minus Ausgaben ab Januar, nicht der Kontostand</small>
        </div>
      </div>
      <Kasse werte={erg.kasse2027} />

      <div className="sw-nav">
        <button type="button" className="btn" disabled={i === 0} onClick={() => setFokus(MONATE[i - 1])} aria-label="Voriger Monat">‹</button>
        <select value={fokus} onChange={(e) => setFokus(e.target.value)} aria-label="Monat">
          {MONATE.map((x) => <option key={x} value={x}>{monatName(x)}</option>)}
        </select>
        <button type="button" className="btn" disabled={i === MONATE.length - 1} onClick={() => setFokus(MONATE[i + 1])} aria-label="Nächster Monat">›</button>
        <button type="button" className="btn" onClick={() => aendere((s) => leeresSzenario(s.grenzen))}>Alles auf Standard</button>
      </div>
      {basisMonat.fest && <p className="note">Dieser Monat steht schon fest in der EÜR und lässt sich nicht ändern.</p>}
      <div className="tablewrap">
        <table className="sw-tab">
          <thead>
            <tr><th>Position</th><th className="r">Standard</th><th className="r">Eigener Wert</th><th className="r">+ x €</th><th className="r">Gilt</th><th>Wirkung auf den Gewinn</th><th /></tr>
          </thead>
          <tbody>
            {POSITIONEN.map((p) => {
              const e = sz.werte[p]?.[fokus];
              const setze = (art: "wert" | "plus") => (n: number | undefined) => aendere((s) => {
                if (n === undefined) return s.werte[p]?.[fokus]?.art === art ? setzeEingriff(s, p, fokus, null) : s;
                return setzeEingriff(s, p, fokus, { art, v: n });
              });
              const w = wirkung[p];
              return (
                <tr key={`${p}:${fokus}`} className={e ? "sw-eigen" : ""}>
                  <td className="sw-name">
                    {POSITION_NAME[p]}
                    {p === "umsatz" && !basisMonat.fest && basisMonat.spanne[1] > basisMonat.spanne[0] && <small>Spanne {eur0(m.wert.umsatz * (1 + basisMonat.spanne[0]))} bis {eur0(m.wert.umsatz * (1 + basisMonat.spanne[1]))}</small>}
                    {p === "ygo" && sets.filter((s) => s.art !== "magic" && s.art !== "pokemon").map((s) => <small key={s.id}>{s.name}: {s.status === "gekauft" ? "schon bezahlt" : `${s.displays} × ${eur0(s.preis)}`}</small>)}
                  </td>
                  <td className="r num sw-std" data-label="Standard">{eur0(m.std[p])}</td>
                  <td className="r" data-label="Eigener Wert"><Feld label={`Eigener Wert ${POSITION_NAME[p]}`} min={0} disabled={basisMonat.fest} wert={e?.art === "wert" ? e.v : undefined} onSetze={setze("wert")} /></td>
                  <td className="r" data-label="+ x €"><Feld label={`Zuschlag ${POSITION_NAME[p]}`} disabled={basisMonat.fest} wert={e?.art === "plus" ? e.v : undefined} onSetze={setze("plus")} /></td>
                  <td className="r num sw-gilt" data-label="Gilt">{eur0(m.wert[p])}</td>
                  <td data-label={w ? "Wirkung" : undefined}>{w ? jahreText(w) : ""}</td>
                  <td className="r">{e && <button type="button" className="mini" onClick={() => aendere((s) => setzeEingriff(s, p, fokus, null))}>zurück zum Standard</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {Math.abs(m.zusatz) >= 0.5 && <p className="note">Zusätzlicher Umsatz in diesem Monat aus eigenen Käufen: {mit(m.zusatz)}.</p>}
      <p className="note">Standard-Displays stecken schon im Umsatztrend und in der Einkaufsquote. Nur was du darüber oder darunter legst, ändert den Umsatz.</p>

      <div className="grp">Displays dazukaufen</div>
      <div className="sw-form">
        {monatsWahl(dazu.monat, (monat) => setDazu((d) => ({ ...d, monat })), "Monat")}
        <label className="sw-f">
          <span>Set-Art</span>
          <select value={dazu.art} onChange={(e) => setDazu((d) => ({ ...d, art: e.target.value as DisplayArt }))}>
            {FAKTOR_KEYS.filter((k) => k !== "einzel").map((k) => <option key={k} value={k}>{FAKTOR_NAME[k]}</option>)}
          </select>
        </label>
        {(["anzahl", "preis", "betrag"] as const).map((k) => (
          <label key={k} className="sw-f">
            <span>{k === "anzahl" ? "Anzahl" : k === "preis" ? "Preis je Display" : "oder Betrag"}</span>
            <input type="number" min={0} step="any" value={dazu[k]} onChange={(e) => setDazu((d) => ({ ...d, [k]: e.target.value }))} />
          </label>
        ))}
        <button type="button" className="btn pri" disabled={!(betragDazu > 0)} onClick={() => {
          aendere((s) => ({ ...s, dazu: [...s.dazu, { id: neueId(), monat: dazu.monat, art: dazu.art, betrag: betragDazu }] }));
          setFokus(dazu.monat);
          setDazu((d) => ({ ...d, anzahl: "", preis: "", betrag: "" }));
        }}>Dazukaufen{betragDazu > 0 ? ` (${eur0(betragDazu)})` : ""}</button>
      </div>
      {sz.dazu.map((d) => {
        const v = umsatzVerteilung(d, sz.faktoren[d.art]);
        return (
          <div key={d.id} className="sw-zeile">
            <span>
              <b>{kurz(d.monat)} · {FAKTOR_NAME[d.art]} · {eur0(d.betrag)}</b>
              <small>Zusatzumsatz 2027 {eur0(v.y2027)} · 2028 {eur0(v.y2028)}{v.spaeter >= 0.5 ? ` · danach ${eur0(v.spaeter)} (nicht gerechnet)` : ""}</small>
              <small>Wirkung: {jahreText(differenz(g, sz, { ...sz, dazu: sz.dazu.filter((x) => x.id !== d.id) }))}</small>
            </span>
            <button type="button" className="mini" onClick={() => aendere((s) => ({ ...s, dazu: s.dazu.filter((x) => x.id !== d.id) }))}>entfernen</button>
          </div>
        );
      })}

      <div className="grp">Anschaffung</div>
      <div className="sw-form">
        <label className="sw-f"><span>Name</span><input type="text" maxLength={80} value={neu.name} onChange={(e) => setNeu((a) => ({ ...a, name: e.target.value }))} /></label>
        <label className="sw-f"><span>Betrag brutto</span><input type="number" min={0} step="any" value={neu.brutto} onChange={(e) => setNeu((a) => ({ ...a, brutto: e.target.value }))} /></label>
        {monatsWahl(neu.monat, (monat) => setNeu((a) => ({ ...a, monat })), "Monat")}
        <label className="sw-f"><span>Betrieblich in %</span><input type="number" min={0} max={100} value={neu.anteil} onChange={(e) => setNeu((a) => ({ ...a, anteil: e.target.value }))} /></label>
        <label className="sw-f">
          <span>Art</span>
          <select value={neu.art} onChange={(e) => setNeu((a) => ({ ...a, art: e.target.value as AnschaffungArt }))}>
            {ANSCHAFFUNG_ARTEN.map((k) => <option key={k} value={k}>{ART_NAME[k]}</option>)}
          </select>
        </label>
        {neu.art === "afa" && <label className="sw-f"><span>Jahre</span><input type="number" min={1} max={50} value={neu.jahre} onChange={(e) => setNeu((a) => ({ ...a, jahre: e.target.value }))} /></label>}
        <button type="button" className="btn pri" disabled={!neu.brutto || !!hinweis} onClick={() => {
          aendere((s) => ({ ...s, anschaffungen: [...s.anschaffungen, { ...entwurf, id: neueId(), name: neu.name.trim() || "Anschaffung" }] }));
          setNeu((a) => ({ ...a, name: "", brutto: "" }));
        }}>Hinzufügen</button>
      </div>
      {hinweis && <p className="sw-warn">{hinweis}</p>}
      <p className="note">Vorsteuer gibt es nur mit ordentlicher Rechnung und ab 10 % betrieblicher Nutzung. Sie wird bezahlt und im Folgemonat erstattet. Kein zusätzlicher Umsatz.</p>
      {sz.anschaffungen.map((a) => (
        <div key={a.id} className="sw-zeile">
          <span>
            <b>{kurz(a.monat)} · {a.name} · {eur0(a.brutto)}</b>
            <small>{ART_NAME[a.art]}{a.art === "afa" ? ` (${a.jahre} Jahre)` : ""} · {a.anteil} % betrieblich · netto {eur0(nettoVon(a.brutto))} · Vorsteuer {eur0(vorsteuerVon(a))}</small>
            {pruefeAnschaffung(a) ? <small className="sw-warn">{pruefeAnschaffung(a)} Wird nicht gerechnet.</small> : <small>Wirkung: {jahreText(differenz(g, sz, { ...sz, anschaffungen: sz.anschaffungen.filter((x) => x.id !== a.id) }))}</small>}
          </span>
          <button type="button" className="mini" onClick={() => aendere((s) => ({ ...s, anschaffungen: s.anschaffungen.filter((x) => x.id !== a.id) }))}>entfernen</button>
        </div>
      ))}

      <div className="grp">Szenarien</div>
      <div className="sw-form">
        <label className="sw-f"><span>Name</span><input type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button type="button" className="btn" disabled={!name.trim()} onClick={() => {
          setSpeicher((s) => ({ ...s, gespeichert: [...s.gespeichert.filter((x) => x.name !== name.trim()), { name: name.trim(), szenario: s.aktiv }] }));
          setName("");
        }}>Speichern</button>
        {speicher.gespeichert.map((x) => (
          <span key={x.name} className="sw-chip">
            <button type="button" className="mini" onClick={() => aendere(() => x.szenario)}>{x.name} laden</button>
            <button type="button" className="mini" aria-label={`${x.name} löschen`} onClick={() => setSpeicher((s) => ({ ...s, gespeichert: s.gespeichert.filter((y) => y.name !== x.name) }))}>×</button>
          </span>
        ))}
      </div>
      <div className="tablewrap">
        <table className="sw-vergleich">
          <thead><tr><th />{spalten.map((s, k) => <th key={k} className="r">{s.name}</th>)}</tr></thead>
          <tbody>
            {([["Umsatz 2027", "u"], ["Gewinn 2027", "g27"], ["Gewinn 2028", "g28"], ["Tiefste Kasse 2027", "tief"]] as const).map(([label, k]) => (
              <tr key={k}><td>{label}</td>{spalten.map((s, n) => <td key={n} className="r num">{eur0(s[k])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="more">
        <summary>Umsatz je Euro zusätzlichem Einkauf (in 12 Monaten)</summary>
        <div className="hr-faktoren">
          {FAKTOR_KEYS.map((k) => (
            <label key={k}>
              <span>{FAKTOR_NAME[k]}</span>
              <Feld label={`Faktor ${FAKTOR_NAME[k]}`} min={0} max={10} wert={sz.faktoren[k]} onSetze={(n) => aendere((s) => ({ ...s, faktoren: { ...s.faktoren, [k]: n ?? STANDARD_FAKTOREN[k] } }))} />
            </label>
          ))}
        </div>
        <p className="note">Verkauf nach dem Kauf: 20 % bis Monat 3, 55 % bis Monat 6, alles bis Monat 12.</p>
      </details>

      <div className="sw-nav">
        <button type="button" className="btn pri" onClick={vorschlag}>Als verbindlichen Forecast übernehmen…</button>
        {meldung && <span className="note">{meldung}</span>}
      </div>
      {vorschau && (
        <div className="sw-vorschau">
          <div className="tablewrap">
            <table>
              <thead><tr><th /><th className="r">Vorher</th><th className="r">Nachher</th><th className="r">Unterschied</th></tr></thead>
              <tbody>
                {JAHRE.flatMap((j) => ([["Umsatz", "U"], ["Gewinn nach USt", "En"]] as const).map(([label, k]) => {
                  const z = vorschau.zahlen[j];
                  return (
                    <tr key={`${j}${k}`}><td>{label} {j}</td><td className="r num">{eur0(z.vorher[k])}</td><td className="r num">{eur0(z.nachher[k])}</td><td className={`r num ${vorz(z.nachher[k] - z.vorher[k])}`}>{mit(z.nachher[k] - z.vorher[k])}</td></tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
          <p className="note">„Nachher“ rechnet das Forecast-Modell. Es setzt die Vorsteuer pauschal an, deshalb kann der Gewinn etwas von der Spielwiese abweichen. Frühere Übernahmen aus der Spielwiese werden ersetzt, andere Anpassungen bleiben.</p>
          <div className="sw-nav">
            <button type="button" className="btn pri" onClick={() => {
              onUebernehmen(vorschau.adj);
              setVorschau(null);
              setMeldung("Übernommen. Gespeichert wird wie jede Änderung oben auf der Seite.");
            }}>Jetzt übernehmen</button>
            <button type="button" className="btn" onClick={() => setVorschau(null)}>Abbrechen</button>
          </div>
        </div>
      )}
    </div>
  );
}
