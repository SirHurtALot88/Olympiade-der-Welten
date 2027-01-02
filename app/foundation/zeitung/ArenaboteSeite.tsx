"use client";

/**
 * DER ARENABOTE (22.12.). Vorlage: public/mockups/ereignis-katalog-21-12.html?szene=zeitung, Konzept
 * docs/design/ereignis-katalog-21-12.md Abschnitt 9. Reine Leseseite: die Ausgabe baut der Server (`/api/zeitung`) aus dem
 * vollen Spielstand; einziger Schreibweg ist „merken“ auf die Merkliste des aktiven Teams (ueber den Spielstand der Schale).
 * Mehrspieler: eine Zeitung fuer alle; `ownTeamId` (= `activeManagerTeamId`) zaehlt nur fuer „merken“.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getScoutingWatchlistForTeam } from "@/lib/scouting/scouting-watchlist-service";
import { ZONEN_NAME } from "@/lib/season/saisonstand-liga-modell";
import { teileAuf } from "@/lib/zeitung/seiten";
import type { Ausgabe, AusblickLiga, Bild, Blatt, Meldung, Text } from "@/lib/zeitung/typen";

import { NamenKarte } from "@/app/foundation/shared/NamenText";
import "./arenabote.css";

export type ArenaboteSeiteProps = {
  gameState: GameState;
  ownTeamId: string | null;
  saveId: string | null;
  onOpenTeam: (teamId: string) => void;
  onOpenPlayer: (playerId: string) => void;
  onMerken: (playerId: string) => void;
  onScouting: () => void;
};

/** So viele Ausgaben stehen zum Zurueckblaettern oben in der Seite; die Halbzeit-Sonderausgabe bleibt zusaetzlich erreichbar. */
const WAHL_ANZAHL = 6;

const SONDERAUSGABE = { draft: "Draft-Sonderausgabe", halbzeit: "Halbzeit-Sonderausgabe", saisonende: "Schlussausgabe", normal: null } as const;

/**
 * Die Ausgaben sind verschieden lang: die Schrift der Seite wird so gross gewaehlt, dass der Inhalt das Blatt gerade fuellt
 * (hoechstens 18 % ueber, mindestens 34 % unter der Grundgroesse aus dem CSS), damit unten keine Luecken bleiben und nichts
 * abgeschnitten wird.
 */
function useBlattFuellen(anlass: unknown) {
  const blatt = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = blatt.current;
    if (!el) return;
    const fuellen = () => {
      el.style.fontSize = "";
      const grund = parseFloat(getComputedStyle(el).fontSize);
      let unten = grund * 0.66;
      let oben = grund * 1.18;
      for (let i = 0; i < 8; i += 1) {
        const mitte = (unten + oben) / 2;
        el.style.fontSize = `${mitte}px`;
        if (el.scrollHeight > el.clientHeight) oben = mitte;
        else unten = mitte;
      }
      el.style.fontSize = `${unten}px`;
    };
    fuellen();
    // Nach den Hausschriften und bei geaenderter Blattgroesse neu messen (die Hoehe folgt dem Kopf erst nach dem Fenster).
    void document.fonts?.ready.then(fuellen);
    const groesse = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fuellen);
    groesse?.observe(el);
    return () => groesse?.disconnect();
  }, [anlass]);
  return blatt;
}

type Ziele = Pick<ArenaboteSeiteProps, "onOpenTeam" | "onOpenPlayer">;

/** Fliesstext mit anklickbaren Namen; hinter dem Spielernamen steht das Klubkuerzel. */
function Schrift({ text, ziele }: { text: Text; ziele: Ziele }) {
  // Satzzeichen direkt nach einem Namen bleiben am Namen haengen und rutschen nicht allein in die naechste Zeile.
  const zeichen = (s: Text[number] | undefined) => (typeof s === "string" ? (/^[.,:;!?)“]+/.exec(s)?.[0] ?? "") : "");
  return (
    <>
      {text.map((s, i) =>
        typeof s === "string" ? (
          <span key={i}>{i > 0 && typeof text[i - 1] !== "string" ? s.slice(zeichen(s).length) : s}</span>
        ) : (
          <span key={i} className={`arb-halt${s.info ? " mit-karte" : ""}`}>
            <button type="button" className="arb-name" onClick={() => (s.art === "spieler" ? ziele.onOpenPlayer(s.id) : ziele.onOpenTeam(s.klubId ?? s.id))}>
              {s.name}
            </button>
            {s.kuerzel ? <small className="arb-kz"> {s.kuerzel}</small> : null}
            {zeichen(text[i + 1])}
            {s.art !== "klub" && s.info ? <NamenKarte name={s.name} info={s.info} /> : null}
          </span>
        ),
      )}
    </>
  );
}

function Name({ art, id, name, kuerzel, ziele }: { art: "spieler" | "klub"; id: string; name: string; kuerzel?: string; ziele: Ziele }) {
  return <Schrift text={[{ art, id, name, ...(kuerzel ? { kuerzel } : {}) }]} ziele={ziele} />;
}

