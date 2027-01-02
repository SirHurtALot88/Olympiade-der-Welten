"use client";

/**
 * ROLLEN-BILDSCHIRM, der ALLGEMEINE Baustein (02.01.): Kopf, Grundtaktik, eine Karte je Spieler, Erklaerungskarte beim Drueberfahren, Fuss. Jede Disziplin liefert nur ihre Inhalte
 * (Time Trial: `ZeitfahrenRollen.tsx`). Keine Disziplin-Woerter in dieser Datei.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { GrundtaktikDef, RolleDef, RollenZeichen } from "@/lib/rollen/rollen-plan";
import "./rollen.css";

export type RollenTon = "gut" | "mittel" | "schlecht";

export type RollenZiel = { id: string; name: string; portraitUrl?: string | null; aktiv: boolean; /** Noch ohne Wirkung: grau und nicht waehlbar. */ aus?: boolean; tipp?: string };

export type RollenKarte = {
  id: string;
  name: string;
  portraitUrl?: string | null;
  rolle: RolleDef;
  zeichen: RollenZeichen;
  /** Wahl des Managers (true) oder Vorschlag. */
  eigene: boolean;
  /** Balken je Faehigkeit; `hell` hebt ihn hervor (z. B. passend zur Etappe unter der Maus). */
  faehigkeiten: Array<{ id: string; label: string; zeichen: string; wert: number; ton: RollenTon; hell: boolean; erklaerung: string }>;
  /** Ein kurzer Satz: was er aktiv tut; `satzRot` ist der Preis oder Haken. */
  satz: string;
  satzRot?: string | null;
  optionen: Array<{ rolle: RolleDef; zeichen: RollenZeichen; beiSpieler: string }>;
  /** Auswahlreihen unter der Karte, z. B. "Helfer für wen?" und "Geht mit, wenn … ausreißt". */
  reihen: Array<{ schluessel: string; titel: string; ziele: RollenZiel[]; nurAnzeige?: boolean }>;
};

type Props = {
  ueberzeile: string;
  titel: string;
  logoUrl?: string | null;
  strecken: ReactNode;
  grundtaktiken: readonly GrundtaktikDef[];
  grundtaktik: string;
  onGrundtaktik: (id: string) => void;
  karten: RollenKarte[];
  onRolle: (spielerId: string, rolleId: string) => void;
  onZiel: (spielerId: string, reihe: string, zielId: string) => void;
  onZuruecksetzen: () => void;
  fuss?: ReactNode;
  gesperrt?: boolean;
  onSchliessen: () => void;
};

const ton = (t: RollenTon) => `rl-ton--${t}`;

type Rahmen = { oben: number; links: number; ziel: Element | null };

/** Wo der Bildschirm sitzt: unter dem Seitenkopf, neben dem Menue; "Fertig" an der Stelle von "Weiter". Ohne App-Rahmen die ganze Flaeche. */
function messeRahmen(): Rahmen {
  const inhalt = document.querySelector(".foundation-shell-content");
  const ziel = document.querySelector(".foundation-shell-header-actions");
  const kopf = ziel?.closest("header");
  if (!inhalt || !ziel || !kopf) return { oben: 0, links: 0, ziel: null };
  return { oben: Math.max(0, Math.round(kopf.getBoundingClientRect().bottom)), links: Math.max(0, Math.round(inhalt.getBoundingClientRect().left)), ziel };
}

function Bild({ url, name, klasse }: { url?: string | null; name: string; klasse: string }) {
  const [fehler, setFehler] = useState(false);
  return (
    <span className={klasse} aria-hidden="true">
      {name.slice(0, 2).toUpperCase()}
      {url && !fehler ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" decoding="async" onError={() => setFehler(true)} />
      ) : null}
    </span>
  );
}

function RollenSchild({ rolle }: { rolle: RolleDef }) {
  return (
    <span className="rl-schild" style={{ "--rl-farbe": rolle.farbe } as React.CSSProperties}>
      <span aria-hidden="true">{rolle.zeichen}</span> {rolle.name}
    </span>
  );
}

const ZEICHEN_WORT: Record<RollenZeichen, string> = { hoch: "passt gut", gleich: "geht", runter: "passt schlecht" };

function Zeichen({ z }: { z: RollenZeichen }) {
  return <span className={`rl-z rl-z--${z}`} role="img" aria-label={ZEICHEN_WORT[z]} />;
}

