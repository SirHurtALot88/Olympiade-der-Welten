"use client";

/**
 * KLUBGESPRÄCH (KM5, Stempel `klubGespraech`, Doku `docs/regeln/klub-gespraech.md`), Mockup `6-gespraech` / `6b-einverstanden`.
 * Nutzt den Rahmen des Verhandlungstischs (`.atisch`): links der Manager mit Geduld, in der Mitte „Ich gebe / Ich bekomme“, rechts die Folgen.
 * Antworten und Buchungen rechnet nur der Server (`/api/klub/gespraech`).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GespraechPosten } from "@/lib/data/olyDataTypes";
import { KLUB_GESPRAECH_EREIGNIS } from "@/lib/foundation/klub-gespraech-ruf";
import type { GespraechAnsicht, Karte } from "@/lib/klub/klub-gespraech";

import "./angebots-tisch.css";
import "./klub-gespraech.css";

export type GespraechSende = (daten: Record<string, unknown>) => Promise<{ success?: boolean; error?: string | null; ansicht?: GespraechAnsicht | null; gesendet?: boolean; geaendert?: boolean }>;

type Seite = "gebe" | "bekomme";
type Auswahl = { gebe: string[]; bekomme: string[]; geldGebe: number; geldBekomme: number };

const LEER: Auswahl = { gebe: [], bekomme: [], geldGebe: 0, geldBekomme: 0 };
const zahl = (wert: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wert);
const artSchluessel = (p: GespraechPosten) => (p.art === "gefallen" ? `gefallen:${p.groesse}` : p.art === "einloesen" ? `einloesen:${p.gefallenId}` : p.art);

/** Hängt einmal in der Spielhülle und öffnet das Gespräch auf `oeffneKlubGespraech`. */
/** `kopf` = die Zahlen des eigenen Klubs und die Woche, wie oben in jeder Seite. */
export function KlubGespraechHost({ sende, onTransfertisch, kopf }: { sende: GespraechSende; onTransfertisch: () => void; kopf?: ReactNode }) {
  const [gegen, setGegen] = useState<string | null>(null);
  const sendeRef = useRef(sende);
  useEffect(() => {
    sendeRef.current = sende;
  });
  const stabil = useCallback<GespraechSende>((daten) => sendeRef.current(daten), []);
  useEffect(() => {
    const hoert = (ereignis: Event) => setGegen((ereignis as CustomEvent<{ gegenTeamId: string }>).detail.gegenTeamId);
    window.addEventListener(KLUB_GESPRAECH_EREIGNIS, hoert);
    return () => window.removeEventListener(KLUB_GESPRAECH_EREIGNIS, hoert);
  }, []);
  if (!gegen || typeof document === "undefined") return null;
  return createPortal(
    <KlubGespraechFenster
      key={gegen}
      kopf={kopf}
      gegenTeamId={gegen}
      sende={stabil}
      onZu={() => setGegen(null)}
      onTransfertisch={() => {
        setGegen(null);
        onTransfertisch();
      }}
    />,
    document.body,
  );
}

