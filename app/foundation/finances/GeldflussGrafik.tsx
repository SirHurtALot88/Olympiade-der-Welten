"use client";

import type { CSSProperties, ReactNode } from "react";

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
              <b>{p.label}</b>
              <span className="bc-t">
                {zahl(p.betrag)}
                {anteil >= 0.12 ? ` · ${prozent(p.betrag, summe)}` : ""}
              </span>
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
        {p.note ? (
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
  const klein = posten.filter((p) => p.betrag / g.achseMax < MIN_BESCHRIFTUNG);
  return (
    <div className="fin-gf-zeile">
      <div className="fin-gf-kopf">
        <span>{titel}</span>
        <strong className={`bc-t is-${seite}`}>{C(summe)}</strong>
      </div>
      <div className="fin-gf-bahn">
        {posten.map((p, i) => (
          <Segment key={p.key} p={p} index={i} achseMax={g.achseMax} seite={seite} summe={summe} hover={<PostenHover p={p} summe={summe} seite={seite} />} />
        ))}
        {rest}
      </div>
      {klein.length > 0 ? (
        <div className="fin-gf-klein bc-t">
          {klein.map((p) => (
            <span key={p.key}>
              {p.label} {C(p.betrag)}
            </span>
          ))}
        </div>
      ) : null}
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
  const kasseDiff = g.kasseEnde - g.kasseHeute;
  const kasseFalltAb = kasseDiff < -0.04;
  const kasseStaerker = Math.max(0, Math.min(g.kasseHeute, g.kasseEnde));
  const kasseRand = Math.abs(kasseDiff);

  return (
    <div className="fin-gf" data-testid="fin-geldfluss" style={{ "--gf-n": linien.length - 1 } as CSSProperties}>
      <div className="fin-gf-leg" aria-hidden="true">
        <span><i className="is-ein" /> Einnahmen</span>
        <span><i className="is-aus" /> Ausgaben</span>
        <span><i className="is-luecke" /> {fehlt ? "Lücke" : "Überschuss"}</span>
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
        <Balken titel="Ausgaben ganze Saison" seite="aus" posten={g.ausgaben} summe={g.summeAus} g={g} />
        <div className="fin-gf-zeile">
          <div className="fin-gf-kopf">
            <span>Kasse</span>
          </div>
          <div className="fin-gf-bahn">
            <HoverKarte<HTMLDivElement>
              ausrichtung="mitte"
              inhalt={
                <>
                  <div className="bc-hk__kopf"><b>Kasse</b><span>{g.saisonendeGebucht ? "Saisonende gebucht" : "Prognose Saisonende"}</span></div>
                  <div className="fin-gf-hk">
                    <span>Heute</span><strong className="bc-t">{C(g.kasseHeute, 2)}</strong>
                    <span>Saisonende</span><strong className="bc-t">{C(g.kasseEnde, 2)}</strong>
                    <span>Unterschied</span><strong className="bc-t">{vz(kasseDiff)}{zahl(Math.abs(kasseDiff), 2)} C</strong>
                  </div>
                </>
              }
            >
              {(h) => (
                <div
                  {...h}
                  tabIndex={0}
                  className="fin-gf-seg is-kasse"
                  style={{ width: prozentX(kasseFalltAb ? kasseStaerker : Math.max(0, g.kasseHeute)) }}
                  data-testid="fin-gf-kasse"
                >
                  <b>{kasseFalltAb ? "Saisonende" : "heute"} {C(kasseFalltAb ? g.kasseEnde : g.kasseHeute)}</b>
                </div>
              )}
            </HoverKarte>
            {kasseRand > 0.04 && Math.max(g.kasseHeute, g.kasseEnde) > 0 ? (
              <div
                className={`fin-gf-seg is-kasserest${kasseFalltAb ? "" : " is-plus"}`}
                style={{ width: `${(Math.max(0, Math.max(g.kasseHeute, g.kasseEnde) - Math.max(0, Math.min(g.kasseHeute, g.kasseEnde))) / g.achseMax) * 100}%` }}
              >
                <b className="bc-t">{vz(kasseDiff)}{zahl(kasseRand)}</b>
              </div>
            ) : null}
            <div className="fin-gf-notiz">
              <b className="bc-t">{kasseFalltAb ? `heute ${C(g.kasseHeute)}` : `Saisonende ${C(g.kasseEnde)}`}</b>
              <span>
                {g.saisonendeGebucht
                  ? "Saison abgerechnet"
                  : fehlt
                    ? "die Lücke zahlt die Kasse"
                    : ueberschuss
                      ? "der Überschuss geht in die Kasse"
                      : "Einnahmen und Ausgaben gleichen sich aus"}
              </span>
            </div>
          </div>
        </div>
        <div className="fin-gf-achse bc-t" aria-hidden="true">
          {linien.map((v) => (
            <span key={v} style={{ left: prozentX(v) }}>
              {zahl(v, 0)} C
            </span>
          ))}
        </div>
      </div>
      <div className="fin-gf-satz">
        {g.einnahmen[0] ? (
          <span>
            <b>{g.einnahmen[0].label}</b> bringt {C(g.einnahmen[0].betrag)}, das sind {prozent(g.einnahmen[0].betrag, g.summeEin)} aller Einnahmen.
          </span>
        ) : null}
        {g.ausgaben[0] ? (
          <span>
            <b>{g.ausgaben[0].label}</b> sind {C(g.ausgaben[0].betrag)} von {C(g.summeAus)} Ausgaben ({prozent(g.ausgaben[0].betrag, g.summeAus)}).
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
