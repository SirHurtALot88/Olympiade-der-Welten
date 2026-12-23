"use client";

import { eckenPunkt, NETZ_GRUPPEN, netzPunkte, type Punkt } from "@/lib/foundation/disziplin-netz-modell";
import { ACHSEN, ATTRIBUT_LABEL, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { fuehrung, istGenau, mitteVon, type Bereich, type Fuehrung } from "@/lib/foundation/spielerprofil-vergleich-modell";
import { AttributWert, attributFarbWert } from "../stufen-anzeige";
import type { Auswertung } from "./auswertung";
import { bereichText, HoverInhalt, HoverReihe, Linie, SortKopf, sortiert, useSortierung } from "./teile";
import { attributVon, type Disziplin } from "./vergleich-daten";

/** Mitte: das Netz der acht Ecken mit allen Spielern übereinander, darunter die zwölf Attribute. */

const BREITE = 440;
const HOEHE = 330;
const MITTE: Punkt = [BREITE / 2, HOEHE / 2];
const RADIUS = 108;

const pfad = (werte: ReadonlyArray<number>) => `M${netzPunkte(werte, RADIUS, MITTE).split(" ").join("L")}Z`;

function Netz({ a, disziplinen }: { a: Auswertung; disziplinen: readonly Disziplin[] }) {
  const achseVon = new Map(disziplinen.map((d) => [d.id, d.achse] as const));
  return (
    <div className="vgl-netz" data-testid="vergleich-netz">
      <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Netz mit acht Ecken">
        {[25, 50, 75, 100].map((r) => (
          <polygon key={r} points={netzPunkte(Array(8).fill(r), RADIUS, MITTE)} className="vgl-ring" />
        ))}
        {a.ecken.map((e, i) => {
          const p = eckenPunkt(i, RADIUS, MITTE);
          return <line key={e.id} x1={MITTE[0]} y1={MITTE[1]} x2={p[0]} y2={p[1]} className="vgl-ring" />;
        })}
        {[...a.spieler].reverse().map((e) => {
          const i = a.spieler.indexOf(e);
          const werte = a.ecken.map((ecke) => ecke.werte[i] ?? null);
          const unsicher = werte.some((w) => w && !istGenau(w));
          return unsicher ? (
            <path
              key={e.s.seite}
              d={`${pfad(werte.map((w) => Math.min(100, w?.bis ?? 0)))} ${pfad(werte.map((w) => w?.von ?? 0))}`}
              className={`vgl-band is-${e.s.seite}`}
              fillRule="evenodd"
              data-testid={`vergleich-netz-band-${e.s.seite}`}
            />
          ) : (
            <polygon key={e.s.seite} points={netzPunkte(werte.map((w) => (w ? w.von : 0)), RADIUS, MITTE)} className={`vgl-flaeche is-${e.s.seite}`} />
          );
        })}
        {a.ecken.map((ecke, i) => {
          const L = eckenPunkt(i, RADIUS + 14, MITTE);
          const anker = Math.abs(L[0] - MITTE[0]) < 8 ? "middle" : L[0] > MITTE[0] ? "start" : "end";
          const oben = L[1] < MITTE[1] - 8;
          const y = i === 0 ? L[1] - 16 : i === 4 ? L[1] + 10 : oben ? L[1] - 8 : L[1] > MITTE[1] + 8 ? L[1] + 6 : L[1] - 4;
          const gruppe = NETZ_GRUPPEN[i]!;
          const achse: AchseId = achseVon.get(gruppe.disziplinen[0]!) ?? "pow";
          return (
            <text key={ecke.id} x={L[0]} y={y} textAnchor={anker} className="vgl-ecktext" data-testid={`vergleich-ecke-${ecke.id}`}>
              <tspan className="vgl-eckname" style={{ fill: `var(--bereich-${achse})` }} x={L[0]}>
                {ecke.name}
              </tspan>
              <tspan x={L[0]} dy="16">
                {a.spieler.map((e, j) => (
                  <tspan key={e.s.seite} className={`vgl-eckwert is-${e.s.seite}`} dx={j === 0 ? 0 : 6}>
                    {netzZahl(ecke.werte[j] ?? null)}
                  </tspan>
                ))}
              </tspan>
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function netzZahl(w: Bereich | null): string {
  if (!w) return "?";
  const von = Math.round(w.von);
  const bis = Math.round(w.bis);
  return von === bis ? String(von) : `${von}–${bis}`;
}

type AttributReihe = { key: string; name: string; achse: AchseId; werte: Array<ReturnType<typeof attributVon>>; f: Fuehrung };

export function VergleichNetzAttribute({ a, disziplinen }: { a: Auswertung; disziplinen: readonly Disziplin[] }) {
  const { sort, klick } = useSortierung();
  const reihen: AttributReihe[] = ACHSEN.flatMap((achse) =>
    achse.attribute.map((key) => {
      const werte = a.spieler.map((e) => attributVon(e.s, key));
      return { key, name: ATTRIBUT_LABEL[key], achse: achse.id, werte, f: fuehrung(werte.map((w) => w.bereich)) };
    }),
  );
  const geordnet = sortiert<AttributReihe>(reihen, sort, (r, spalte) => {
    if (spalte === "name") return r.name;
    if (spalte === "vorn") return r.f.art === "sicher" ? r.f.vorsprung : null;
    const b = r.werte[Number(spalte.slice(1))]?.bereich ?? null;
    return b ? mitteVon(b) : null;
  });
  return (
    <section className="vgl-tafel vgl-netztafel" data-testid="vergleich-netz-tafel">
      <header>
        <h2>Netz und Attribute</h2>
        <span>wo jeder stark ist</span>
      </header>
      <Netz a={a} disziplinen={disziplinen} />
      <div className={`vgl-atab hat-${a.spieler.length}`} role="table" data-testid="vergleich-attribute">
        <div className="vgl-az vgl-az--kopf" role="row">
          <SortKopf spalte="name" sort={sort} klick={klick} className="links">
            Attribut
          </SortKopf>
          {a.spieler.map((e, i) => (
            <SortKopf key={e.s.seite} spalte={`s${i}`} sort={sort} klick={klick}>
              <Linie seite={e.s.seite} />
              {e.s.kurz}
            </SortKopf>
          ))}
          <SortKopf spalte="vorn" sort={sort} klick={klick} className="links">
            vorn
          </SortKopf>
        </div>
        {geordnet.map((r) => (
          <HoverReihe
            key={r.key}
            className="vgl-az"
            testId={`vergleich-attribut-${r.key}`}
            inhalt={
              <HoverInhalt
                titel={r.name}
                zeilen={a.spieler.map((e, i) => [e.s.name, r.werte[i]?.bereich ? bereichText(r.werte[i]!.bereich) : "noch nicht aufgedeckt"])}
                fuss="Bereiche sind, was unsere Scouts bisher wissen. Genannt ist, wer sicher vorn liegt."
              />
            }
          >
            <span className="vgl-az__name" style={{ ["--vgl-achse" as string]: `var(--bereich-${r.achse})` }}>
              {r.name}
            </span>
            {r.werte.map((w, i) => (
              <span key={a.spieler[i]!.s.seite} className="vgl-az__wert">
                <AttributWert wert={w.zeile?.value ?? null} unten={attributFarbWert(w.zeile)} text={w.zeile?.rangeLabel ?? w.zeile?.ratingLabel ?? "?"} />
              </span>
            ))}
            <span className="vgl-mehr">
              {r.f.art === "sicher" ? (
                <b className={`is-${a.spieler[r.f.index]!.s.seite}`}>
                  {a.spieler[r.f.index]!.s.kurz} +{r.f.vorsprung}
                </b>
              ) : (
                <small>{r.f.art === "gleich" ? "gleich" : "offen"}</small>
              )}
            </span>
          </HoverReihe>
        ))}
      </div>
    </section>
  );
}