function Erklaerung({ titel, tut, bringt, kostet, passt, beiSpieler, zeichen }: { titel: ReactNode; tut: string; bringt: string; kostet: string; passt?: string; beiSpieler?: { name: string; text: string }; zeichen?: RollenZeichen }) {
  return (
    <div className="rl-erkl" role="tooltip">
      <div className="rl-erkl__kopf">
        {titel}
        {zeichen ? <Zeichen z={zeichen} /> : null}
      </div>
      <p>{tut}</p>
      <p className="rl-ton--gut">▲ {bringt}</p>
      <p className="rl-ton--schlecht">▼ {kostet}</p>
      {passt ? <p className="rl-ton--mittel">★ {passt}</p> : null}
      {beiSpieler ? (
        <div className="rl-erkl__bei">
          <small>Bei {beiSpieler.name}</small>
          <span>{beiSpieler.text}</span>
        </div>
      ) : null}
    </div>
  );
}

export default function RollenBildschirm(props: Props) {
  const { karten, gesperrt } = props;
  const [offen, setOffen] = useState<string | null>(null);
  const [zeige, setZeige] = useState<{ karte: string; rolle: string } | null>(null);
  const [taktikTipp, setTaktikTipp] = useState<string | null>(null);
  const [rahmen, setRahmen] = useState<Rahmen | null>(null);
  const { onSchliessen } = props;
  useEffect(() => {
    const messen = () => setRahmen(messeRahmen());
    messen();
    window.addEventListener("resize", messen);
    document.body.classList.add("rl-offen");
    return () => {
      window.removeEventListener("resize", messen);
      document.body.classList.remove("rl-offen");
    };
  }, []);
  useEffect(() => {
    // Fangphase: die Leertaste gehoert hier "Fertig" und darf den verdeckten "Weiter"-Knopf nicht ausloesen.
    const taste = (e: KeyboardEvent) => {
      const aufKnopf = e.target instanceof HTMLElement && e.target.closest("button, input, select, textarea");
      if (e.key === "Escape" || (e.code === "Space" && !aufKnopf)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onSchliessen();
      }
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onSchliessen]);
  if (!rahmen) return null;
  const eigene = karten.some((k) => k.eigene);
  const fertig = (
    <div className="foundation-takt is-weiter rl-takt">
      <button type="button" className="foundation-takt-knopf foundation-global-next-button is-ready" onClick={props.onSchliessen} data-testid="rollen-schliessen">
        Fertig
      </button>
    </div>
  );
  return createPortal(
    <><div className="rl-flaeche" style={{ top: rahmen.oben, left: rahmen.links }} role="dialog" aria-label={props.ueberzeile} data-testid="rollen-bildschirm">
      <header className="rl-kopf">
        {props.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="rl-logo" src={props.logoUrl} alt="" />
        ) : null}
        <div>
          <small>{props.ueberzeile}</small>
          <h2>{props.titel}</h2>
        </div>
        {rahmen.ziel ? null : fertig}
      </header>
      <div className="rl-strecken">{props.strecken}</div>
      <div className="rl-taktik">
        <span className="rl-taktik__titel">Grundtaktik</span>
        <div className="rl-taktik__knoepfe" role="group" aria-label="Grundtaktik">
          {props.grundtaktiken.map((g) => (
            <span key={g.id} className="rl-taktik__wrap" onMouseEnter={() => setTaktikTipp(g.id)} onMouseLeave={() => setTaktikTipp(null)}>
              <button type="button" disabled={gesperrt} className={g.id === props.grundtaktik ? "is-an" : ""} onClick={() => props.onGrundtaktik(g.id)} onFocus={() => setTaktikTipp(g.id)} onBlur={() => setTaktikTipp(null)}>
                {g.name}
              </button>
              {taktikTipp === g.id ? <Erklaerung titel={<b>{g.name}</b>} tut={g.tut} bringt={g.bringt} kostet={g.kostet} /> : null}
            </span>
          ))}
        </div>
        <span className="rl-taktik__hinweis">setzt alle Rollen, du kannst jede ändern</span>
        {eigene ? (
          <button type="button" className="rl-vorschlag rl-vorschlag--knopf" disabled={gesperrt} onClick={props.onZuruecksetzen}>Vorschlag wiederherstellen</button>
        ) : (
          <span className="rl-vorschlag">✓ Vorschlag steht, du musst nichts klicken</span>
        )}
      </div>
      <div className="rl-karten" style={{ "--rl-n": karten.length } as React.CSSProperties}>
        {karten.map((k) => (
          <article key={k.id} className="rl-karte" style={{ "--rl-farbe": k.rolle.farbe } as React.CSSProperties} data-testid={`rollen-karte-${k.id}`}>
            <div className="rl-bild">
              <Bild url={k.portraitUrl} name={k.name} klasse="rl-por" />
              <h3>{k.name}</h3>
            </div>
            <div className="rl-wahl">
              <button type="button" className="rl-wahl__knopf" disabled={gesperrt} aria-expanded={offen === k.id} onClick={() => setOffen(offen === k.id ? null : k.id)}>
                <RollenSchild rolle={k.rolle} /> <Zeichen z={k.zeichen} /> <span aria-hidden="true">▾</span>
              </button>
              {offen === k.id ? (
                <div className="rl-menue" onMouseLeave={() => setZeige(null)}>
                  {k.optionen.map((o) => (
                    <button
                      key={o.rolle.id}
                      type="button"
                      className={o.rolle.id === k.rolle.id ? "is-an" : ""}
                      onMouseEnter={() => setZeige({ karte: k.id, rolle: o.rolle.id })}
                      onFocus={() => setZeige({ karte: k.id, rolle: o.rolle.id })}
                      onClick={() => {
                        props.onRolle(k.id, o.rolle.id);
                        setOffen(null);
                        setZeige(null);
                      }}
                    >
                      <span>
                        <b style={{ color: o.rolle.farbe }}>{o.rolle.zeichen} {o.rolle.name}</b>
                        <small>{o.rolle.tut}</small>
                      </span>
                      <Zeichen z={o.zeichen} />
                    </button>
                  ))}
                  {zeige?.karte === k.id
                    ? (() => {
                        const o = k.optionen.find((x) => x.rolle.id === zeige.rolle);
                        return o ? <Erklaerung titel={<RollenSchild rolle={o.rolle} />} tut={o.rolle.tut} bringt={o.rolle.bringt} kostet={o.rolle.kostet} passt={o.rolle.passt} beiSpieler={{ name: k.name, text: o.beiSpieler }} zeichen={o.zeichen} /> : null;
                      })()
                    : null}
                </div>
              ) : null}
            </div>
            <dl className={`rl-werte${k.faehigkeiten.some((f) => f.hell) ? " hat-hell" : ""}`}>
              {k.faehigkeiten.map((f) => (
                <div key={f.id} className={f.hell ? "is-hell" : ""} tabIndex={0} data-testid={`rollen-balken-${f.id}`}>
                  <dt><span aria-hidden="true">{f.zeichen}</span> {f.label}</dt>
                  <dd>
                    <span><i className={ton(f.ton)} style={{ width: `${Math.max(1, Math.min(100, f.wert))}%` }} /></span>
                  </dd>
                  <div className="rl-erkl rl-erkl--balken" role="tooltip">{f.erklaerung}</div>
                </div>
              ))}
            </dl>
            <p className="rl-satz">{k.satz}{k.satzRot ? <span className="rl-ton--schlecht"> {k.satzRot}</span> : null}</p>
            {k.reihen.map((r) => (
              <div key={r.titel} className="rl-block">
                <small>{r.titel}</small>
                <div className="rl-ziele">
                  {r.ziele.length === 0 ? <span className="rl-ziele__leer">niemand</span> : null}
                  {r.ziele.map((z) => (
                    <button key={z.id} type="button" className={z.aktiv ? "is-an" : ""} disabled={gesperrt || r.nurAnzeige || z.aus} title={z.tipp} onClick={() => props.onZiel(k.id, r.schluessel, z.id)}>
                      {z.portraitUrl !== undefined ? <Bild url={z.portraitUrl} name={z.name} klasse="rl-mini" /> : null}
                      {z.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </article>
        ))}
      </div>
      {props.fuss ? <footer className="rl-fuss">{props.fuss}</footer> : null}
    </div>{rahmen.ziel ? createPortal(fertig, rahmen.ziel) : null}</>,
    document.body,
  );
}
