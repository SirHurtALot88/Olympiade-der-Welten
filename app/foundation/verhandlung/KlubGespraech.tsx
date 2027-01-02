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
type Kredit = { seite: Seite; betrag: number; laufzeit: number };
type Auswahl = { gebe: string[]; bekomme: string[]; geldGebe: number; geldBekomme: number; kredit: Kredit | null };

const LEER: Auswahl = { gebe: [], bekomme: [], geldGebe: 0, geldBekomme: 0, kredit: null };
const prozent = (w: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(w * 100);
/** Freundschaftsspiel liegt immer allein auf dem Tisch, die Leihe nur ohne Regel `klubPaket`. */
const istEinzelnMit = (p: GespraechPosten, paket: boolean) => p.art === "freundschaftsspiel" || (p.art === "leihe" && !paket);
const zahl = (wert: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wert);
const artSchluessel = (p: GespraechPosten) => (p.art === "schuetzenhilfe" ? `schuetzenhilfe` : p.art === "gefallen" ? `gefallen:${p.groesse}` : p.art === "einloesen" ? `einloesen:${p.gefallenId}` : p.art);

const PUNKTE_WORT = { gebe: { gruen: "will sie", gelb: "hilft etwas" }, bekomme: { gruen: "hilft dir", gelb: "hilft etwas" } };
/** Eingeklappt: bringt nichts, oder (laufende Spiele) der Klub will den Spieler nicht. */
const nebensache = (k: Karte) => k.wert != null && (k.wert.punkte === 0 || Boolean(k.wert.wenig));
const punkteText = (w: NonNullable<Karte["wert"]>) => (w.wenig && w.punkte === 0 ? "<1" : String(w.punkte));
const farbe = (k: Karte) => (k.wert && (k.wert.punkte || k.wert.wenig) ? k.wert.farbe : "");
/** Erklärungen stehen nur im Hover. */
const hover = (k: Karte) => [k.unter, k.folge].filter(Boolean).join(" · ");

function Zeile({ k, seite, zeichen }: { k: Karte; seite: Seite; zeichen: "+" | "−" }) {
  return (
    <>
      <span><b>{k.titel}</b><small>{k.wert ? k.wert.grund || "Bringt nichts." : k.unter}</small></span>
      {k.wert ? (
        <i className="punkte"><b>{punkteText(k.wert)}</b><small>{k.wert.wenig ? "nicht gewollt" : k.wert.punkte ? PUNKTE_WORT[seite][k.wert.farbe] : "nichts"}</small></i>
      ) : (
        <i>{zeichen}</i>
      )}
    </>
  );
}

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

  // Kredit: Satz und Raten rechnet der Server, sobald Betrag, Laufzeit oder Zugabe wechseln.
  const kreditVorschlag = (() => {
    if (!a || !wahl.kredit) return null;
    const posten: GespraechPosten = { art: "kredit", betrag: wahl.kredit.betrag, laufzeit: wahl.kredit.laufzeit };
    const zugaben = (wahl.kredit.seite === "gebe" ? wahl.bekomme : wahl.gebe).flatMap((s) => (wahl.kredit!.seite === "gebe" ? a.bekomme : a.gebe).filter((k) => k.schluessel === s).map((k) => k.posten));
    return wahl.kredit.seite === "gebe" ? { gebe: [posten], bekomme: zugaben } : { gebe: zugaben, bekomme: [posten] };
  })();
  const kreditSchluessel = kreditVorschlag ? JSON.stringify(kreditVorschlag) : "";
  useEffect(() => {
    if (!kreditSchluessel) return;
    let weg = false;
    void sende({ aktion: "ansicht", gegenTeamId, vorschlag: JSON.parse(kreditSchluessel) }).then((antwort) => {
      if (!weg && antwort.success && antwort.ansicht) setA(antwort.ansicht);
    });
    return () => {
      weg = true;
    };
  }, [sende, gegenTeamId, kreditSchluessel]);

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
  const posten = (seite: Seite): GespraechPosten[] => kreditVorschlag ? kreditVorschlag[seite] : [...(geld(seite) > 0 ? [{ art: "geld", betrag: geld(seite) } as GespraechPosten] : []), ...gewaehlt(seite).map((k) => k.posten)];
  const kredit = wahl.kredit;
  const rechnung = kredit ? (a.kredit?.rechnung ?? null) : null;
  const laufzeiten = a.kredit?.laufzeiten ?? [];
  const offenText = a.kredit?.fehler ? "geht so nicht" : "wird gerechnet";
  const kreditMax = kredit && a.kredit ? a.kredit[kredit.seite].max : 0;
  const aendern = (neu: (alt: Auswahl) => Auswahl) => {
    setWahl(neu);
    // Eine alte Kredit-Rechnung darf nie neben einem neuen Betrag stehen (gezeigt = gebucht).
    setA((alt) => (alt ? { ...alt, antwort: null, kredit: alt.kredit ? { ...alt.kredit, rechnung: null, folge: null, fehler: null } : null } : alt));
    setHinweis(false);
    setFehler(null);
    setGesendet(false);
  };
  const dazu = (seite: Seite, schluessel: string) => {
    const k = karten(seite).find((x) => x.schluessel === schluessel);
    // Eine Einzelzeile räumt den Tisch; alles andere nimmt eine liegende Einzelzeile wieder herunter.
    aendern((w) => (k && istEinzelnMit(k.posten, a.paket) ? { ...LEER, [seite]: [schluessel] } : einzeln ? { ...LEER, [seite]: [schluessel] } : { ...w, [seite]: [...w[seite], schluessel] }));
  };
  const weg = (seite: Seite, schluessel: string) => aendern((w) => ({ ...w, [seite]: w[seite].filter((s) => s !== schluessel) }));
  // Ein Kredit ist ein eigener Vorschlag: alles andere kommt vom Tisch.
  const nimmKredit = (seite: Seite) => aendern(() => ({ ...LEER, kredit: { seite, betrag: Math.min(8, a.kredit?.[seite].max ?? 1), laufzeit: 4 } }));
  const setzeKredit = (neu: Partial<Kredit>) => aendern((w) => (w.kredit ? { ...w, kredit: { ...w.kredit, ...neu, betrag: Math.max(1, Math.min(kreditMax, neu.betrag ?? w.kredit.betrag)) } } : w));
  const schritt = (richtung: -1 | 1) => laufzeiten[Math.max(0, Math.min(laufzeiten.length - 1, laufzeiten.indexOf(kredit!.laufzeit) + richtung))]!;
  const setzeGeld = (seite: Seite, betrag: number) => aendern((w) => ({ ...(einzeln ? LEER : w), [seite === "gebe" ? "geldGebe" : "geldBekomme"]: Math.max(0, Math.min(geldMax(seite), Math.round(betrag * 2) / 2)) }));

  const antwort = a.antwort;
  const einig = antwort?.stufe === "einverstanden";
  const abgeschlossen = a.zu === "einig";
  const einzeln = [...gewaehlt("gebe"), ...gewaehlt("bekomme")].find((k) => istEinzelnMit(k.posten, a.paket)) ?? null;
  const liegt = [...posten("gebe"), ...posten("bekomme")];
  // Eine Leihe allein kostet wie bisher ihre Gebühr, auch mit Paket-Regel.
  const nurLeihe = liegt.length === 1 && liegt[0].art === "leihe";
  const bereit = kredit ? Boolean(rechnung) : einzeln || nurLeihe ? true : posten("gebe").length > 0 && posten("bekomme").length > 0;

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
    const kreditHier = kredit?.seite === seite;
    // Mit Kredit auf dem Tisch: nur noch eine Zugabe, und zwar auf der Seite des Nehmers (die KI-Nehmer legen nichts dazu).
    const zugabeSeite = kredit != null && !kreditHier && (kredit.seite === "bekomme" || a.partner.mensch);
    const offen = karten(seite).filter((k) => !wahl[seite].includes(k.schluessel) && (!kredit || (zugabeSeite && !wahl[seite].length && k.zugabe)));
    const arten = new Map<string, Karte[]>();
    // Was nichts bringt, liegt eingeklappt darunter.
    const leer = offen.filter(nebensache).sort((a, b) => (b.wert?.punkte ?? 0) - (a.wert?.punkte ?? 0));
    for (const k of offen.filter((k) => !nebensache(k)).sort((a, b) => (b.wert?.punkte ?? 0) - (a.wert?.punkte ?? 0))) {
      // Je Art eine Zeile (mit Auswahl, wenn es mehrere gibt); schon Gewähltes derselben Art bleibt wählbar.
      const art = artSchluessel(k.posten);
      arten.set(art, [...(arten.get(art) ?? []), k]);
    }
    return (
      <div className={`halb ${seite}`}>
        <h2>{seite === "gebe" ? "Ich gebe" : "Ich bekomme"}</h2>
        <div className="tablett" data-testid={`gespraech-${seite}`}>
          {kreditHier ? (
            <>
              <button type="button" className="karte" data-testid="kredit-karte" onClick={() => aendern(() => LEER)}>
                <span><b>Kredit {zahl(kredit.betrag)} C</b><small>{rechnung ? `${prozent(rechnung.zins)} % je Saison, ${kredit.laufzeit} Saisons` : offenText}</small></span><i>−</i>
              </button>
              <div className="geld">
                <button type="button" aria-label="weniger leihen" onClick={() => setzeKredit({ betrag: kredit.betrag - 1 })}>−</button>
                <b>{zahl(kredit.betrag)} C</b>
                <button type="button" aria-label="mehr leihen" onClick={() => setzeKredit({ betrag: kredit.betrag + 1 })}>+</button>
                <small>bis {zahl(kreditMax)} C</small>
              </div>
              <div className="geld">
                <button type="button" aria-label="kürzere Laufzeit" onClick={() => setzeKredit({ laufzeit: schritt(-1) })}>−</button>
                <b>{kredit.laufzeit} Saisons</b>
                <button type="button" aria-label="längere Laufzeit" onClick={() => setzeKredit({ laufzeit: schritt(1) })}>+</button>
                <small>Laufzeit</small>
              </div>
            </>
          ) : null}
          {kredit && !kreditHier ? (
            <div className="karte fest">
              <span><b>Zins und Raten</b><small>{rechnung ? (rechnung.rateJeSpieltag != null ? `${zahl(rechnung.gesamtZinsen)} C Zinsen in ${rechnung.ratenGesamt} Raten` : `${zahl(rechnung.gesamtZinsen)} C Zinsen`) : offenText}</small></span>
            </div>
          ) : null}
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
          {einzeln && !gewaehlt(seite).length ? (
            <div className="karte fest">
              <span><b>Keine Gegenzeile</b><small>{einzeln.posten.art === "leihe" ? "Gebühr und Gehalt stehen rechts" : "ihr spielt gegeneinander"}</small></span>
            </div>
          ) : null}
          {gewaehlt(seite).map((k) => (
            <button type="button" className={`karte ${farbe(k)}`} key={k.schluessel} title={hover(k)} onClick={() => weg(seite, k.schluessel)}>
              <Zeile k={k} seite={seite} zeichen="−" />
            </button>
          ))}
        </div>
        {arten.size || (a.kredit && !kredit) || (!kredit && geld(seite) === 0 && geldMax(seite) >= 0.5) ? <span className="dl">Dazulegen</span> : null}
        <div className="kchips">
          {!kredit && geld(seite) === 0 && geldMax(seite) >= 0.5 ? (
            <div className="kchip">
              <button type="button" onClick={() => setzeGeld(seite, Math.min(2, geldMax(seite)))}>
                <span><b>Geld</b><small>bis {zahl(geldMax(seite))} C</small></span><i>+</i>
              </button>
            </div>
          ) : null}
          {[...arten.values()].map((liste) => (
            <div className="kchip" key={liste[0].schluessel}>
              <button type="button" className={farbe(liste[0])} title={hover(liste[0])} onClick={() => dazu(seite, liste[0].schluessel)}>
                <Zeile k={liste[0]} seite={seite} zeichen="+" />
              </button>
              {liste.length > 1 ? (
                <label>
                  andere
                  <select value="" aria-label={`Anderes wählen statt ${liste[0].titel}`} onChange={(e) => e.target.value && dazu(seite, e.target.value)}>
                    <option value="">wählen</option>
                    {liste.slice(1).map((k) => <option key={k.schluessel} value={k.schluessel}>{k.titel}{k.wert ? ` (${punkteText(k.wert)} P.)` : ""}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
          ))}
          {a.kredit && !kredit ? (
            <div className="kchip">
              <button type="button" data-testid={`kredit-${seite}`} onClick={() => nimmKredit(seite)} disabled={a.kredit[seite].max < 1}>
                <span><b>Kredit</b><small>{a.kredit[seite].max >= 1 ? `${seite === "gebe" ? "du verleihst" : "du leihst dir"} bis ${zahl(a.kredit[seite].max)} C` : a.kredit[seite].grund}</small></span><i>+</i>
              </button>
            </div>
          ) : null}
        </div>
        {leer.length ? (
          <details className="nutzlos" data-testid={`nutzlos-${seite}`}>
            <summary>{leer.some((k) => k.wert?.wenig) ? "Wollen sie nicht, zählt aber noch" : seite === "gebe" ? "Bringt ihnen nichts" : "Bringt dir nichts"} ({leer.length})</summary>
            <div>
              {leer.map((k) => (
                <button type="button" key={k.schluessel} title={hover(k)} onClick={() => dazu(seite, k.schluessel)}>
                  <span>{k.titel}</span><b>{k.wert ? punkteText(k.wert) : 0}</b>
                </button>
              ))}
            </div>
          </details>
        ) : null}
      </div>
    );
  };

  const folgen = [
    ...(kredit && (a.kredit?.folge || a.kredit?.fehler) ? [{ schluessel: "kredit", folge: (a.kredit.folge ?? a.kredit.fehler)! }] : []),
    ...[...gewaehlt("gebe"), ...gewaehlt("bekomme")].flatMap((k) => {
      const folge = k.folgePaket && !nurLeihe ? k.folgePaket : k.folge;
      return folge ? [{ schluessel: k.schluessel, folge }] : [];
    }),
  ];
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
          <p className="leise wortbruch" title={a.warnung}>Wer sein Wort bricht, zahlt dafür. ⓘ</p>
          {a.grenze ? <p className="leise">{a.grenze}</p> : null}
          <div className="fuss">
            <button type="button" className="kn" title="Spieler tauschen oder kaufen läuft über den Transfertisch: im Paket liegen keine Spieler (Preisregeln)." onClick={onTransfertisch}>Spieler tauschen: Transfertisch</button>
          </div>
        </section>
      </div>
    </div>
  );
}
