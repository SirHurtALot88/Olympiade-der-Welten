"use client";

/**
 * EINE ZEICHENFUNKTION FUER FEIER, ALBUM-KACHEL UND GROSSANSICHT (29.11., Vorlage: `szeneHtml` im Mockup saisonende-feier-29-11.html).
 *
 * Gezeichnet wird ausschliesslich aus dem Datensatz `ErinnerungsFoto` (Slugs, Plaetze, Raenge, Punkte) plus dem AKTUELLEN Figuren-Index:
 * wer heute eine PixelLab-Figur hat, steht als Figur im Bild (Standpose `south.png`, Jubel per CSS-Huepfer, keine neue Animation), alle
 * anderen als Portrait-Aufsteller auf demselben Platz (Chris, 29.11.: fehlende Figuren werden nicht nachbestellt).
 * Konfetti und Feuerwerk sind die PixelLab-Effektblaetter vom 24.11. (`public/sprites/feier/`), per Takt weitergeschaltet.
 */
import { Fragment, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";

import { figurFussabdruck } from "@/lib/feier/erinnerungsfoto";
import type { ErinnerungsFoto } from "@/lib/feier/feier-typen";

export type FeierSzeneProps = {
  foto: ErinnerungsFoto;
  /** Wappen-URL eines Teams (aus `getTeamLogoModel`), damit die Szene kein Spielstandwissen braucht. */
  logoFuer: (teamId: string, code: string) => string;
  /** Kachel im Album: ohne Hover-Tafel, ohne Bewegung. */
  klein?: boolean;
  /** Abspielen der Feier (Platz 3, 2, Meister, Pokal, Banner, Konfetti nacheinander). Wechselt der Wert, startet sie neu. */
  abspielen?: number;
  id?: string;
  className?: string;
  style?: CSSProperties;
  /** Bedienelemente, die ueber der Buehne liegen (z. B. die Fotowahl der Feier). */
  children?: ReactNode;
};

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

type Tip = { x: number; y: number; breite: number; titel: string; sub: string } | null;

/** Konfetti (24 Bilder, 5 Spalten) und Feuerwerk (16 Bilder, 4 Spalten) per Takt; steht still bei klein oder bewegungsarm. */
function useEffekte(wurzel: React.RefObject<HTMLDivElement | null>, bewegt: boolean) {
  useEffect(() => {
    const el = wurzel.current;
    if (!el) return;
    const konf = Array.from(el.querySelectorAll<HTMLElement>(".sfe-konf b"));
    const feuer = Array.from(el.querySelectorAll<HTMLElement>(".sfe-fw"));
    const still = () => {
      konf.forEach((e, i) => {
        const n = ((i % 9) * 5 + 7) % 24;
        e.style.backgroundPosition = `${(n % 5) * 25}% ${Math.floor(n / 5) * 25}%`;
      });
      feuer.forEach((e) => {
        e.style.backgroundPosition = "66.666% 33.333%";
      });
    };
    const reduziert = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!bewegt || reduziert) {
      still();
      return;
    }
    let takt = 0;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      takt += 1;
      const kf = takt % 24;
      const fw = takt % 40;
      konf.forEach((e, i) => {
        const n = (kf + (i % 9) * 5) % 24;
        e.style.backgroundPosition = `${(n % 5) * 25}% ${Math.floor(n / 5) * 25}%`;
      });
      feuer.forEach((e, i) => {
        const n = (fw + i * 9) % 40;
        e.style.visibility = n < 16 ? "visible" : "hidden";
        if (n < 16) e.style.backgroundPosition = `${(n % 4) * 33.333}% ${Math.floor(n / 4) * 33.333}%`;
      });
    }, 83);
    return () => window.clearInterval(id);
  }, [wurzel, bewegt]);
}

