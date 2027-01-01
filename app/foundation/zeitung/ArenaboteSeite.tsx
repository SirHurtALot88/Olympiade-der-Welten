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
import type { Ausgabe, AusblickLiga, Bild, Meldung, Platz, Text } from "@/lib/zeitung/typen";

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
 * (hoechstens 30 % ueber, mindestens 20 % unter der Grundgroesse aus dem CSS), damit unten keine Luecken bleiben und nichts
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
      let unten = grund * 0.8;
      let oben = grund * 1.3;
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

function Schrift({ text, ziele }: { text: Text; ziele: Ziele }) {
  // Satzzeichen direkt nach einem Namen: sie bleiben am Namen haengen und rutschen nicht allein in die naechste Zeile.
  const zeichen = (s: Text[number] | undefined) => (typeof s === "string" ? (/^[.,:;!?)“]+/.exec(s)?.[0] ?? "") : "");
  return (
    <>
      {text.map((s, i) =>
        typeof s === "string" ? (
          <span key={i}>{i > 0 && typeof text[i - 1] !== "string" ? s.slice(zeichen(s).length) : s}</span>
        ) : (
          <span key={i} className="arb-halt">
            <button
              type="button"
              className="arb-name"
              onClick={() => (s.art === "spieler" ? ziele.onOpenPlayer(s.id) : ziele.onOpenTeam(s.id))}
            >
              {s.name}
            </button>
            {zeichen(text[i + 1])}
          </span>
        ),
      )}
    </>
  );
}

/** Portraet bzw. Wappen; ein Klick oeffnet die Akte. */
function Portrait({ bild, klasse, ziele }: { bild: Bild; klasse: string; ziele: Ziele }) {
  return (
    <button
      type="button"
      className="arb-gesicht"
      aria-label={bild.art === "spieler" ? "Spielerprofil öffnen" : "Klub öffnen"}
      onClick={() => (bild.art === "spieler" ? ziele.onOpenPlayer(bild.id) : ziele.onOpenTeam(bild.id))}
    >
      <OptimizedMediaImage src={bild.src} alt="" className={klasse} onErrorClassName={`${klasse} arb-initialen`} fallbackLabel={bild.initialen} />
    </button>
  );
}