/** Portraet bzw. Wappen; ein Klick oeffnet die Akte. */
function Gesicht({ bild, klasse, ziele }: { bild: Bild; klasse: string; ziele: Ziele }) {
  return (
    <button
      type="button"
      className="arb-gesicht"
      aria-label={bild.art === "spieler" ? "Spielerprofil öffnen" : "Klub öffnen"}
      onClick={() => (bild.art === "spieler" ? ziele.onOpenPlayer(bild.id) : ziele.onOpenTeam(bild.id))}
    >
      <OptimizedMediaImage src={bild.src} alt="" className={`arb-bild ${klasse}${bild.art === "klub" ? " logo" : ""}`} onErrorClassName={`arb-bild ${klasse} arb-initialen`} fallbackLabel={bild.initialen} />
    </button>
  );
}

const klubBild = (k: { id: string; name: string; logo: string | null }): Bild => ({ art: "klub", id: k.id, src: k.logo, initialen: k.name.slice(0, 2).toUpperCase() });

const punkte = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const cbetrag = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;

function Pfeil({ sprung }: { sprung: number }) {
  return sprung ? <i className={sprung > 0 ? "hoch" : "runter"}>{sprung > 0 ? `▲${sprung}` : `▼${-sprung}`}</i> : null;
}

function Balken({ titel, zeilen, ziele }: { titel?: string; zeilen: Array<{ name: Text; wert: string; anteil: number; jetzt?: boolean; tipp?: ReactNode }>; ziele: Ziele }) {
  return (
    <div className="arb-balken-liste">
      {titel ? <div className="arb-rubrik">{titel}</div> : null}
      {zeilen.map((z, i) => (
        <div key={i} className={`arb-bz${z.jetzt ? " jetzt" : ""}${z.tipp ? " mit-tipp" : ""}`} tabIndex={z.tipp ? 0 : undefined}>
          <span>
            <Schrift text={z.name} ziele={ziele} />
          </span>
          <i style={{ width: `${Math.max(3, Math.round(z.anteil * 100))}%` }} />
          <b>{z.wert}</b>
          {z.tipp ? <div className="arb-tipp">{z.tipp}</div> : null}
        </div>
      ))}
    </div>
  );
}

function Weg({ weg, ziele }: { weg: NonNullable<Meldung["weg"]>; ziele: Ziele }) {
  const seite = (k: typeof weg.von) => (
    <div>
      <Gesicht bild={klubBild(k)} klasse="wappen" ziele={ziele} />
      <b>
        <Name art="klub" id={k.id} name={k.name} ziele={ziele} />
      </b>
      {k.zusatz ? <small>{k.zusatz}</small> : null}
    </div>
  );
  return (
    <div className="arb-weg">
      {seite(weg.von)}
      <div className="preis">
        {weg.preis}
        <i>→</i>
      </div>
      {seite(weg.zu)}
    </div>
  );
}

function Duell({ duell, ziele }: { duell: NonNullable<Meldung["duell"]>; ziele: Ziele }) {
  return (
    <div className="arb-duell">
      <Gesicht bild={klubBild(duell.a)} klasse="wappen" ziele={ziele} />
      <b>
        <Name art="klub" id={duell.a.id} name={duell.a.name} ziele={ziele} />
      </b>
      <strong>{duell.stand}</strong>
      <b className="rechts">
        <Name art="klub" id={duell.b.id} name={duell.b.name} ziele={ziele} />
      </b>
      <Gesicht bild={klubBild(duell.b)} klasse="wappen" ziele={ziele} />
    </div>
  );
}