export function FeierSzene({ foto, logoFuer, klein = false, abspielen = 0, id, className, style, children }: FeierSzeneProps) {
  const wurzel = useRef<HTMLDivElement | null>(null);
  const [tip, setTip] = useState<Tip>(null);
  const g0 = foto.gruppen[0];
  const meister = g0 ? g0.rang === 1 : false;
  const titel = foto.art === "siegerehrung" || meister ? "Meister" : foto.aufstieg ? "Aufstieg" : `${g0?.rang ?? 0}. Platz`;
  const feuerwerk = foto.liga === 1 && meister;
  const konfetti = meister || foto.aufstieg === true;
  useEffekte(wurzel, !klein);

  const bewegung = (ev: MouseEvent<HTMLDivElement>) => {
    const ziel = (ev.target as HTMLElement).closest("[data-tip]") as HTMLElement | null;
    const r = wurzel.current?.getBoundingClientRect();
    if (!ziel || !r) {
      setTip(null);
      return;
    }
    const [t, s] = (ziel.getAttribute("data-tip") ?? "|").split("|");
    setTip({ x: ev.clientX - r.left, y: ev.clientY - r.top, breite: r.width, titel: t ?? "", sub: s ?? "" });
  };

  // `abspielen` als Schluessel: bei jeder Wiederholung beginnt die Animation von vorn (Klasse `sfe-spielt` neu setzen).
  const [spielt, setSpielt] = useState(false);
  const vorher = useRef(abspielen);
  useEffect(() => {
    if (abspielen === vorher.current) return;
    vorher.current = abspielen;
    setSpielt(false);
    const t = window.setTimeout(() => setSpielt(true), 20);
    return () => window.clearTimeout(t);
  }, [abspielen]);

  return (
    <div
      ref={wurzel}
      id={id}
      className={`sfe-sz sfe-b${foto.liga}${klein ? "" : " sfe-lebt"}${spielt ? " sfe-spielt" : ""}${className ? ` ${className}` : ""}`}
      style={style}
      onMouseMove={klein ? undefined : bewegung}
      onMouseLeave={klein ? undefined : () => setTip(null)}
      data-testid="feier-szene"
      data-foto={foto.id}
    >
      <div className="sfe-bg" style={{ backgroundImage: `url(/sprites/feier/${foto.buehne}.png)` }} />
      {feuerwerk ? (
        <>
          <i className="sfe-fw sfe-l" />
          <i className="sfe-fw sfe-r" />
        </>
      ) : null}
      {g0 ? (
        <div className="sfe-ban sfe-g1" style={{ ["--bt" as string]: foto.liga === 1 ? 9 : 25 } as CSSProperties}>
          <div className="sfe-kr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="sfe-lk" src="/sprites/feier/lorbeerkranz.png" alt="" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="sfe-lg" src={logoFuer(g0.team, g0.code)} alt="" />
          </div>
          <b>{titel}</b>
          <span>{g0.name}</span>
          <small>
            Liga {foto.liga} · Saison {foto.nr ?? ""}
          </small>
          <small>
            {foto.art === "siegerehrung" || meister ? "" : `${g0.rang}. Platz · `}
            {g0.punkte.toLocaleString("de-DE")} Punkte
          </small>
        </div>
      ) : null}
      {foto.gruppen.map((g, gi) => {
        const cls = `sfe-g${gi + 1}`;
        return (
          <FigurenGruppe key={`${g.team}-${gi}`} foto={foto} gi={gi} cls={cls} logoFuer={logoFuer} />
        );
      })}
      {foto.requisiten.map((r, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${r.bild}-${i}`}
          className={`sfe-rq sfe-g1${i === 0 && r.b > 25 ? " sfe-tro" : ""}`}
          style={{ ["--x" as string]: r.x, ["--y" as string]: r.y, ["--b" as string]: r.b, zIndex: Math.round(r.y), transform: r.sp ? "scaleX(-1)" : undefined } as CSSProperties}
          src={`/sprites/${r.bild}.png`}
          alt=""
        />
      ))}
      {konfetti ? (
        <i className="sfe-konf">
          {Array.from({ length: 9 }, (_, ki) => (
            <b key={ki} style={{ ["--c" as string]: ki % 3, ["--r" as string]: Math.floor(ki / 3) } as CSSProperties} />
          ))}
        </i>
      ) : null}
      <i className="sfe-dunkel" />
      {children}
      {!klein && tip ? (
        <span
          className="sfe-tip"
          style={{ display: "block", left: Math.max(4, Math.min(tip.x + 14, tip.breite - 180)), top: Math.max(4, tip.y - 44) }}
        >
          <b>{tip.titel}</b>
          <small>{tip.sub}</small>
        </span>
      ) : null}
    </div>
  );
}

function FigurenGruppe({ foto, gi, cls, logoFuer }: { foto: ErinnerungsFoto; gi: number; cls: string; logoFuer: FeierSzeneProps["logoFuer"] }) {
  const g = foto.gruppen[gi]!;
  return (
    <>
      {g.figuren
        .slice()
        .sort((a, b) => a.y - b.y)
        .map((q) => {
          const bx = figurFussabdruck(q.s);
          const z = Math.round(q.y);
          const tip = `${q.n}|${g.name} · ${q.pp.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} PP in ${q.e} Einsätzen${bx ? "" : " · noch keine Figur"}`;
          if (bx) {
            const k = g.k * (bx[0] >= 128 ? 0.58 : 1) * (q.r ? 0.94 : 1);
            return (
              <Fragment key={`${q.s}-${q.x}-${q.y}`}>
                <i
                  className={`sfe-sch ${cls}`}
                  style={{ ["--x" as string]: q.x, ["--y" as string]: q.y, ["--b" as string]: Math.round((bx[3] - bx[1]) * k * 0.9) } as CSSProperties}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className={`sfe-fg ${cls}${gi === 0 ? " sfe-j" : ""}`}
                  style={
                    {
                      ["--x" as string]: q.x,
                      ["--y" as string]: q.y,
                      ["--k" as string]: k.toFixed(3),
                      ["--w" as string]: bx[0],
                      ["--cx" as string]: (bx[1] + bx[3]) / 2,
                      ["--fb" as string]: bx[0] - 1 - bx[4],
                      zIndex: z,
                      ["--d" as string]: `-${((hash(q.s) % 60) / 100).toFixed(2)}s`,
                    } as CSSProperties
                  }
                  src={`/sprites/figuren/${q.s}/south.png`}
                  alt=""
                  data-tip={tip}
                />
              </Fragment>
            );
          }
          return (
            <span
              key={`${q.s}-${q.x}-${q.y}`}
              className={`sfe-st ${cls}`}
              style={{ ["--x" as string]: q.x, ["--y" as string]: q.y, ["--sk" as string]: (g.k / 0.8).toFixed(2), zIndex: z } as CSSProperties}
              data-tip={tip}
              data-aufsteller="1"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/portraits/${q.p ?? q.s}.jpg`} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
              <i />
            </span>
          );
        })}
      {gi > 0 ? (
        <div className={`sfe-pl ${cls}`} style={{ ["--x" as string]: gi === 1 ? -141 : 141 } as CSSProperties}>
          <span>
            <b className={`sfe-g${gi}`}>{g.rang}.</b>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoFuer(g.team, g.code)} alt="" />
            {g.name} <small className="sfe-t">{g.punkte.toLocaleString("de-DE")} P.</small>
          </span>
        </div>
      ) : null}
    </>
  );
}

/** Bildunterschrift wie auf einem echten Mannschaftsfoto: „Hinten v. l.: … · Vorn v. l.: …“. */
export function legendeZeilen(foto: ErinnerungsFoto): Array<{ rang: number; name: string; hinten: string; vorn: string }> {
  return foto.gruppen.map((g) => {
    const links = (r: 0 | 1) =>
      g.figuren
        .filter((q) => q.r === r)
        .sort((a, b) => a.x - b.x)
        .map((q) => q.n)
        .join(", ");
    return { rang: g.rang, name: g.name, hinten: links(1), vorn: links(0) };
  });
}