function TabellenBlock({ m, ziele }: { m: Meldung; ziele: Ziele }) {
  if (!m.tabelle) return null;
  return (
    <>
      <table className="arb-tabelle">
        <tbody>
          {m.tabelle.map((z, i) =>
            !z ? (
              <tr key={`l${i}`} className="luecke">
                <td colSpan={3}>⋮</td>
              </tr>
            ) : "kopf" in z ? (
              <tr key={z.kopf} className="kopf">
                <th colSpan={2}>{z.kopf}</th>
                <th>{z.spalte ?? "Punkte"}</th>
              </tr>
            ) : (
              <tr key={z.klubId}>
                <td>{z.rang}</td>
                <td>
                  <button type="button" className="arb-name" onClick={() => ziele.onOpenTeam(z.klubId)}>
                    {z.name}
                  </button>
                  {z.sprung ? <i className={z.sprung > 0 ? "hoch" : "runter"}>{z.sprung > 0 ? `▲${z.sprung}` : `▼${-z.sprung}`}</i> : null}
                </td>
                <td>{z.punkte.toLocaleString("de-DE")}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {m.kasten ? (
        <div className="arb-kasten">
          <div className="arb-rubrik">{m.kasten.titel}</div>
          <p>
            {m.kasten.bild ? <Portrait bild={m.kasten.bild} klasse="arb-bild mini" ziele={ziele} /> : null}
            <Schrift text={m.kasten.text} ziele={ziele} />
          </p>
        </div>
      ) : null}
    </>
  );
}

/** „Woher der Vorsprung kam“: Balken ohne Zahlen. Voll = für den Sieger, schraffiert = für den Verlierer. */
function WarumBlock({ m, ziele }: { m: Meldung; ziele: Ziele }) {
  if (!m.warum) return null;
  return (
    <aside className="arb-warum">
      <h4>{m.warum.titel}</h4>
      {m.warum.zeilen.map((z) => (
        <div key={z.name} className={`arb-wz ${z.seite}${z.haupt ? " haupt" : ""}`}>
          <b>{z.name}</b>
          <span className="arb-balken">
            <i style={{ width: `${Math.round(z.anteil * 100)}%` }} />
          </span>
          <p>
            <Schrift text={z.satz} ziele={ziele} />
          </p>
        </div>
      ))}
      {m.platz !== "A" && m.warum.zeilen.some((z) => z.seite === "verlierer") ? <small className="arb-legende">Schraffiert: Vorteil des Verlierers</small> : null}
    </aside>
  );
}

type BlockProps = {
  m: Meldung;
  ziele: Ziele;
  knopf: ReactNode;
};

function Block({ m, ziele, knopf }: BlockProps) {
  const gross = m.platz === "A";
  // Jede Meldung mit Spieler zeigt sein Gesicht; Klubwappen wie bisher nur in den breiteren Spalten.
  const kurz = m.platz !== "A" && m.bild && (m.bild.art === "spieler" || m.platz === "C" || m.platz === "D" || m.platz === "G");
  const liste = m.liste ? (
    <ol className="arb-liste">
      {m.liste.zeilen.map((z, i) => (
        <li key={i} className={z.kopf ? "kopf" : undefined}>
          {z.bild ? <Portrait bild={z.bild} klasse="arb-bild mini" ziele={ziele} /> : null}
          <span className="n">
            <Schrift text={z.name} ziele={ziele} />
            {z.zusatz.length ? (
              <em>
                {m.platz === "H" ? null : " · "}
                <Schrift text={z.zusatz} ziele={ziele} />
              </em>
            ) : null}
          </span>
          <b>{z.wert}</b>
        </li>
      ))}
    </ol>
  ) : null;
  const funke = m.funke ? (
    <div className="arb-funke">
      {m.funke.map((f) => {
        const hoechster = Math.max(...m.funke!.map((x) => x.wert));
        return (
          <div key={f.marke} className={f.jetzt ? "jetzt" : f.wert < 1 ? "tief" : undefined}>
            <b>{f.schild}</b>
            <u style={{ height: `${Math.round((f.wert / hoechster) * 55)}%` }} />
            {f.marke}
          </div>
        );
      })}
    </div>
  ) : null;
  // Aufmacher der Sonderausgaben: beste Spieler, Sieg und Niederlage, Rang je Spieltag neben dem Bild.
  const akte = m.zahlen ? (
    <div className="arb-akte">
      <div>
        <h4>{m.listenTitel ?? "Die drei Besten nach PP"}</h4>
        {liste}
      </div>
      <dl>
        {m.zahlen.map((z) => (
          <div key={z.marke}>
            <dt>{z.marke}</dt>
            <dd>
              <Schrift text={z.wert} ziele={ziele} />
            </dd>
          </div>
        ))}
      </dl>
      {funke ? (
        <div className="voll">
          <h4>Rang nach jedem Spieltag</h4>
          {funke}
        </div>
      ) : null}
    </div>
  ) : null;
  const inhalt = (
    <>
      <h3>
        <Schrift text={m.titel} ziele={ziele} />
      </h3>
      {m.unter ? (
        <p className="arb-unter">
          <Schrift text={m.unter} ziele={ziele} />
        </p>
      ) : null}
      {akte ? null : liste}
    </>
  );
  const text = m.text.map((t, i) => (
    <p key={i}>
      <Schrift text={t} ziele={ziele} />
    </p>
  ));

  return (
    <article className={`arb-meldung p${m.platz}`} data-z={m.z}>
      <div className="arb-rubrik">{m.rubrik}</div>
      {gross ? (
        <>
          {inhalt}
          <div className={`arb-koerper${m.warum ? " mit-warum" : ""}`}>
            {m.bild ? <Portrait bild={m.bild} klasse="arb-bild" ziele={ziele} /> : null}
            <div>
              {text}
              {m.zitat ? (
                <blockquote>
                  „{m.zitat.text}“
                  <cite>
                    <Schrift text={m.zitat.von} ziele={ziele} />
                  </cite>
                </blockquote>
              ) : null}
              {m.lore ? (
                <div className="arb-person">
                  <h4>Wer ist das?</h4>
                  <p>{/[.!?…]$/.test(m.lore) ? m.lore : `${m.lore}.`}</p>
                </div>
              ) : null}
              {akte}
            </div>
            <WarumBlock m={m} ziele={ziele} />
          </div>
        </>
      ) : kurz ? (
        <div className="arb-kopfbild">
          <Portrait bild={m.bild!} klasse="arb-bild klein" ziele={ziele} />
          <div>
            {inhalt}
            {text}
          </div>
        </div>
      ) : (
        <>
          {inhalt}
          {text}
        </>
      )}
      {gross ? null : <WarumBlock m={m} ziele={ziele} />}
      {m.liste?.fuss ? <p className="arb-klein">{m.liste.fuss}</p> : null}
      {akte ? null : funke}
      <TabellenBlock m={m} ziele={ziele} />
      {knopf}
    </article>
  );
}

function KlubName({ id, name, ziele }: { id: string; name: string; ziele: Ziele }) {
  return (
    <button type="button" className="arb-name" onClick={() => ziele.onOpenTeam(id)}>
      {name}
    </button>
  );
}

const punkte = (n: number) => n.toLocaleString("de-DE");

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

export default function ArenaboteSeite({ gameState, ownTeamId, saveId, onOpenTeam, onOpenPlayer, onMerken, onScouting }: ArenaboteSeiteProps) {
  /** Gewaehlter Spieltag zum Zurueckblaettern; `null` = die neueste Ausgabe. */
  const [nr, setNr] = useState<number | null>(null);
  const [ausgabe, setAusgabe] = useState<Ausgabe | null>(null);
  const [fehler, setFehler] = useState(false);
  /** Seite 2 (Ausblick) und welche Liga dort gezeigt wird; jede neue Ausgabe beginnt wieder vorn. */
  const [seite, setSeite] = useState<1 | 2>(1);
  const [ligaWahl, setLigaWahl] = useState(0);
  // Ein neuer Spieltag im Spielstand (oder das Ende des Drafts) laedt die neue Ausgabe nach.
  const stand = `${gameState.season.id}|${gameState.matchdayState?.matchdayId ?? ""}|${gameState.matchdayState?.status ?? ""}|${gameState.seasonState.ligaDraft?.status ?? ""}`;

  useEffect(() => {
    if (!saveId) return;
    let abgebrochen = false;
    // Eine Zeitung fuer alle: die Ausgabe haengt nicht vom Leser-Team ab.
    const query = new URLSearchParams({ saveId });
    if (nr != null) query.set("nr", String(nr));
    fetch(`/api/zeitung?${query}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((antwort: { ok?: boolean; ausgabe?: Ausgabe }) => {
        if (abgebrochen) return;
        if (antwort.ok && antwort.ausgabe) {
          setAusgabe(antwort.ausgabe);
          setSeite(1);
          setLigaWahl(0);
        }
        setFehler(!antwort.ok);
      })
      .catch(() => {
        if (!abgebrochen) setFehler(true);
      });
    return () => {
      abgebrochen = true;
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

  const block = (m: Meldung) => {
    const k = m.knopf;
    const knopf = !k ? null : k.art === "scouting" ? (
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
    return <Block key={`${m.z}-${m.platz}`} m={m} ziele={ziele} knopf={knopf} />;
  };
  const spalte = (...plaetze: Platz[]) => ausgabe.meldungen.filter((m) => plaetze.includes(m.platz)).map(block);
  const mitte = ausgabe.meldungen.filter((m) => m.platz === "C");
  const juengste = ausgabe.verfuegbar.slice(-WAHL_ANZAHL);
  const wahl = ausgabe.verfuegbar.includes(ausgabe.halbzeit) && !juengste.includes(ausgabe.halbzeit) ? [ausgabe.halbzeit, ...juengste] : juengste;
  const letzter = gameState.season.matchdayIds.length;
  const knopfText = (t: number) => (t === 0 ? "Draft" : t === ausgabe.halbzeit ? "Halbzeit" : t === letzter ? "Finale" : `Nr. ${t + 1}`);
  const sonder = SONDERAUSGABE[ausgabe.art];
  // Knappe Ausgabe (neue Auswahl): nur so viele Spalten, wie Meldungen da sind.
  const spalten = (anzahl: number, voll: number) => (ausgabe.knapp && anzahl > 0 && anzahl < voll ? { gridTemplateColumns: `repeat(${anzahl}, minmax(0, 1fr))` } : undefined);
  const unten = ([["D"], ["E"], ["F"], ["G"]] as const).filter((p) => !ausgabe.knapp || ausgabe.meldungen.some((m) => m.platz === p[0]));

  const ausblick = ausgabe.ausblick?.ligen ?? [];
  const aufSeiteZwei = seite === 2 && ausblick.length > 0;
  const ausblickLiga = ausblick[Math.min(ligaWahl, ausblick.length - 1)];

  return (
    <div ref={blatt} className={`arb${sonder ? " sonder" : ""}${ausgabe.art === "draft" ? " draft" : ""}${ausgabe.meldungen.length ? "" : " ohne"}`} data-testid="arenabote">
      <header className="arb-titel">
        <div>
          <p>
            Ausgabe {ausgabe.nummer} · Saison {ausgabe.saison}
            {ausgabe.art === "draft" ? " · vor dem ersten Spieltag" : ausgabe.spieltag ? ` · nach Spieltag ${ausgabe.spieltag}` : ""}
            {ausgabe.beide ? " · Liga 1 und 2" : ausgabe.liga ? ` · Liga ${ausgabe.liga}` : ""}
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
          {ausblick.length ? (
            <div className="arb-wahl arb-seiten">
              <button type="button" aria-pressed={!aufSeiteZwei} onClick={() => setSeite(1)}>
                Seite 1 · Spieltag
              </button>
              <button type="button" aria-pressed={aufSeiteZwei} onClick={() => setSeite(2)}>
                Seite 2 · Ausblick
              </button>
              {aufSeiteZwei && ausblick.length > 1
                ? ausblick.map((l, i) => (
                    <button key={l.liga} type="button" aria-pressed={l === ausblickLiga} onClick={() => setLigaWahl(i)}>
                      Liga {l.liga}
                    </button>
                  ))
                : null}
            </div>
          ) : null}
        </div>
        <h2>Der Arenabote</h2>
        <div>
          <p>Unabhängig. Unbestechlich. Meistens.</p>
          <p>Unterstrichene Namen öffnen die Akte</p>
        </div>
      </header>
      {aufSeiteZwei && ausblickLiga ? (
        <AusblickSeite l={ausblickLiga} ziele={ziele} />
      ) : ausgabe.meldungen.length === 0 ? (
        // Nur vor Saison 1 kommt noch ein Draft; ab Saison 2 erscheint die erste Ausgabe mit dem ersten Spieltag.
        <p className="arb-nichts">Die erste Ausgabe erscheint nach dem {ausgabe.saison > 1 ? "ersten Spieltag" : "Draft"}.</p>
      ) : (
        <>
          <div className="arb-reihe r1">
            <div className="arb-spalte">{spalte("A")}</div>
            <div className="arb-spalte">{spalte("B")}</div>
          </div>
          <div className="arb-reihe r2" style={spalten(mitte.length, 3)}>
            {mitte.map((m) => (
              <div key={m.z} className="arb-spalte">
                {block(m)}
              </div>
            ))}
          </div>
          {ausgabe.art === "draft" ? (
            <div className="arb-reihe voll">{spalte("H")}</div>
          ) : (
            <div className="arb-reihe r3" style={spalten(unten.length, 4)}>
              {unten.map(([p]) => (
                <div key={p} className="arb-spalte">
                  {spalte(p)}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