/** „Woher der Vorsprung kam“: Balken ohne Zahlen. Voll = fuer den Sieger, schraffiert = fuer den Verlierer. */
function WarumBlock({ m }: { m: Meldung }) {
  if (!m.warum) return null;
  return (
    <div className="arb-warum">
      {m.warum.zeilen.slice(0, 3).map((z) => (
        <div key={z.name} className={`arb-wz ${z.seite}${z.haupt ? " haupt" : ""}`}>
          <b>{z.name}</b>
          <span className="arb-balken">
            <i style={{ width: `${Math.round(z.anteil * 100)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

type Knopf = (m: Meldung) => ReactNode;

function Liste({ m, ziele, hoechstens }: { m: Meldung; ziele: Ziele; hoechstens: number }) {
  if (!m.liste) return null;
  return (
    <>
      <ol className="arb-liste">
        {m.liste.zeilen.slice(0, hoechstens).map((z, i) => (
          <li key={i} className={z.kopf ? "kopf" : undefined}>
            {z.bild ? <Gesicht bild={z.bild} klasse="mini" ziele={ziele} /> : null}
            <span className="n">
              <Schrift text={z.name} ziele={ziele} />
              {z.zusatz.length ? (
                <em>
                  {" · "}
                  <Schrift text={z.zusatz} ziele={ziele} />
                </em>
              ) : null}
            </span>
            <b>{z.wert}</b>
          </li>
        ))}
      </ol>
      {m.liste.fuss ? <p className="arb-klein">{m.liste.fuss}</p> : null}
    </>
  );
}

/** Eine Meldung: immer mit Bild, Wappen-Duell bzw. Von-nach-Kasten, wo es passt. */
function Artikel({ m, ziele, knopf, groesse }: { m: Meldung; ziele: Ziele; knopf: Knopf; groesse: "gross" | "mittel" | "klein" }) {
  const titel = (
    <h3>
      <Schrift text={m.titel} ziele={ziele} />
    </h3>
  );
  const grund = m.grund ? (
    <p className="arb-grund">
      <Schrift text={m.grund} ziele={ziele} />
    </p>
  ) : null;
  const absaetze = (liste: Text[]) =>
    liste.map((t, i) => (
      <p key={i}>
        <Schrift text={t} ziele={ziele} />
      </p>
    ));
  const zitat =
    groesse !== "klein" && m.zitat ? (
      <div className="arb-zitat">
        „{m.zitat.text}“ <Schrift text={m.zitat.von} ziele={ziele} />
      </div>
    ) : null;
  const duell = m.duell && groesse !== "klein" ? <Duell duell={m.duell} ziele={ziele} /> : null;
  if (groesse === "gross") {
    const [erster, ...rest] = m.text;
    const rechts = m.weg || m.balken || m.warum;
    return (
      <article className="arb-gross" data-z={m.z}>
        {m.bild ? <Gesicht bild={m.bild} klasse="held" ziele={ziele} /> : null}
        <div>
          <div className="arb-rubrik">{m.rubrik.replace(/^Aufmacher · /, "")}</div>
          {titel}
          {grund}
          {duell}
          {erster ? absaetze([erster]) : null}
          <div className={rechts ? "arb-zweit" : undefined}>
            <div>
              {absaetze(rest)}
              <Liste m={m} ziele={ziele} hoechstens={5} />
              {zitat}
              {m.lore && groesse === "gross" ? (
                <div className="arb-person">
                  <div className="arb-rubrik">Wer ist das?</div>
                  <p>
                    <Schrift text={typeof m.lore === "string" ? [m.lore] : m.lore} ziele={ziele} />
                  </p>
                </div>
              ) : null}
              {knopf(m)}
            </div>
            {rechts ? (
              <div>
                {m.weg ? <Weg weg={m.weg} ziele={ziele} /> : null}
                {m.balken ? <Balken titel={m.balken.titel} zeilen={m.balken.zeilen} ziele={ziele} /> : null}
                <WarumBlock m={m} />
              </div>
            ) : null}
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className={`arb-art ${groesse}`} data-z={m.z}>
      <div className="arb-rubrik">{m.rubrik.replace(/^Aufmacher · /, "")}</div>
      <div className={m.bild && !duell ? "arb-mitbild" : undefined}>
        {m.bild && !duell ? <Gesicht bild={m.bild} klasse={groesse === "klein" ? "klein" : "mittel"} ziele={ziele} /> : null}
        <div>
          {titel}
          {grund}
          {duell}
          {absaetze(groesse === "klein" ? m.text.slice(0, 1) : m.text.slice(0, 2))}
          {groesse === "mittel" ? <Liste m={m} ziele={ziele} hoechstens={3} /> : null}
          {zitat}
          {knopf(m)}
        </div>
      </div>
    </article>
  );
}

function Tabelle({ titel, t, ziele }: { titel: string; t: Blatt["tabellen"][number]["zeilen"]; ziele: Ziele }) {
  return (
    <div>
      <div className="arb-rubrik">{titel}</div>
      <table className="arb-tabelle">
        <tbody>
          {t.map((z) => (
            <tr key={z.id}>
              <td>{z.rang}</td>
              <td>
                <Name art="klub" id={z.id} name={z.name} ziele={ziele} />
                <Pfeil sprung={z.sprung} />
              </td>
              <td>{punkte(z.punkte)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ligaName = (liga: number | null) => (liga ? `Liga ${liga}` : "Liga");

/** Das wechselnde Feld neben der Titelgeschichte; jede Art sieht ein wenig anders aus. */
function Feld({ u, ziele }: { u: NonNullable<Blatt["ueberraschung"]>; ziele: Ziele }) {
  return (
    <aside className={`arb-feld ${u.art}`} data-testid="arb-feld" data-art={u.art}>
      <div className="arb-rubrik">{u.rubrik}</div>
      {u.bild ? <Gesicht bild={u.bild} klasse="mittel" ziele={ziele} /> : null}
      <div className="gross">
        <Schrift text={u.gross} ziele={ziele} />
      </div>
      {u.unterschrift ? (
        <p className="von">
          <Schrift text={u.unterschrift} ziele={ziele} />
        </p>
      ) : null}
      {u.text.map((t, i) => (
        <p key={i}>
          <Schrift text={t} ziele={ziele} />
        </p>
      ))}
    </aside>
  );
}

function Titelseite({ a, b, ziele, knopf, zeige }: { a: Ausgabe; b: Blatt; ziele: Ziele; knopf: Knopf; zeige: (s: Seite) => void }) {
  const s = teileAuf(a.meldungen);
  const [haupt, zweite] = b.tabellen;
  const seiteVon = (m: Meldung): { ressort: string; seite: Seite } =>
    s.markt.includes(m) ? { ressort: "Markt · Seite 3", seite: "markt" } : s.menschen.includes(m) ? { ressort: "Menschen · Seite 4", seite: "markt" } : { ressort: "Sport · Seite 2", seite: "sport" };
  return (
    <div className="arb-titelseite">
      <div className="arb-links">
        <div className={`arb-oben${b.ueberraschung ? "" : " allein"}`}>
          {s.aufmacher ? <Artikel m={s.aufmacher} ziele={ziele} knopf={knopf} groesse="gross" /> : <div />}
          {b.ueberraschung ? <Feld u={b.ueberraschung} ziele={ziele} /> : null}
        </div>
        {s.mitte.length ? (
          <div className={`arb-zeile mitte n${s.mitte.length}`}>
            {s.mitte.map((m) => (
              <div key={m.z} className="arb-sp">
                <Artikel m={m} ziele={ziele} knopf={knopf} groesse="mittel" />
              </div>
            ))}
          </div>
        ) : null}
        <div className="arb-innen">
          {s.anreisser.map((m) => {
            const h = seiteVon(m);
            return (
              <div key={m.z} className="arb-sp">
                <button type="button" className="arb-rubrik" onClick={() => zeige(h.seite)}>
                  {h.ressort}
                </button>
                <b>
                  <Schrift text={m.titel} ziele={ziele} />
                </b>
                {m.text[0] ? (
                  <span className="arb-grund">
                    <Schrift text={m.text[0]} ziele={ziele} />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      <aside className="arb-sp arb-rand-tabellen">
        {haupt ? <Tabelle titel={`${ligaName(haupt.liga)} nach Spieltag ${a.spieltag}`} t={a.beide ? haupt.zeilen.slice(0, 10) : haupt.zeilen} ziele={ziele} /> : null}
        {zweite ? <Tabelle titel={a.beide ? ligaName(zweite.liga) : `${ligaName(zweite.liga)}, die Spitze`} t={zweite.zeilen.slice(0, a.beide ? 10 : 5)} ziele={ziele} /> : null}
      </aside>
    </div>
  );
}

function Sportseite({ a, b, ziele, knopf }: { a: Ausgabe; b: Blatt; ziele: Ziele; knopf: Knopf }) {
  const s = teileAuf(a.meldungen);
  const frei = s.sport.filter((m) => !s.mitte.includes(m) && m !== s.aufmacher);
  const vorschau = frei.find((m) => m.z.startsWith("Z14"));
  const [gross, ...rest] = frei.filter((m) => m !== vorschau);
  const klein = rest.slice(0, 6);
  return (
    <div className="arb-doppel">
      <div className="arb-halb">
        <div className="arb-ressort">
          <b>Sport</b>
        </div>
        {gross ? <Artikel m={gross} ziele={ziele} knopf={knopf} groesse="gross" /> : null}
        <div className="arb-zeile zwei">
          {b.ergebnisse.map((l) => (
            <div key={l.liga ?? 0}>
              <div className="arb-rubrik">Alle Ergebnisse · {ligaName(l.liga)}</div>
              <table className="arb-ergebnisse">
                <tbody>
                  {l.paarungen.map((p) => (
                    <tr key={p.a.id}>
                      <td>
                        <Name art="klub" id={p.a.id} name={p.a.name} ziele={ziele} />
                      </td>
                      <td>{p.stand}</td>
                      <td>
                        <Name art="klub" id={p.b.id} name={p.b.name} ziele={ziele} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
        {klein.length ? (
          <div className="arb-zeile drei">
            {klein.map((m) => (
              <div key={m.z} className="arb-sp">
                <Artikel m={m} ziele={ziele} knopf={knopf} groesse="klein" />
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <div className="arb-halb oben">
        <div className="arb-ressort">
          <b>Tabellen</b>
          <span>Pfeile: Plätze seit dem letzten Spieltag</span>
        </div>
        <div className="arb-zeile zwei ohne">
          {b.tabellen.map((t) => (
            <Tabelle key={t.liga ?? 0} titel={ligaName(t.liga)} t={t.zeilen} ziele={ziele} />
          ))}
        </div>
        <div className="arb-zeile zwei">
          <div>
            <div className="arb-rubrik">Die Besten des Spieltags</div>
            <table className="arb-liste-tabelle">
              <tbody>
                {b.beste.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Gesicht bild={p.bild} klasse="mini" ziele={ziele} />
                      <Name art="spieler" id={p.id} name={p.name} kuerzel={p.kuerzel} ziele={ziele} />
                    </td>
                    <td>{punkte(p.pp)} PP</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="arb-sp">
            {vorschau ? (
              <Artikel m={vorschau} ziele={ziele} knopf={knopf} groesse="mittel" />
            ) : b.morgen ? (
              <>
                <div className="arb-rubrik">Vorschau · {b.morgen.disziplinen}</div>
                <h3>
                  <Schrift text={b.morgen.titel} ziele={ziele} />
                </h3>
                {b.morgen.text.slice(0, 1).map((t, i) => (
                  <p key={i}>
                    <Schrift text={t} ziele={ziele} />
                  </p>
                ))}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function WechselTabelle({ zeilen, ziele }: { zeilen: Blatt["markt"]["zeilen"]; ziele: Ziele }) {
  return (
    <table className="arb-wechsel">
      <thead>
        <tr>
          <th>Spieler</th>
          <th>Von</th>
          <th>Nach</th>
          <th>Einig seit</th>
          <th>Ablöse</th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map((z) => (
          <tr key={`${z.spieler.id}-${z.zu.id}`} className={z.neu ? "neu" : undefined}>
            <td>
              <Gesicht bild={z.spieler.bild} klasse="mini" ziele={ziele} />
              <Name art="spieler" id={z.spieler.id} name={z.spieler.name} ziele={ziele} />
              {z.neu ? <span className="arb-marke">NEU</span> : null}
            </td>
            <td>{z.von ? <Name art="klub" id={z.von.id} name={z.von.name} ziele={ziele} /> : "ohne Klub"}</td>
            <td>
              <Name art="klub" id={z.zu.id} name={z.zu.name} ziele={ziele} />
              {z.zu.land ? `, ${z.zu.land}` : ""}
            </td>
            <td>Spieltag {z.tag}</td>
            <td>{cbetrag(z.betrag)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Marktseite({ a, b, ziele, knopf }: { a: Ausgabe; b: Blatt; ziele: Ziele; knopf: Knopf }) {
  const s = teileAuf(a.meldungen);
  const markt = s.markt.filter((m) => !s.mitte.includes(m) && m !== s.aufmacher);
  const dort = markt.find((m) => m.z.startsWith("T03"));
  const geschichten = markt.filter((m) => m !== dort).slice(0, 4);
  // Steht alles Menschliche schon vorn, erzaehlt die Seite es trotzdem noch einmal, statt leer zu bleiben.
  const uebrige = s.menschen.filter((m) => !s.mitte.includes(m) && m !== s.aufmacher);
  const menschen = (uebrige.length ? uebrige : s.menschen).slice(0, 3);
  const hoechsteAbgabe = b.markt.abgeber[0]?.summe ?? 1;
  const hoechstesZiel = b.welt.ziele[0]?.anzahl ?? 1;
  const neu = b.markt.zeilen.filter((z) => z.neu);
  return (
    <div className="arb-doppel">
      <div className="arb-halb">
        <div className="arb-ressort">
          <b>Markt und Klubs</b>
          <span>{a.spieltag < a.halbzeit ? `Halbzeit ist in ${a.halbzeit - a.spieltag === 1 ? "einem Spieltag" : `${a.halbzeit - a.spieltag} Spieltagen`}` : ""}</span>
        </div>
        {b.markt.anzahl ? (
          <div>
            <h2>{b.markt.anzahl === 1 ? "Ein Wechsel ist fest" : `${b.markt.anzahl} Wechsel sind fest`}</h2>
            <p>
              Zusammen {cbetrag(b.markt.summe)}. {b.markt.ausland ? `${b.markt.ausland} davon gehen ins Ausland.` : ""} {neu.length ? <>Neu dabei: <Schrift text={[...neu.flatMap((z, i): Text => [...(i ? [", "] : []), { art: "spieler", id: z.spieler.id, name: z.spieler.name }]), "."]} ziele={ziele} /></> : null}
            </p>
            <WechselTabelle zeilen={b.markt.zeilen} ziele={ziele} />
          </div>
        ) : (
          <p className="arb-klein">Noch ist kein Wechsel fest.</p>
        )}
        {geschichten.length ? (
          <div className="arb-zeile zwei">
            {geschichten.map((m) => (
              <div key={m.z} className="arb-sp">
                <Artikel m={m} ziele={ziele} knopf={knopf} groesse={geschichten.length > 2 ? "klein" : "mittel"} />
              </div>
            ))}
          </div>
        ) : null}
        <div className="arb-zeile zwei">
          {b.markt.abgeber.length ? (
            <div>
              <Balken titel="Wer am meisten abgibt" zeilen={b.markt.abgeber.map((k) => ({ name: [{ art: "klub" as const, id: k.id, name: k.name }], wert: cbetrag(k.summe), anteil: k.summe / hoechsteAbgabe }))} ziele={ziele} />
            </div>
          ) : null}
          {b.markt.gebaut.length ? (
            <div className="arb-sp">
              <div className="arb-rubrik">Baustellen und Neubauten</div>
              {b.markt.gebaut.map((t, i) => (
                <p key={i}>
                  <Schrift text={t} ziele={ziele} />
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="arb-halb">
        <div className="arb-ressort">
          <b>Aus der Welt</b>
          <span>Die ersten Ligen im Ausland</span>
        </div>
        <div className="arb-welt">
          {b.welt.ligen.map((l) => (
            <div key={l.land}>
              <h4>{l.land}</h4>
              <ol>
                {l.zeilen.map((z) => (
                  <li key={z.id}>
                    <Gesicht bild={klubBild(z)} klasse="logo-mini" ziele={ziele} />
                    <span className="n">
                      <Name art="klub" id={z.id} name={z.name} ziele={ziele} />
                      <Pfeil sprung={z.sprung} />
                    </span>
                    <b>{punkte(z.punkte)}</b>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div className="arb-zeile zwei">
          <div>
            {dort ? <Artikel m={dort} ziele={ziele} knopf={knopf} groesse="mittel" /> : null}
            {b.welt.ziele.length ? <Balken titel="Wohin es unsere Spieler zieht" zeilen={b.welt.ziele.map((z) => ({
              name: [z.land],
              wert: String(z.anzahl),
              anteil: z.anzahl / hoechstesZiel,
              tipp: (
                <>
                  <div className="arb-rubrik">Nach {z.land}{z.anzahl > z.spieler.length ? `: die ${z.spieler.length} teuersten` : ""}</div>
                  {z.spieler.map((s) => (
                    <div key={s.id} className="arb-tipp-zeile">
                      <span>
                        <Schrift text={[{ art: "spieler" as const, id: s.id, name: s.name }]} ziele={ziele} />
                      </span>
                      <b>{cbetrag(s.abloese)}</b>
                    </div>
                  ))}
                </>
              ),
            }))} ziele={ziele} /> : null}
          </div>
          {b.welt.besten.length ? (
            <div className="arb-sp">
              <div className="arb-rubrik">Die Besten im Ausland</div>
              <table className="arb-liste-tabelle">
                <tbody>
                  {b.welt.besten.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Gesicht bild={p.bild} klasse="mini" ziele={ziele} />
                        <Name art="spieler" id={p.id} name={p.name} kuerzel={p.kuerzel} ziele={ziele} />
                      </td>
                      <td>{punkte(p.pp)} PP</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
        <div className="arb-ressort">
          <b>Menschen</b>
          <span>{b.menschen.verletzte === 1 ? "Ein Verletzter" : `${b.menschen.verletzte} Verletzte`} in beiden Ligen</span>
        </div>
        <div className="arb-zeile zwei ohne">
          <div>
            {menschen.map((m) => (
              <Artikel key={m.z} m={m} ziele={ziele} knopf={knopf} groesse={menschen.length > 1 ? "klein" : "mittel"} />
            ))}
          </div>
          {b.menschen.laengste.length ? (
            <div className="arb-sp">
              <div className="arb-rubrik">Am längsten raus</div>
              <table className="arb-liste-tabelle">
                <tbody>
                  {b.menschen.laengste.map((v) => (
                    <tr key={v.spieler.id}>
                      <td>
                        <Gesicht bild={v.spieler.bild} klasse="mini" ziele={ziele} />
                        <Name art="spieler" id={v.spieler.id} name={v.spieler.name} kuerzel={v.spieler.kuerzel} ziele={ziele} />
                      </td>
                      <td>{v.dauer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
        {b.menschen.trainer ? (
          <div className="arb-zeile">
            <div>
              <div className="arb-rubrik">Trainerbank</div>
              <p>
                <Schrift text={b.menschen.trainer} ziele={ziele} />
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Extrablatt({ e, ziele }: { e: NonNullable<Blatt["extrablatt"]>; ziele: Ziele }) {
  const liste = (titel: string, zeilen: typeof e.gewinner) => {
    const hoch = Math.max(1, ...zeilen.map((z) => Math.abs(z.summe)));
    return (
      <Balken titel={titel} zeilen={zeilen.map((k) => ({ name: [{ art: "klub" as const, id: k.id, name: k.name }], wert: cbetrag(Math.abs(k.summe)), anteil: Math.abs(k.summe) / hoch }))} ziele={ziele} />
    );
  };
  return (
    <div className="arb-doppel">
      <div className="arb-halb">
        <div className="arb-ressort">
          <b>Extrablatt</b>
          <span>Das Fenster ist vollzogen</span>
        </div>
        <WechselTabelle zeilen={e.zeilen} ziele={ziele} />
      </div>
      <div className="arb-halb">
        {e.rekord ? (
          <h2>
            <Schrift text={e.rekord} ziele={ziele} />
          </h2>
        ) : null}
        {liste("Am meisten investiert (Zugänge minus Abgänge)", e.gewinner)}
        {liste("Am meisten abgegeben", e.verlierer)}
      </div>
    </div>
  );
}

function KlubName({ id, name, ziele }: { id: string; name: string; ziele: Ziele }) {
  return (
    <button type="button" className="arb-name" onClick={() => ziele.onOpenTeam(id)}>
      {name}
    </button>
  );
}


/** Seite 2: Prognosetabelle, naechster Spieltag, die naechsten Spieltage und wer noch ueberraschen kann. */
function AusblickSeite({ l, ziele }: { l: AusblickLiga; ziele: Ziele }) {
  return (
    <div className="arb-reihe arb-ausblick">
      <div className="arb-spalte">
        <div className="arb-rubrik">Die Prognosetabelle</div>
        <h3>
          <Schrift text={l.kopf.titel} ziele={ziele} />
        </h3>
        {l.kopf.text.map((t, i) => (
          <p key={i}>
            <Schrift text={t} ziele={ziele} />
          </p>
        ))}
        <table className="arb-prognose">
          <thead>
            <tr>
              <th>#</th>
              <th>Am Ende</th>
              <th>Heute</th>
              <th>Erwartet</th>
              <th>Platz</th>
            </tr>
          </thead>
          <tbody>
            {l.zeilen.map((z) => (
              <tr key={z.klubId} className={z.zone ? `zone-${z.zone}` : undefined}>
                <td>{z.platz}</td>
                <td>
                  <KlubName id={z.klubId} name={z.name} ziele={ziele} />
                  {z.zone ? <em>{ZONEN_NAME[z.zone]}</em> : null}
                </td>
                <td>{punkte(z.heute)}</td>
                <td>{punkte(z.ende)}</td>
                <td className={z.bewegung > 0 ? "hoch" : z.bewegung < 0 ? "runter" : undefined}>
                  {z.bewegung > 0 ? `▲${z.bewegung}` : z.bewegung < 0 ? `▼${-z.bewegung}` : "="}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="arb-spalte">
        <div className="arb-rubrik">Spieltag {l.naechster.spieltag} · Wer ist Favorit</div>
        {l.naechster.disziplinen.map((d) => (
          <section key={d.name} className="arb-duelle">
            <h4>{d.name}</h4>
            <ul>
              {d.zeilen.map((z, i) => (
                <li key={i} className={z.favorit ? "klar" : undefined}>
                  <span>
                    <Schrift text={z.paarung} ziele={ziele} />
                  </span>
                  {z.urteil ? <i>{z.urteil}</i> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="arb-klein">
          {l.naechster.disziplinen.every((d) => d.gruppen) ? "In jeder Gruppe steht der Favorit zuerst." : "Bei „Favorit“ und in Gruppen steht der Favorit zuerst."}
        </p>
      </div>
      <div className="arb-spalte">
        <div className="arb-rubrik">{l.bald.spieltage === 1 ? "Der letzte Spieltag" : `Die nächsten ${l.bald.spieltage} Spieltage`}</div>
        <h3>Wer jetzt die meisten Punkte holen sollte</h3>
        <table className="arb-prognose kurz">
          <tbody>
            {l.bald.zeilen.map((z) => (
              <tr key={z.klubId}>
                <td>
                  <KlubName id={z.klubId} name={z.name} ziele={ziele} />
                </td>
                <td>{punkte(z.punkte)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {l.ueberraschung.length ? (
          <div className="arb-ueberraschung">
            <div className="arb-rubrik">Wer kann noch überraschen</div>
            {l.ueberraschung.map((m, i) => (
              <article key={i} className="arb-meldung">
                <h3>
                  <Schrift text={m.titel} ziele={ziele} />
                </h3>
                {m.text.map((t, j) => (
                  <p key={j}>
                    <Schrift text={t} ziele={ziele} />
                  </p>
                ))}
              </article>
            ))}
          </div>
        ) : null}
        <p className="arb-klein">Gerechnet nach Kaderstärke und bisheriger Ausbeute, wie im Spielplan. Papier ist geduldig, die Arena nicht.</p>
      </div>
    </div>
  );
}

type Seite = "titel" | "sport" | "markt" | "ausblick" | "extra";

export default function ArenaboteSeite({ gameState, ownTeamId, saveId, onOpenTeam, onOpenPlayer, onMerken, onScouting }: ArenaboteSeiteProps) {
  /** Gewaehlter Spieltag zum Zurueckblaettern; `null` = die neueste Ausgabe. */
  const [nr, setNr] = useState<number | null>(null);
  const [ausgabe, setAusgabe] = useState<Ausgabe | null>(null);
  const [fehler, setFehler] = useState(false);
  /** Seite der Ausgabe und welche Liga im Ausblick steht; jede neue Ausgabe beginnt wieder vorn. */
  const [seite, setSeite] = useState<Seite>("titel");
  const [ligaWahl, setLigaWahl] = useState(0);
  // Ein neuer Spieltag im Spielstand (oder das Ende des Drafts) laedt die neue Ausgabe nach.
  const stand = `${gameState.season.id}|${gameState.matchdayState?.matchdayId ?? ""}|${gameState.matchdayState?.status ?? ""}|${gameState.seasonState.ligaDraft?.status ?? ""}`;

  useEffect(() => {
    if (!saveId) return;
    let abgebrochen = false;
    let nachsehen: ReturnType<typeof setTimeout> | undefined;
    // Eine Zeitung fuer alle: die Ausgabe haengt nicht vom Leser-Team ab.
    const query = new URLSearchParams({ saveId });
    if (nr != null) query.set("nr", String(nr));
    // Schreibt die Redaktion noch, wird ein paar Mal leise nachgesehen und nur der Inhalt getauscht (Seite bleibt).
    const lade = (versuch: number) =>
      fetch(`/api/zeitung?${query}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((antwort: { ok?: boolean; ausgabe?: Ausgabe; schreibt?: boolean }) => {
          if (abgebrochen) return;
          if (antwort.ok && antwort.ausgabe) {
            setAusgabe(antwort.ausgabe);
            if (versuch === 0) {
              setSeite("titel");
              setLigaWahl(0);
            }
            if (antwort.schreibt && versuch < 8) nachsehen = setTimeout(() => lade(versuch + 1), 15_000);
          }
          if (versuch === 0) setFehler(!antwort.ok);
        })
        .catch(() => {
          if (!abgebrochen && versuch === 0) setFehler(true);
        });
    void lade(0);
    return () => {
      abgebrochen = true;
      clearTimeout(nachsehen);
    };
  }, [saveId, nr, stand]);

  const anlass = useMemo(() => ({ ausgabe, seite, ligaWahl }), [ausgabe, seite, ligaWahl]);
  const blatt = useBlattFuellen(anlass);
  const ziele = { onOpenTeam, onOpenPlayer };
  const gemerkt = new Set(ownTeamId ? getScoutingWatchlistForTeam(gameState, ownTeamId).map((e) => e.playerId) : []);

  if (!ausgabe) {
    return (
      <div className="arb arb-leer" data-testid="arenabote">
        <p>{fehler ? "Die Druckerei meldet eine Störung. Bitte die Seite neu laden." : "Der Arenabote wird gedruckt …"}</p>
      </div>
    );
  }

  const knopf: Knopf = (m) => {
    const k = m.knopf;
    return !k ? null : k.art === "scouting" ? (
      <button type="button" className="arb-knopf" onClick={onScouting}>
        {k.text}
      </button>
    ) : gemerkt.has(k.spielerId) ? (
      <span className="arb-knopf ok">{k.fertig}</span>
    ) : (
      <button type="button" className="arb-knopf" onClick={() => onMerken(k.spielerId)}>
        {k.text}
      </button>
    );
  };
  const juengste = ausgabe.verfuegbar.slice(-WAHL_ANZAHL);
  const wahl = ausgabe.verfuegbar.includes(ausgabe.halbzeit) && !juengste.includes(ausgabe.halbzeit) ? [ausgabe.halbzeit, ...juengste] : juengste;
  const letzter = gameState.season.matchdayIds.length;
  const knopfText = (t: number) => (t === 0 ? "Draft" : t === ausgabe.halbzeit ? "Halbzeit" : t === letzter ? "Finale" : `Nr. ${t + 1}`);
  const sonder = SONDERAUSGABE[ausgabe.art];
  const ausblick = ausgabe.ausblick?.ligen ?? [];
  const b = ausgabe.blatt;
  const seiten: Array<[Seite, string]> = b
    ? [
        ["titel", "1 Titel"],
        ["sport", "2 Sport"],
        ["markt", "3 Markt · 4 Welt"],
        ...(ausblick.length ? ([["ausblick", "Ausblick"]] as Array<[Seite, string]>) : []),
        ...(b.extrablatt ? ([["extra", "Extrablatt"]] as Array<[Seite, string]>) : []),
      ]
    : [];
  const offen: Seite = seiten.some(([s]) => s === seite) ? seite : "titel";
  const ausblickLiga = ausblick[Math.min(ligaWahl, ausblick.length - 1)];

  return (
    <div ref={blatt} className={`arb${sonder ? " sonder" : ""}${ausgabe.meldungen.length ? "" : " ohne"}`} data-testid="arenabote" data-seite={offen}>
      <header className="arb-titel">
        <div>
          <p>
            Ausgabe {ausgabe.nummer} · Saison {ausgabe.saison}
            {ausgabe.art === "draft" ? " · vor dem ersten Spieltag" : ausgabe.spieltag ? ` · nach Spieltag ${ausgabe.spieltag}` : ""}
          </p>
          {sonder ? <p className="arb-sonderband">{sonder}</p> : null}
          {wahl.length > 1 ? (
            <div className="arb-wahl">
              {wahl.map((t) => (
                <button key={t} type="button" aria-pressed={t === ausgabe.spieltag} onClick={() => setNr(t)}>
                  {knopfText(t)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <h2>Der Arenabote</h2>
        <nav className="arb-wahl arb-seiten" aria-label="Seiten">
          {seiten.map(([s, text]) => (
            <button key={s} type="button" aria-pressed={offen === s} onClick={() => setSeite(s)}>
              {text}
            </button>
          ))}
          {offen === "ausblick" && ausblick.length > 1
            ? ausblick.map((l, i) => (
                <button key={l.liga} type="button" aria-pressed={l === ausblickLiga} onClick={() => setLigaWahl(i)}>
                  Liga {l.liga}
                </button>
              ))
            : null}
        </nav>
      </header>
      {offen === "ausblick" && ausblickLiga ? (
        <AusblickSeite l={ausblickLiga} ziele={ziele} />
      ) : offen === "extra" && b?.extrablatt ? (
        <Extrablatt e={b.extrablatt} ziele={ziele} />
      ) : ausgabe.meldungen.length === 0 ? (
        // Nur vor Saison 1 kommt noch ein Draft; ab Saison 2 erscheint die erste Ausgabe mit dem ersten Spieltag.
        <p className="arb-nichts">Die erste Ausgabe erscheint nach dem {ausgabe.saison > 1 ? "ersten Spieltag" : "Draft"}.</p>
      ) : !b ? (
        // Draft-Ausgabe: noch keine Tabellen und Wechsel, nur die Meldungen.
        <div className="arb-draft">
          {ausgabe.meldungen.map((m) => (
            <div key={`${m.z}-${m.platz}`} className={m.platz === "H" ? "voll" : undefined}>
              <Artikel m={m} ziele={ziele} knopf={knopf} groesse={m.platz === "H" ? "gross" : "mittel"} />
            </div>
          ))}
        </div>
      ) : offen === "sport" ? (
        <Sportseite a={ausgabe} b={b} ziele={ziele} knopf={knopf} />
      ) : offen === "markt" ? (
        <Marktseite a={ausgabe} b={b} ziele={ziele} knopf={knopf} />
      ) : (
        <Titelseite a={ausgabe} b={b} ziele={ziele} knopf={knopf} zeige={setSeite} />
      )}
    </div>
  );
}
