"use client";

/**
 * ROLLEN-BILDSCHIRM, der ALLGEMEINE Baustein (02.01.): Kopf, Grundtaktik, eine Karte je Spieler, Erklaerungskarte beim Drueberfahren, Fuss. Jede Disziplin liefert nur ihre Inhalte
 * (Time Trial: `ZeitfahrenRollen.tsx`). Keine Disziplin-Woerter in dieser Datei.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { GrundtaktikDef, RolleDef } from "@/lib/rollen/rollen-plan";
import "./rollen.css";

export type RollenTon = "gut" | "mittel" | "schlecht";

export type RollenZiel = { id: string; name: string; portraitUrl?: string | null; aktiv: boolean };

export type RollenKarte = {
  id: string;
  name: string;
  portraitUrl?: string | null;
  rolle: RolleDef;
  /** Wahl des Managers (true) oder Vorschlag. */
  eigene: boolean;
  faehigkeiten: Array<{ label: string; wert: number }>;
  warum: string;
  mitmachen: { text: string; ton: RollenTon };
  plan: string;
  planPreis?: string | null;
  optionen: Array<{ rolle: RolleDef; passung: { text: string; ton: RollenTon }; beiSpieler: string }>;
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

function Erklaerung({ titel, tut, bringt, kostet, passt, beiSpieler, passung }: { titel: ReactNode; tut: string; bringt: string; kostet: string; passt?: string; beiSpieler?: { name: string; text: string }; passung?: { text: string; ton: RollenTon } }) {
  return (
    <div className="rl-erkl" role="tooltip">
      <div className="rl-erkl__kopf">
        {titel}
        {passung ? <b className={ton(passung.ton)}>{passung.text}</b> : null}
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
  const [bereit, setBereit] = useState(false);
  useEffect(() => {
    setBereit(true);
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onSchliessen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [props]);
  if (!bereit) return null;
  const eigene = karten.some((k) => k.eigene);
  return createPortal(
    <div className="rl-flaeche" role="dialog" aria-modal="true" aria-label={props.ueberzeile} data-testid="rollen-bildschirm">
      <header className="rl-kopf">
        {props.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="rl-logo" src={props.logoUrl} alt="" />
        ) : null}
        <div>
          <small>{props.ueberzeile}</small>
          <h2>{props.titel}</h2>
        </div>
        <button type="button" className="rl-zurueck" onClick={props.onSchliessen} data-testid="rollen-schliessen">Fertig</button>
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
            <div className="rl-karte__kopf">
              <Bild url={k.portraitUrl} name={k.name} klasse="rl-por" />
              <div>
                <h3>{k.name}</h3>
                <div className="rl-wahl">
                  <button type="button" className="rl-wahl__knopf" disabled={gesperrt} aria-expanded={offen === k.id} onClick={() => setOffen(offen === k.id ? null : k.id)}>
                    <RollenSchild rolle={k.rolle} /> <span aria-hidden="true">▾</span>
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
                          <RollenSchild rolle={o.rolle} />
                          <b className={ton(o.passung.ton)}>{o.passung.text}</b>
                        </button>
                      ))}
                      {zeige?.karte === k.id
                        ? (() => {
                            const o = k.optionen.find((x) => x.rolle.id === zeige.rolle);
                            return o ? <Erklaerung titel={<RollenSchild rolle={o.rolle} />} tut={o.rolle.tut} bringt={o.rolle.bringt} kostet={o.rolle.kostet} passt={o.rolle.passt} beiSpieler={{ name: k.name, text: o.beiSpieler }} passung={o.passung} /> : null;
                          })()
                        : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
            <dl className="rl-werte">
              {k.faehigkeiten.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>
                    <span><i className={ton(f.wert >= 60 ? "gut" : f.wert >= 45 ? "mittel" : "schlecht")} style={{ width: `${Math.max(1, Math.min(100, f.wert))}%` }} /></span>
                    <b>{f.wert}</b>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="rl-block">
              <small>Warum</small>
              <p>{k.warum}</p>
            </div>
            <div className="rl-block">
              <small>Macht die Rolle mit?</small>
              <p className={ton(k.mitmachen.ton)}>{k.mitmachen.text}</p>
            </div>
            <div className="rl-block">
              <small>Plan</small>
              <p>{k.plan}{k.planPreis ? <span className="rl-ton--schlecht"> {k.planPreis}</span> : null}</p>
            </div>
            {k.reihen.map((r) => (
              <div key={r.schluessel} className="rl-block">
                <small>{r.titel}</small>
                <div className="rl-ziele">
                  {r.ziele.length === 0 ? <span className="rl-ziele__leer">niemand</span> : null}
                  {r.ziele.map((z) => (
                    <button key={z.id} type="button" className={z.aktiv ? "is-an" : ""} disabled={gesperrt || r.nurAnzeige} onClick={() => props.onZiel(k.id, r.schluessel, z.id)}>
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
    </div>,
    document.body,
  );
}
