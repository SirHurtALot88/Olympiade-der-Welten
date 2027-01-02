"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { buildGeldflussModell, type GeldflussModell, type GeldflussPosten } from "@/lib/finance/geldfluss-modell";
import type { FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";

/**
 * GELDFLUSS (Chris, 20.12.): Einnahmen und Ausgaben der Saison als zwei Balken im selben Maßstab, dazu Lücke bzw. Überschuss
 * und Kasse. Reine Anzeige aus den GuV-Posten (`lib/finance/geldfluss-modell.ts`). Farbe: Richtung (Farbkonzept Abschnitt 4),
 * Grün Einnahme, Rot Ausgabe; Gestrichelt ist, was fehlt. Zahlen immer dabei, die genauen Werte im Hover.
 */
const zahl = (v: number, stellen = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const C = (v: number, stellen = 1) => `${zahl(v, stellen)} C`;
const MINUS = "\u2212";
const vz = (v: number) => (v > 0.004 ? "+" : v < -0.004 ? MINUS : "");
const prozent = (teil: number, gesamt: number) => (gesamt > 0 ? `${Math.round((teil / gesamt) * 100)} %` : "–");

/** Ab diesem Anteil der Achse steht der Name im Segment, darunter nur im Hover und in der Zeile unter dem Balken. */
const MIN_BESCHRIFTUNG = 0.055;

const mehrzahl = (label: string) => ["Sponsoren", "Vorstandsziele", "TV-Gelder", "Tickets", "Ticket-Einnahmen", "Gehälter"].includes(label);

function Segment({
  p,
  index,
  achseMax,
  seite,
  summe,
  hover,
}: {
  p: GeldflussPosten;
  index: number;
  achseMax: number;
  seite: "ein" | "aus";
  summe: number;
  hover: ReactNode;
}) {
  const anteil = p.betrag / achseMax;
  const beschriftet = anteil >= MIN_BESCHRIFTUNG;
  return (
    <HoverKarte<HTMLDivElement> inhalt={hover} ausrichtung="mitte">
      {(h) => (
        <div
          {...h}
          tabIndex={0}
          className={`fin-gf-seg is-${seite}${beschriftet ? "" : " is-klein"}`}
          style={{ width: `${anteil * 100}%`, "--gf-i": index } as CSSProperties}
          data-testid={`fin-gf-${seite}-${p.key}`}
          aria-label={`${p.label} ${C(p.betrag)} (${prozent(p.betrag, summe)})`}
        >
          {beschriftet ? (
            <>
              {/* Im Balken ist wenig Platz: der volle Name steht beim Drüberfahren. */}
              {/* Mit Quellen darunter stehen Name und Zahl in einer Zeile, sonst wird die letzte Quelle unten abgeschnitten. */}
              <div className={p.teile && p.key !== "kleinkram" && anteil >= 0.15 ? "fin-gf-segkopf" : "fin-gf-segstapel"}>
                <b>{p.key === "tickets" ? "Tickets" : p.label}</b>
                <span className="bc-t">
                  {zahl(p.betrag)}
                  {anteil >= 0.12 ? ` · ${prozent(p.betrag, summe)}` : ""}
                </span>
              </div>
              {(p.key === "kleinkram" ? undefined : p.teile)?.map((t) => (
                <small key={t.label} className="bc-t">
                  {t.label === "Dauerkarten" ? "Karten" : t.label} {zahl(t.betrag)}
                </small>
              ))}
            </>
          ) : null}
        </div>
      )}
    </HoverKarte>
  );
}

function PostenHover({ p, summe, seite }: { p: GeldflussPosten; summe: number; seite: "ein" | "aus" }) {
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{p.label}</b>
        <span>{seite === "ein" ? "Einnahme" : "Ausgabe"}</span>
      </div>
      <div className="fin-gf-hk">
        <span>Betrag</span>
        <strong className="bc-t">{C(p.betrag, 2)}</strong>
        <span>Anteil</span>
        <strong className="bc-t">
          {prozent(p.betrag, summe)} der {seite === "ein" ? "Einnahmen" : "Ausgaben"}
        </strong>
        {p.teile?.map((t) => (
          <Fragment key={t.label}>
            <span>{t.label}</span>
            <strong className="bc-t">{C(t.betrag, 2)}</strong>
          </Fragment>
        ))}
        {p.note && !p.teile ? (
          <>
            <span>Zusatz</span>
            <strong>{p.note}</strong>
          </>
        ) : null}
      </div>
    </>
  );
}

function Balken({
  titel,
  seite,
  posten,
  summe,
  g,
  rest,
}: {
  titel: string;
  seite: "ein" | "aus";
  posten: GeldflussPosten[];
  summe: number;
  g: GeldflussModell;
  rest?: ReactNode;
}) {
  // Viele kleine Posten sind als Zeile nicht lesbar: sie stehen zusammen als „Sonstiges“, die Einzelheiten im Hover.
  const klein = posten.filter((p) => p.betrag / g.achseMax < MIN_BESCHRIFTUNG);
  const sonstiges: GeldflussPosten | null =
    klein.length > 1
      ? { key: "kleinkram", label: "Sonstiges", betrag: Math.round(klein.reduce((x, p) => x + p.betrag, 0) * 100) / 100, note: null, teile: klein.map((p) => ({ label: p.label, betrag: p.betrag })) }
      : null;
  const gezeigt = sonstiges ? [...posten.filter((p) => !klein.includes(p)), sonstiges] : posten;
  const unten = sonstiges ? (sonstiges.betrag / g.achseMax < MIN_BESCHRIFTUNG ? [sonstiges] : []) : klein;
  return (
    <div className="fin-gf-zeile">
      <div className="fin-gf-kopf">
        <span>{titel}</span>
        <strong className={`bc-t is-${seite}`}>{C(summe)}</strong>
      </div>
      <div className="fin-gf-bahn">
        {gezeigt.map((p, i) => (
          <Segment key={p.key} p={p} index={i} achseMax={g.achseMax} seite={seite} summe={summe} hover={<PostenHover p={p} summe={summe} seite={seite} />} />
        ))}
        {rest}
      </div>
      {unten.length > 0 ? (
        <div className="fin-gf-klein bc-t">
          {unten.map((p) => (
            <HoverKarte<HTMLSpanElement> key={p.key} inhalt={<PostenHover p={p} summe={summe} seite={seite} />}>
              {(h) => (
                <span {...h} tabIndex={0}>
                  {p.label} {C(p.betrag)}
                </span>
              )}
            </HoverKarte>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const HOVER_ZEILEN = 12;

/** Einmalige Ausgaben und Erlöse der Saison, getrennt vom laufenden Geschäft. */
function Investitionen({ g }: { g: GeldflussModell }) {
  if (g.investitionen.length === 0) return null;
  const summe = g.investitionen.reduce((s, x) => s + x.betrag, 0);
  return (
    <div className="fin-gf-invest" data-testid="fin-gf-invest">
      <div className="fin-gf-kopf">
        <span>Investitionen (nicht in der GuV)</span>
        <strong className={`bc-t is-${summe >= 0 ? "ein" : "aus"}`}>{vz(summe)}{C(Math.abs(summe))}</strong>
      </div>
      <div className="fin-gf-karten">
        {g.investitionen.map((x) => (
          <HoverKarte<HTMLDivElement>
            key={x.key}
            ausrichtung="mitte"
            inhalt={
              <>
                <div className="bc-hk__kopf"><b>{x.label}</b><span>{x.zeilen.length} {x.zeilen.length === 1 ? "Buchung" : "Buchungen"}</span></div>
                <div className="fin-gf-hk">
                  {x.zeilen.slice(0, HOVER_ZEILEN).map((z, i) => (
                    <Fragment key={i}>
                      <span>{z.text}</span>
                      <strong className="bc-t">{vz(z.betrag)}{C(Math.abs(z.betrag))}</strong>
                    </Fragment>
                  ))}
                  {x.zeilen.length > HOVER_ZEILEN ? (
                    <>
                      <span>{x.zeilen.length - HOVER_ZEILEN} weitere im Kontoauszug</span>
                      <strong className="bc-t">{vz(x.zeilen.slice(HOVER_ZEILEN).reduce((s, z) => s + z.betrag, 0))}{C(Math.abs(x.zeilen.slice(HOVER_ZEILEN).reduce((s, z) => s + z.betrag, 0)))}</strong>
                    </>
                  ) : null}
                </div>
              </>
            }
          >
            {(h) => (
              <div {...h} tabIndex={0} className="fin-gf-karte" data-testid={`fin-gf-invest-${x.key}`}>
                <span>{x.label}</span>
                <strong className={`bc-t is-${x.betrag >= 0 ? "ein" : "aus"}`}>{vz(x.betrag)}{C(Math.abs(x.betrag))}</strong>
              </div>
            )}
          </HoverKarte>
        ))}
      </div>
    </div>
  );
}

/** Kredite und Vorschüsse, jede Art für sich: Aufnahme, Rate, Ablösung, Rückfluss. */
function Kredite({ g }: { g: GeldflussModell }) {
  if (g.kreditPosten.length === 0) return null;
  return (
    <div className="fin-gf-invest" data-testid="fin-gf-kredite">
      <div className="fin-gf-kopf">
        <span>Kredite und Vorschüsse (nicht in der GuV)</span>
      </div>
      <div className="fin-gf-karten">
        {g.kreditPosten.map((p) => (
          <div key={p.key} className="fin-gf-karte">
            <span>{p.label}</span>
            <strong className={`bc-t is-${p.betrag >= 0 ? "ein" : "aus"}`}>{vz(p.betrag)}{C(Math.abs(p.betrag))}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Die Kasse als Rechnung: Saisonstart + laufendes Geschäft + Investitionen (+ Kredite, Sonstiges) = Saisonende. */
function Kassenzeile({ g }: { g: GeldflussModell }) {
  const k = g.kasse;
  if (!k) return null;
  const teile: Array<{ key: string; label: string; wert: number }> = [
    { key: "laufend", label: "laufendes Geschäft", wert: k.laufend },
    { key: "invest", label: "Investitionen", wert: k.investitionen },
    ...(Math.abs(k.kredite) > 0.04 ? [{ key: "kredite", label: "Kredite und Vorschüsse", wert: k.kredite }] : []),
    ...(Math.abs(k.sonstiges) > 0.14 ? [{ key: "sonstiges", label: "Sonstiges (siehe Kontoauszug)", wert: k.sonstiges }] : []),
  ];
  return (
    <div className="fin-gf-kasse" data-testid="fin-gf-kasse">
      <div className="fin-gf-glied">
        <span>Kasse am Saisonstart</span>
        <strong className="bc-t">{C(k.start)}</strong>
      </div>
      {teile.map((t) => (
        <div key={t.key} className="fin-gf-glied" data-testid={`fin-gf-kasse-${t.key}`}>
          <i aria-hidden="true">{t.wert < 0 ? MINUS : "+"}</i>
          <span>{t.label}</span>
          <strong className={`bc-t is-${t.wert >= 0 ? "ein" : "aus"}`}>{C(Math.abs(t.wert))}</strong>
        </div>
      ))}
      <div className="fin-gf-glied is-ende" data-testid="fin-gf-kasse-ende">
        <i aria-hidden="true">=</i>
        <span>{g.saisonendeGebucht ? "Kasse am Saisonende" : "Saisonende (Prognose)"}</span>
        <strong className="bc-t">{C(k.ende)}</strong>
        <small>heute {C(g.kasseHeute)}</small>
      </div>
    </div>
  );
}

export function GeldflussGrafik({ m }: { m: FinanzSeiteModell }) {
  const g = buildGeldflussModell(m);
  if (!g) {
    return (
      <div className="fin-leer" data-testid="fin-geldfluss">
        <b>Noch keine Posten.</b>
        <span>Sobald die GuV der Saison steht, zeigt diese Grafik, woher das Geld kommt und wohin es geht.</span>
      </div>
    );
  }
  const luecke = g.luecke;
  const fehlt = luecke > 0.04;
  const ueberschuss = luecke < -0.04;
  const prozentX = (v: number) => `${Math.max(0, Math.min(100, (v / g.achseMax) * 100))}%`;
  const linien: number[] = [];
  for (let v = 0; v <= g.achseMax + 1e-6; v += g.schritt) linien.push(v);
  return (
    <div className="fin-gf" data-testid="fin-geldfluss" style={{ "--gf-n": linien.length - 1 } as CSSProperties}>
      <div className="fin-gf-leg" aria-hidden="true">
        <span><i className="is-ein" /> Einnahmen</span>
        <span><i className="is-aus" /> Ausgaben</span>
        {fehlt || ueberschuss ? <span><i className={fehlt ? "is-luecke" : "is-uebrig"} /> {fehlt ? "Lücke" : "Überschuss"}</span> : null}
        <span>alle Balken im selben Maßstab, Linien alle {zahl(g.schritt, 0)} C</span>
      </div>
      <div className="fin-gf-feld">
        <div className="fin-gf-raster" aria-hidden="true">
          {linien.map((v) => (
            <i key={v} style={{ left: prozentX(v) }} />
          ))}
        </div>
        <Balken
          titel="Einnahmen ganze Saison"
          seite="ein"
          posten={g.einnahmen}
          summe={g.summeEin}
          g={g}
          rest={
            fehlt ? (
              <HoverKarte<HTMLDivElement>
                ausrichtung="mitte"
                inhalt={
                  <>
                    <div className="bc-hk__kopf"><b>Lücke</b><span>Ausgaben minus Einnahmen</span></div>
                    <div className="fin-gf-hk">
                      <span>Einnahmen</span><strong className="bc-t">{C(g.summeEin, 2)}</strong>
                      <span>Ausgaben</span><strong className="bc-t">{C(g.summeAus, 2)}</strong>
                      <span>Es fehlen</span><strong className="bc-t">{C(luecke, 2)}</strong>
                    </div>
                  </>
                }
              >
                {(h) => (
                  <div {...h} tabIndex={0} className="fin-gf-seg is-luecke" style={{ width: `${(luecke / g.achseMax) * 100}%` }} data-testid="fin-gf-luecke">
                    <b>es fehlen</b>
                    <span className="bc-t">{zahl(luecke)} C</span>
                  </div>
                )}
              </HoverKarte>
            ) : null
          }
        />
        <Balken
          titel="Ausgaben ganze Saison"
          seite="aus"
          posten={g.ausgaben}
          summe={g.summeAus}
          g={g}
          rest={
            ueberschuss ? (
              <div className="fin-gf-seg is-uebrig" style={{ width: `${(-luecke / g.achseMax) * 100}%` }} data-testid="fin-gf-uebrig">
                <b>übrig</b>
                <span className="bc-t">{zahl(-luecke)} C</span>
              </div>
            ) : null
          }
        />
        <div className="fin-gf-achse bc-t" aria-hidden="true">
          {linien.map((v) => (
            <span key={v} style={{ left: prozentX(v) }}>
              {zahl(v, 0)} C
            </span>
          ))}
        </div>
      </div>
      <div className="fin-gf-nebeneinander">
        <Investitionen g={g} />
        <Kredite g={g} />
      </div>
      <Kassenzeile g={g} />
      <div className="fin-gf-satz">
        {g.einnahmen[0] ? (
          <span>
            <b>{g.einnahmen[0].label}</b> {mehrzahl(g.einnahmen[0].label) ? "bringen" : "bringt"} {C(g.einnahmen[0].betrag)}, das sind {prozent(g.einnahmen[0].betrag, g.summeEin)} aller Einnahmen.
          </span>
        ) : null}
        {g.ausgaben[0] ? (
          <span>
            <b>{g.ausgaben[0].label}</b> {mehrzahl(g.ausgaben[0].label) ? "sind" : "ist"} {C(g.ausgaben[0].betrag)} von {C(g.summeAus)} Ausgaben ({prozent(g.ausgaben[0].betrag, g.summeAus)}).
          </span>
        ) : null}
        <span>
          {fehlt
            ? `Es fehlen ${C(luecke)}. Die Kasse geht von ${C(g.kasseHeute)} auf ${C(g.kasseEnde)}.`
            : ueberschuss
              ? `Es bleiben ${C(-luecke)} übrig. Die Kasse geht von ${C(g.kasseHeute)} auf ${C(g.kasseEnde)}.`
              : `Einnahmen und Ausgaben halten sich die Waage. Kasse am Saisonende ${C(g.kasseEnde)}.`}
        </span>
      </div>
    </div>
  );
}
