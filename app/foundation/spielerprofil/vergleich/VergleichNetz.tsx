"use client";

import {
  eckenPunkt,
  nebelBereichText,
  netzPunkte,
  randStuecke,
  type NetzGruppeId,
  type Punkt,
} from "@/lib/foundation/disziplin-netz-modell";
import { vergleichDiff } from "@/lib/foundation/spielerprofil-vergleich-modell";
import { zahl } from "../bausteine";
import { BEREICH_FARBE, EckKaestchen, eckenFuer, type NetzReferenz, type Seite } from "../start/StartNetz";
import type { StartFelder } from "../start/start-felder";

/**
 * Das große Netz des Vergleich-Reiters (Chris, 20.12.): beide Spieler übereinander, A hell, B violett gestrichelt. An jeder Ecke stehen
 * beide Eckwerte und der Unterschied. Im Scouting-Nebel zeichnet ein Spieler statt der Linie ein Band aus den schon verdeckten
 * Untergrenzen (wie im Netz der Kachel „Disziplinen“), der Unterschied entfällt dann.
 */

const BREITE = 760;
const HOEHE = 446;
const MITTE: Punkt = [BREITE / 2, HOEHE / 2];
const RADIUS = 178;
const ECK_ABSTAND = 13;

function mitteZwischen(p: Punkt, q: Punkt): Punkt {
  return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
}

const pfadVon = (werte: ReadonlyArray<number | null>) => `M${netzPunkte(werte, RADIUS, MITTE).split(" ").join("L")}Z`;

function Zeichnung({ seite, werte, breiten, klasse }: { seite: "a" | "b"; werte: Array<number | null>; breiten: number; klasse: string }) {
  if (breiten > 0) {
    const unten = werte.map((w) => w ?? 0);
    const oben = werte.map((w) => (w == null ? 100 : Math.min(100, w + breiten)));
    return <path d={`${pfadVon(oben)} ${pfadVon(unten)}`} className={`vgl-band is-${seite}`} fillRule="evenodd" data-testid={`vergleich-netz-band-${seite}`} />;
  }
  return (
    <>
      <polygon points={netzPunkte(werte, RADIUS, MITTE)} className={klasse} />
      {seite === "a"
        ? werte.map((w, i) => {
            if (w == null) return null;
            const p = eckenPunkt(i, (RADIUS * Math.min(100, w)) / 100, MITTE);
            return <circle key={i} cx={p[0]} cy={p[1]} r={4.5} className="vgl-punkt" />;
          })
        : null}
    </>
  );
}

export function VergleichNetz({
  a,
  b,
  referenz,
  felder,
  aktivId,
  setAktiv,
}: {
  a: Seite;
  b: Seite;
  referenz: NetzReferenz;
  felder: StartFelder;
  aktivId: NetzGruppeId | null;
  setAktiv: (id: NetzGruppeId | null) => void;
}) {
  const eckenA = eckenFuer(a);
  const eckenB = eckenFuer(b);
  // Ecken oben und unten: Beschriftung darüber bzw. darunter; Diagonalen: nach außen weg vom Rand, damit der Randstreifen nichts verdeckt.
  const seiteVon = (i: number) => ["o", "ro", "r", "ru", "u", "lu", "l", "lo"][i]!;
  return (
    <div className="vgl-netz" data-testid="vergleich-netz">
      <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} className="vgl-svg" role="img" aria-label={`Netz mit acht Ecken: ${a.name} gegen ${b.name}`}>
        {eckenA.map((e) => {
          const V = eckenPunkt(e.index, RADIUS, MITTE);
          const Mp = mitteZwischen(eckenPunkt((e.index + 7) % 8, RADIUS, MITTE), V);
          const Mn = mitteZwischen(V, eckenPunkt((e.index + 1) % 8, RADIUS, MITTE));
          const punkte = [MITTE, Mp, V, Mn].map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
          return <polygon key={e.gruppe.id} points={punkte} className="vgl-keil" fillOpacity={aktivId === e.gruppe.id ? 0.1 : 0} />;
        })}
        {[20, 40, 60, 80, 100].map((r) => (
          <polygon key={r} points={netzPunkte(Array(8).fill(r), RADIUS, MITTE)} className="vgl-ring" strokeOpacity={r === 100 ? 0.75 : 0.28} />
        ))}
        {eckenA.map((e) => {
          const p = eckenPunkt(e.index, RADIUS, MITTE);
          return <line key={e.gruppe.id} x1={MITTE[0]} y1={MITTE[1]} x2={p[0]} y2={p[1]} className="vgl-achse" />;
        })}
        {eckenA.map((e) =>
          randStuecke(e.index, e.gruppe.disziplinen.length, RADIUS + 9, MITTE).map((s, j) => (
            <polyline key={`${e.gruppe.id}-${j}`} points={s.punkte} className="vgl-rand" style={{ stroke: BEREICH_FARBE[referenz.achseVon(e.gruppe.disziplinen[j]!)] }} />
          )),
        )}
        <Zeichnung seite="b" werte={eckenB.map((e) => e.wert)} breiten={eckenB.reduce((m, e) => Math.max(m, e.breite), 0)} klasse="vgl-linie-b" />
        <Zeichnung seite="a" werte={eckenA.map((e) => e.wert)} breiten={eckenA.reduce((m, e) => Math.max(m, e.breite), 0)} klasse="vgl-linie-a" />
      </svg>
      {eckenA.map((ea, i) => {
        const eb = eckenB[i]!;
        const L = eckenPunkt(ea.index, RADIUS + ECK_ABSTAND, MITTE);
        const feld = referenz.feldVon(ea.gruppe.id);
        const diff = a.breite === 0 && b.breite === 0 ? vergleichDiff(ea.wert, eb.wert) : null;
        const text = (wert: number | null, breite: number) => (wert == null ? "kein Wert" : breite > 0 ? nebelBereichText(wert, breite) : zahl(wert, 0));
        return (
          <div
            key={ea.gruppe.id}
            className={`vgl-ecke is-${seiteVon(ea.index)}${aktivId === ea.gruppe.id ? " is-aktiv" : ""}`}
            style={{ left: `${(L[0] / BREITE) * 100}%`, top: `${(L[1] / HOEHE) * 100}%` }}
            data-testid={`vergleich-ecke-${ea.gruppe.id}`}
            tabIndex={0}
            aria-label={`${ea.gruppe.name}: ${a.name} ${text(ea.wert, ea.breite)}, ${b.name} ${text(eb.wert, eb.breite)}`}
            onMouseEnter={() => setAktiv(ea.gruppe.id)}
            onMouseLeave={() => setAktiv(null)}
            onFocus={() => setAktiv(ea.gruppe.id)}
            onBlur={() => setAktiv(null)}
          >
            <span className="vgl-eckname">
              <b>{ea.gruppe.name}</b>
              <span className="vgl-streifen" aria-hidden>
                {ea.gruppe.disziplinen.map((id) => (
                  <i key={id} style={{ background: BEREICH_FARBE[referenz.achseVon(id)] }} />
                ))}
              </span>
            </span>
            <span className="vgl-eckwerte">
              <EckKaestchen wert={ea.wert} breite={ea.breite} mitteFarbe={ea.mitteFarbe} feld={feld} felder={felder} klasse="is-a" />
              <EckKaestchen wert={eb.wert} breite={eb.breite} mitteFarbe={eb.mitteFarbe} feld={feld} felder={felder} klasse="is-b" />
              {diff ? (
                <span className={`vgl-diff is-${diff.ton}`}>
                  {diff.pfeil} {diff.text}
                </span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