export function KlubGespraechFenster({ gegenTeamId, sende, onZu, onTransfertisch, kopf }: { gegenTeamId: string; sende: GespraechSende; onZu: () => void; onTransfertisch: () => void; kopf?: ReactNode }) {
  const [a, setA] = useState<GespraechAnsicht | null>(null);
  const [wahl, setWahl] = useState<Auswahl>(LEER);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [hinweis, setHinweis] = useState(false);
  const [gesendet, setGesendet] = useState(false);

  useEffect(() => {
    let weg = false;
    void sende({ aktion: "ansicht", gegenTeamId }).then((antwort) => {
      if (weg) return;
      if (antwort.success && antwort.ansicht) setA(antwort.ansicht);
      else setFehler(antwort.error ?? "Dieses Gespräch ist nicht möglich.");
    });
    return () => {
      weg = true;
    };
  }, [sende, gegenTeamId]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") onZu();
      if (e.code === "Space") e.stopPropagation();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onZu]);

  if (!a) {
    return (
      <div className="atisch kgespraech" data-testid="klub-gespraech">
        <div className="atisch-leer">
          <p>{fehler ?? "Es klingelt."}</p>
          <button type="button" className="kn" onClick={onZu}>Zurück</button>
        </div>
      </div>
    );
  }

  const karten = (seite: Seite) => (seite === "gebe" ? a.gebe : a.bekomme);
  const gewaehlt = (seite: Seite) => wahl[seite].map((s) => karten(seite).find((k) => k.schluessel === s)).filter((k): k is Karte => Boolean(k));
  const geld = (seite: Seite) => (seite === "gebe" ? wahl.geldGebe : wahl.geldBekomme);
  const geldMax = (seite: Seite) => (seite === "gebe" ? a.geld.gebeMax : a.geld.bekommeMax);
  const posten = (seite: Seite): GespraechPosten[] => [...(geld(seite) > 0 ? [{ art: "geld", betrag: geld(seite) } as GespraechPosten] : []), ...gewaehlt(seite).map((k) => k.posten)];
  const aendern = (neu: (alt: Auswahl) => Auswahl) => {
    setWahl(neu);
    setA((alt) => (alt ? { ...alt, antwort: null } : alt));
    setHinweis(false);
    setFehler(null);
    setGesendet(false);
  };
  const dazu = (seite: Seite, schluessel: string) => aendern((w) => ({ ...w, [seite]: [...w[seite], schluessel] }));
  const weg = (seite: Seite, schluessel: string) => aendern((w) => ({ ...w, [seite]: w[seite].filter((s) => s !== schluessel) }));
  const setzeGeld = (seite: Seite, betrag: number) => aendern((w) => ({ ...w, [seite === "gebe" ? "geldGebe" : "geldBekomme"]: Math.max(0, Math.min(geldMax(seite), Math.round(betrag * 2) / 2)) }));

  const antwort = a.antwort;
  const einig = antwort?.stufe === "einverstanden";
  const abgeschlossen = a.zu === "einig";
  const bereit = posten("gebe").length > 0 && posten("bekomme").length > 0;

  const sag = async () => {
    if (laeuft || !bereit) return;
    setLaeuft(true);
    setFehler(null);
    const handschlag = einig && !a.partner.mensch;
    const ergebnis = await sende({ aktion: handschlag ? "handschlag" : "vorschlagen", gegenTeamId, vorschlag: { gebe: posten("gebe"), bekomme: posten("bekomme") } });
    setLaeuft(false);
    if (!ergebnis.success || !ergebnis.ansicht) {
      setFehler(ergebnis.error ?? "Das geht gerade nicht.");
      return;
    }
    setA(ergebnis.ansicht);
    if (handschlag || ergebnis.gesendet) setWahl(LEER);
    if (ergebnis.gesendet) setGesendet(true);
  };

  const spalte = (seite: Seite) => {
    const offen = karten(seite).filter((k) => !wahl[seite].includes(k.schluessel));
    const arten = new Map<string, Karte[]>();
    for (const k of offen) {
      // Je Art eine Zeile (mit Auswahl, wenn es mehrere gibt); schon Gewähltes derselben Art bleibt wählbar.
      const art = artSchluessel(k.posten);
      arten.set(art, [...(arten.get(art) ?? []), k]);
    }
    return (
      <div className={`halb ${seite}`}>
        <h2>{seite === "gebe" ? "Ich gebe" : "Ich bekomme"}</h2>
        <div className="tablett" data-testid={`gespraech-${seite}`}>
          {geld(seite) > 0 ? (
            <>
              <button type="button" className="karte" onClick={() => setzeGeld(seite, 0)}>
                <span><b>Geld {zahl(geld(seite))} C</b><small>sofort</small></span><i>−</i>
              </button>
              <div className="geld">
                <button type="button" aria-label="weniger Geld" onClick={() => setzeGeld(seite, geld(seite) - 0.5)}>−</button>
                <b>{zahl(geld(seite))} C</b>
                <button type="button" aria-label="mehr Geld" onClick={() => setzeGeld(seite, geld(seite) + 0.5)}>+</button>
                <small>frei: {zahl(geldMax(seite))} C</small>
              </div>
            </>
          ) : null}
          {gewaehlt(seite).map((k) => (
            <button type="button" className="karte" key={k.schluessel} onClick={() => weg(seite, k.schluessel)}>
              <span><b>{k.titel}</b><small>{k.unter}</small></span><i>−</i>
            </button>
          ))}
        </div>
        <span className="dl">Dazulegen</span>
        <div className="kchips">
          {geld(seite) === 0 && geldMax(seite) >= 0.5 ? (
            <div className="kchip">
              <button type="button" onClick={() => setzeGeld(seite, Math.min(2, geldMax(seite)))}>
                <span><b>Geld</b><small>bis {zahl(geldMax(seite))} C</small></span><i>+</i>
              </button>
            </div>
          ) : null}
          {[...arten.values()].map((liste) => (
            <div className="kchip" key={liste[0].schluessel}>
              <button type="button" onClick={() => dazu(seite, liste[0].schluessel)}>
                <span><b>{liste[0].titel}</b><small>{liste[0].unter}</small></span><i>+</i>
              </button>
              {liste.length > 1 ? (
                <label>
                  andere
                  <select value="" aria-label={`Anderes wählen statt ${liste[0].titel}`} onChange={(e) => e.target.value && dazu(seite, e.target.value)}>
                    <option value="">wählen</option>
                    {liste.slice(1).map((k) => <option key={k.schluessel} value={k.schluessel}>{k.titel} ({k.unter})</option>)}
                  </select>
                </label>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const folgen = [...gewaehlt("gebe"), ...gewaehlt("bekomme")].flatMap((k) => (k.folge ? [{ schluessel: k.schluessel, folge: k.folge }] : []));
  const spruch = hinweis && antwort?.fehlt ? antwort.fehlt : gesendet ? "Liegt jetzt in der Klub-Akte der Gegenseite." : a.spruch;
  const kurz = a.partner.manager.split(" ")[0];

  return (
    <div className="atisch kgespraech" data-testid="klub-gespraech" role="dialog" aria-modal="true" aria-label={`Klubgespräch mit ${a.partner.name}`}>
      <header className="kopf">
        {a.ich.logo ? <OptimizedMediaImage src={a.ich.logo} alt={a.ich.name} className="wappen gross" /> : null}
        <div>
          <span>Klubgespräch</span>
          <h2>{a.partner.name}</h2>
        </div>
        {kopf ? <div className="klubzahlen">{kopf}</div> : null}
        <div className="weiter">
          <button type="button" onClick={onZu}>Auflegen</button>
          <small>Esc</small>
        </div>
      </header>
      <div className="buehne">
        <section className="t gegner">
          <div className="gb">
            {a.partner.bild ? (
              <OptimizedMediaImage src={a.partner.bild} alt={a.partner.manager} className="gmbild" loading="eager" />
            ) : a.partner.logo ? (
              <OptimizedMediaImage src={a.partner.logo} alt={a.partner.name} className="wappen riesig" />
            ) : null}
            <div>
              <h2>{a.partner.manager}</h2>
              <small>{a.partner.name} · {a.partner.stufe}</small>
            </div>
          </div>
          {!a.partner.mensch ? (
            <div className={`ged ${a.punkte <= 1 ? "rot" : a.punkte <= 2 ? "orange" : ""}`}>
              <header>
                <b>Geduld</b>
                <small>{a.punkteSatz}</small>
              </header>
              <div style={{ gridTemplateColumns: `repeat(${a.punkteMax}, 1fr)` }}>
                {Array.from({ length: a.punkteMax }, (_, i) => <i key={i} className={i < a.punkte ? "voll" : ""} />)}
              </div>
            </div>
          ) : null}
          <div className="sagt" role="status">„{spruch}“</div>
        </section>

        <section className="t mitte">
          <div className="haelften">
            {spalte("gebe")}
            {spalte("bekomme")}
          </div>
          {!a.partner.mensch ? (
            <div className="waage">
              {(["keine_chance", "fehlt", "einverstanden"] as const).map((s, i) => (
                <span key={s} className={antwort?.stufe === s ? `an ${s}` : ""}>{["Keine Chance", "Fehlt noch etwas", "Einverstanden"][i]}</span>
              ))}
            </div>
          ) : null}
          {fehler ? <p className="zuteuer" role="alert">{fehler}</p> : null}
          <div className="tueren">
            {!a.partner.mensch ? (
              <>
                <button type="button" className="kn" onClick={() => setHinweis(true)} disabled={!antwort?.fehlt}>Was fehlt dir noch?</button>
                <small>kostet nichts</small>
              </>
            ) : null}
            <button type="button" className="haupt" data-testid="gespraech-vorschlagen" onClick={() => void sag()} disabled={laeuft || !bereit || Boolean(a.zu) || (antwort != null && !einig)}>
              {einig && !a.partner.mensch ? "Handschlag" : "Vorschlagen"}
              {!a.partner.mensch && !einig ? <small>ein Nein kostet Geduld</small> : null}
            </button>
          </div>
        </section>

        <section className="t rechts">
          <h2>Das heißt für dich</h2>
          {folgen.length ? (
            <ul className="folgen">{folgen.map((f) => <li key={f.schluessel}>{f.folge}</li>)}</ul>
          ) : (
            <p className="leise">{abgeschlossen ? "Die Abmachung steht in deiner Klub-Akte." : "Leg etwas auf den Tisch."}</p>
          )}
          {a.tickt.length ? (
            <>
              <h2>So tickt {kurz}</h2>
              <dl>{a.tickt.map((t) => <div key={t.wort}><dt>{t.wort}</dt><dd>{t.satz}</dd></div>)}</dl>
            </>
          ) : null}
          <h2>Wer sein Wort bricht</h2>
          <p className="leise">{a.warnung}</p>
          {a.grenze ? <p className="leise">{a.grenze}</p> : null}
          <div className="fuss">
            <p className="leise">Spieler kaufen und verkaufen läuft weiter über den normalen Tisch.</p>
            <button type="button" className="kn" onClick={onTransfertisch}>Zum Transfermarkt</button>
          </div>
        </section>
      </div>
    </div>
  );
}
