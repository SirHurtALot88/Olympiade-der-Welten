"use client";

/**
 * LEIHE (KM6, Stempel `leihe`, Doku `docs/regeln/leihe.md`), Mockup Klubbeziehungen `#leihe`. Nutzt den Rahmen des Verhandlungstischs
 * (`.atisch`): links der Spieler, in der Mitte der Leihvertrag, rechts die Folgen. Gerechnet und gebucht wird nur auf dem Server
 * (`/api/klub/leihe`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { LEIHE_EREIGNIS, type LeiheRufDaten } from "@/lib/foundation/leihe-ruf";
import type { LeiheAnsicht, LeiheWunsch } from "@/lib/leihe/leihe-ansicht";

import { pronomen } from "@/lib/text/pronomen";

import "../verhandlung/angebots-tisch.css";
import "./leihe.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

export type LeiheSende = (daten: Record<string, unknown>) => Promise<{ success?: boolean; error?: string | null; ansicht?: LeiheAnsicht | null }>;

const zahl = (wert: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wert);

export function LeiheHost({ sende }: { sende: LeiheSende }) {
  const [ruf, setRuf] = useState<LeiheRufDaten | null>(null);
  const sendeRef = useRef(sende);
  useEffect(() => {
    sendeRef.current = sende;
  });
  const stabil = useCallback<LeiheSende>((daten) => sendeRef.current(daten), []);
  useEffect(() => {
    const hoert = (ereignis: Event) => setRuf((ereignis as CustomEvent<LeiheRufDaten>).detail);
    window.addEventListener(LEIHE_EREIGNIS, hoert);
    return () => window.removeEventListener(LEIHE_EREIGNIS, hoert);
  }, []);
  if (!ruf || typeof document === "undefined") return null;
  return createPortal(
    <LeiheFenster key={`${ruf.gegenTeamId}:${ruf.playerId ?? ""}`} ruf={ruf} sende={stabil} onZu={() => setRuf(null)} onKlub={(gegenTeamId, playerId) => setRuf({ gegenTeamId, playerId, richtung: "verleihen" })} />,
    document.body,
  );
}

function Wahl<T extends string | boolean>({ wert, optionen, onWahl }: { wert: T; optionen: Array<[T, string]>; onWahl: (w: T) => void }) {
  return (
    <div className="wahl" style={{ gridTemplateColumns: `repeat(${optionen.length}, 1fr)` }}>
      {optionen.map(([w, text]) => (
        <button type="button" key={text} aria-pressed={wert === w} onClick={() => onWahl(w)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function LeiheFenster({ ruf, sende, onZu, onKlub }: { ruf: LeiheRufDaten; sende: LeiheSende; onZu: () => void; onKlub: (gegenTeamId: string, playerId: string) => void }) {
  const [a, setA] = useState<LeiheAnsicht | null>(null);
  const [wunsch, setWunsch] = useState<LeiheWunsch>({});
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const nummer = useRef(0);
  const partnerRef = useRef(ruf.gegenTeamId);

  const frage = useCallback(
    async (daten: Record<string, unknown>, neu: LeiheWunsch) => {
      const meine = ++nummer.current;
      setLaeuft(true);
      // Nach der Wahl im Ausland gilt der Klub, den der Server gefunden hat.
      const antwort = await sende({ gegenTeamId: partnerRef.current, wunsch: neu, ...daten });
      if (meine !== nummer.current) return;
      setLaeuft(false);
      if (antwort.success && antwort.ansicht) {
        partnerRef.current = antwort.ansicht.partner.teamId;
        setA(antwort.ansicht);
        setMeldung(antwort.ansicht.meldung);
        setFehler(null);
      } else setFehler(antwort.error ?? "Das geht gerade nicht.");
    },
    [sende],
  );

  useEffect(() => {
    void frage({ aktion: "ansicht" }, { playerId: ruf.playerId, richtung: ruf.richtung });
  }, [frage, ruf]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") onZu();
      if (e.code === "Space") e.stopPropagation();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onZu]);
  useZuBeiTeamseite(onZu);

  if (!a) {
    return (
      <div className="atisch leihfenster" data-testid="leihe">
        <div className="atisch-leer">
          <p>{fehler ?? "Es klingelt."}</p>
          <button type="button" className="kn" onClick={onZu}>Zurück</button>
        </div>
      </div>
    );
  }

  const b = a.bedingungen;
  const k = a.kosten;
  const leihen = a.richtung === "leihen";
  const pr = pronomen(a.wahl?.geschlecht);
  const aendern = (teil: LeiheWunsch) => {
    const neu: LeiheWunsch = { richtung: a.richtung, playerId: a.wahl?.id ?? null, gebuehr: b.gebuehr, kaufOptionPreis: b.kaufOption ?? undefined, dauer: b.dauer, gehaltsAnteil: b.gehaltsAnteil, einsatzVersprechen: b.einsatzVersprechen, kaufOption: b.kaufOption != null, rueckruf: b.rueckruf, ...teil };
    // Ein anderer Spieler, Richtung oder Dauer beginnt wieder beim Listenpreis.
    if ("playerId" in teil || "dauer" in teil) {
      neu.gebuehr = undefined;
      neu.kaufOptionPreis = undefined;
    }
    setWunsch(neu);
    void frage({ aktion: "ansicht" }, neu);
  };
  // Abschließen und Verhandeln schicken genau das, was gerade auf dem Tisch liegt.
  const tisch: LeiheWunsch = { richtung: a.richtung, playerId: a.wahl?.id ?? null, gebuehr: b.gebuehr, dauer: b.dauer, gehaltsAnteil: b.gehaltsAnteil, einsatzVersprechen: b.einsatzVersprechen, kaufOption: b.kaufOption != null, kaufOptionPreis: b.kaufOption ?? undefined, rueckruf: b.rueckruf };
  const tu = (daten: Record<string, unknown>) => void frage(daten, tisch);
  const verhandle = () => {
    setWunsch(tisch);
    void frage({ aktion: "verhandeln" }, tisch);
  };
  const knopf = a.partner.mensch ? "Vorschlagen" : leihen ? "Ausleihen" : "Verleihen";

  return (
    <div className="atisch leihfenster" data-testid="leihe" role="dialog" aria-modal="true" aria-label={`Leihe mit ${a.partner.name}`}>
      <header className="kopf">
        {a.partner.logo ? <TeamLink id={a.partner.teamId} als="span" className="durch-link"><OptimizedMediaImage src={a.partner.logo} alt={a.partner.name} className="wappen gross" /></TeamLink> : null}
        <div>
          <span>{a.fenster === "winter" ? "Winterpause" : a.fenster === "sommer" ? "Vor der Saison" : "Leihen"}</span>
          <h2>Leihvertrag mit <TeamLink id={a.partner.teamId} als="span">{a.partner.name}</TeamLink></h2>
        </div>
        <div className="richtung">
          <Wahl wert={a.richtung} optionen={[["leihen", "Ich leihe aus"], ["verleihen", "Ich verleihe"]]} onWahl={(richtung) => aendern({ richtung, playerId: null })} />
        </div>
        <div className="weiter">
          <button type="button" onClick={onZu}>Zurück</button>
          <small>Esc</small>
        </div>
      </header>
      <div className="buehne">
        <section className="t spieler">
          {a.wahl ? (
            <>
              <h2><SpielerLink id={a.wahl.id} als="span">{a.wahl.name}</SpielerLink> will spielen</h2>
              {a.wahl.bild ? <SpielerLink id={a.wahl.id} als="span" className="durch-link"><OptimizedMediaImage src={a.wahl.bild} alt={a.wahl.name} className="gross" loading="eager" /></SpielerLink> : null}
              {a.wahl.bringt ? <p className="bringt">{a.wahl.bringt}</p> : null}
              <dl>
                <div><dt>Alter</dt><dd>{a.wahl.alter ?? "unbekannt"}</dd></div>
                {a.wahl.einsaetze ? <div><dt>Einsätze</dt><dd>{a.wahl.einsaetze}</dd></div> : null}
                <div><dt>Marktwert</dt><dd>{a.wahl.marktwert}</dd></div>
                
              </dl>
            </>
          ) : (
            <h2>{a.richtung === "leihen" ? "Niemand zum Ausleihen" : "Niemand zu verleihen"}</h2>
          )}
          <ul className="liste" aria-label="Spieler wählen">
            {a.spieler.map((s) => (
              <li key={s.id}>
                <button type="button" aria-pressed={s.id === a.wahl?.id} disabled={Boolean(s.sperre)} onClick={() => aendern({ playerId: s.id })}>
                  {s.bild ? <SpielerLink id={s.id} als="span" className="durch-link"><OptimizedMediaImage src={s.bild} alt="" className="klein" /></SpielerLink> : <span className="klein" />}
                  <span>
                    <b><SpielerLink id={s.id} als="span">{s.name}</SpielerLink></b>
                    <small>{s.sperre ?? [s.nichtHin ? "will nicht dorthin" : null, `${s.alter ?? "?"} Jahre`, s.staerkste, s.einsaetze].filter(Boolean).join(" · ")}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="t mitte">
          {a.wahl ? (
            <>
              <div className="pk">
                <span><b>Wie lange</b><small>{a.ausland ? "mit dem Ausland immer bis Saisonende" : b.rueckruf ? "Rückruf im Winter vereinbart" : "Rückruf nur, wenn vereinbart"}</small></span>
                {b.winterMoeglich ? (
                  <Wahl wert={b.dauer} optionen={[["winter", "Bis zum Winter"], ["saisonende", "Ganze Saison"]]} onWahl={(dauer) => aendern({ dauer })} />
                ) : (
                  <Wahl wert="saisonende" optionen={[["saisonende", "Bis Saisonende"]]} onWahl={() => undefined} />
                )}
              </div>
              {b.winterMoeglich && b.dauer === "saisonende" ? (
                <div className="pk">
                  <span><b>Rückruf im Winter</b><small>der Verleiher darf {pr.ihn} holen</small></span>
                  <Wahl wert={b.rueckruf} optionen={[[false, "Nein"], [true, "Vereinbart"]]} onWahl={(rueckruf) => aendern({ rueckruf })} />
                </div>
              ) : null}
              <div className="pk">
                <span><b>Leihgebühr</b><small>zahlt der Ausleiher sofort</small></span>
                <div className="reg">
                  <button type="button" aria-label="Weniger Leihgebühr" onClick={() => aendern({ gebuehr: Math.max(0, Math.round(b.gebuehr * 10 - 1) / 10) })}>−</button>
                  <output className="betrag">{zahl(b.gebuehr)} C</output>
                  <button type="button" aria-label="Mehr Leihgebühr" onClick={() => aendern({ gebuehr: Math.round(b.gebuehr * 10 + 1) / 10 })}>+</button>
                </div>
              </div>
              <div className="pk">
                <span><b>Wer zahlt {pr.sein()} Gehalt</b><small>{k ? `${zahl(k.gehaltJeSaison)} C je Saison` : ""}</small></span>
                <div className="reg">
                  <button type="button" aria-label="Weniger Gehaltsanteil" onClick={() => aendern({ gehaltsAnteil: Math.max(0.5, b.gehaltsAnteil - 0.1) })}>−</button>
                  <div className="sch"><i style={{ width: `${Math.round(b.gehaltsAnteil * 100)}%` }} /></div>
                  <button type="button" aria-label="Mehr Gehaltsanteil" onClick={() => aendern({ gehaltsAnteil: Math.min(1, b.gehaltsAnteil + 0.1) })}>+</button>
                  <output>Ausleiher {Math.round(b.gehaltsAnteil * 100)} %</output>
                </div>
              </div>
              <div className="pk">
                <span><b>Einsätze versprechen?</b><small>gehalten: halbe Gebühr zurück</small></span>
                <Wahl wert={b.einsatzVersprechen} optionen={[[false, "Nein"], [true, `${pr.Er} spielt oft`]]} onWahl={(einsatzVersprechen) => aendern({ einsatzVersprechen })} />
              </div>
              {b.optionPreis != null ? (
                <div className="pk">
                  <span><b>Kaufoption im Sommer</b><small>nur wenn {pr.er} es auch will</small></span>
                  <Wahl wert={b.kaufOption != null} optionen={[[false, "Keine"], [true, `Für ${b.optionPreis} C`]]} onWahl={(kaufOption) => aendern({ kaufOption })} />
                </div>
              ) : null}
              {k ? (
                <div className="kosten">
                  <div><small>Leihgebühr, sofort</small><b>{zahl(k.gebuehr)} C</b></div>
                  <em>+</em>
                  <div><small>Gehalt für die Zeit</small><b>{zahl(k.gehaltAusleiher)} C</b></div>
                  <em>=</em>
                  <div><small>{leihen ? "Kostet dich" : "Kostet den Ausleiher"}</small><b className="gold">{zahl(k.summe)} C</b></div>
                  <p>{b.einsatzVersprechen ? `Spielt ${pr.er} oft, gibt es ${zahl(k.haelfte)} C zurück. Sitzt ${pr.er} nur, kostet es ${zahl(k.gebuehr)} C extra.` : "Ohne Versprechen gibt es nichts zurück."}</p>
                </div>
              ) : null}
            </>
          ) : (
            <p className="leer">{a.sperre}</p>
          )}
          <div className="plaetze">
            <div>
              <h2>{leihen ? "Dein Kader" : a.kader.ausleiher}</h2>
              <small>{a.kader.eigene} von {a.kader.max} Plätzen, dazu {a.kader.plaetze} Zusatzplätze</small>
            </div>
            <div className="balken" aria-hidden="true">
              {Array.from({ length: a.kader.max + a.kader.plaetze }, (_, i) => (
                <i key={i} className={i < a.kader.eigene ? "eigen" : i >= a.kader.max && i - a.kader.max < a.kader.geliehen.length ? "leih" : ""} />
              ))}
            </div>
            {a.kader.geliehen.map((g, i) => (
              <div className="zus" key={`${g.name}-${i}`}>
                {g.bild ? <OptimizedMediaImage src={g.bild} alt={g.name} className="ge" /> : null}
                <span><b>{g.name}</b><small>geliehen</small></span>
              </div>
            ))}
          </div>
          {k ? <p className="leise">{k.apron}</p> : null}
        </section>

        <section className="t rechts">
          {a.klubWahl.length > 1 ? (
            <>
              <h2>Wohin im Ausland</h2>
              <ul className="klubwahl" aria-label="Auslandsklub wählen">
                {a.klubWahl.map((klub) => (
                  <li key={klub.teamId}>
                    <button type="button" aria-pressed={klub.teamId === a.partner.teamId} onClick={() => onKlub(klub.teamId, a.wahl?.id ?? "")}>
                      <b><TeamLink id={klub.teamId} als="span">{klub.name}</TeamLink></b>
                      <small>{klub.satz}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {/* Mit laufenden Leihen wird es eng: dann weicht die Erklärung, damit der Knopf unten ganz bleibt. */}
          {a.laufend.length || !a.wahl ? null : (
            <>
            <h2>Was beide davon haben</h2>
            <ul className="folgen">
              <li><b>{leihen ? "Du" : a.partner.name}</b> {leihen ? `bekommst Verstärkung, ohne ${pr.ihn} zu kaufen.` : `bekommen Verstärkung, ohne ${pr.ihn} zu kaufen.`}</li>
              <li><b>{leihen ? a.partner.name : "Du"}</b> {leihen ? `bekommen ${pr.ihn} mit Spielpraxis zurück.` : `bekommst ${pr.ihn} mit Spielpraxis zurück.`}</li>
              {a.wahl && !a.sperre ? <li><b>{a.wahl.name}</b> spielt endlich. Punkte und Medaillen gehören {pr.ihm}.</li> : null}
            </ul>
            </>
          )}
          <h2>Geliehen heißt geliehen</h2>
          <p className="leise">
            {a.ausland && !leihen
              ? `Verkaufen und weiterverleihen geht nicht. Im Ausland trainiert ${pr.er} nicht bei dir, ${pr.er} entwickelt sich dort mit ${pr.sein("en")} Einsätzen.`
              : a.wahl
                ? `Verkaufen und weiterverleihen geht nicht. ${pr.Sein("e")} Entwicklung nimmt ${pr.er} mit nach Hause.`
                : "Verkaufen und weiterverleihen geht nicht. Die Entwicklung geht mit zum eigenen Klub zurück."}
          </p>
          {a.laufend.length ? (
            <>
              <h2>Deine Leihen</h2>
              <ul className="laufend">
                {a.laufend.map((l) => (
                  <li key={l.playerId}>
                    <b><SpielerLink id={l.playerId} als="span">{l.name}</SpielerLink></b>
                    <small>{l.richtung === "leihen" ? "von" : "an"} {l.klub}, {l.bis}, {l.einsaetze}</small>
                    {l.rueckruf ? <button type="button" className="kn" onClick={() => tu({ aktion: "rueckruf", playerId: l.playerId })}>Zurückholen</button> : null}
                    {l.kaufOption != null ? (
                      l.optionGezogen ? (
                        <small>Kaufoption gezogen.</small>
                      ) : (
                        <>
                          <button type="button" className="kn" disabled={Boolean(l.optionSperre)} onClick={() => tu({ aktion: "kaufoption", playerId: l.playerId })}>Für {l.kaufOption} C behalten</button>
                          {l.optionSperre ? <small>{l.optionSperre}</small> : null}
                        </>
                      )
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {a.angebote.map((o) => (
            <div className="angebot" key={o.id}>
              <p>{o.satz}</p>
              {o.eigen ? null : <button type="button" className="kn" onClick={() => tu({ aktion: "annehmen", angebotId: o.id })}>Annehmen</button>}
              <button type="button" className="kn" onClick={() => tu({ aktion: "ablehnen", angebotId: o.id })}>{o.eigen ? "Zurückziehen" : "Ablehnen"}</button>
            </div>
          ))}
          <div className="fuss">
            {meldung ? <p className="gut" role="status">{meldung}</p> : null}
            {a.sperre && a.sperre !== a.antwort?.spruch ? <p className="nein" role="alert">{a.sperre}</p> : null}
            {a.antwort && a.wahl ? (
              <div className={`manager ${fehler ? "gegen" : a.antwort.art}`}>
                <header>
                  <div className="gb">
                    {a.partner.bild ? (
                      <OptimizedMediaImage src={a.partner.bild} alt={a.partner.manager} className="gmbild" loading="eager" />
                    ) : a.partner.logo ? (
                      <TeamLink id={a.partner.teamId} als="span" className="durch-link"><OptimizedMediaImage src={a.partner.logo} alt={a.partner.name} className="gmbild wappenbild" loading="eager" /></TeamLink>
                    ) : null}
                  </div>
                  <b>{a.partner.manager}</b>
                </header>
                <p className="sagt" data-testid="leihe-antwort">„{fehler ?? a.antwort.spruch}“</p>
                <div className="zwei">
                  <button type="button" className="kn" data-testid="leihe-verhandeln" disabled={laeuft || Boolean(a.sperre)} onClick={verhandle}>Verhandeln</button>
                  <button type="button" className="kn" onClick={onZu}>Absagen</button>
                </div>
              </div>
            ) : fehler ? (
              <p className="nein" role="alert">{fehler}</p>
            ) : null}
            <button type="button" className="haupt" data-testid="leihe-abschliessen" disabled={laeuft || Boolean(a.sperre) || !a.wahl} onClick={() => tu({ aktion: "vorschlagen" })}>
              {knopf}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
