"use client";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { eckenPunkt, netzPunkte, type NetzGruppeId, type Punkt } from "@/lib/foundation/disziplin-netz-modell";
import { wertSchluessel, type EckeZeile } from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { HoverListe } from "../gemeinsam/HoverListe";
import { Tip, de, type HoverKontext, type TipInhalt } from "./hover";
import { RangZelle, WertZelle, nix } from "./zellen";

const BREITE = 400;
const HOEHE = 372;
const MITTE: Punkt = [200, 186];
const RADIUS = 122;

/** Skala des Netzes aus dem, was gezeichnet wird: in Zehnern, mit Luft, mindestens 30 Punkte breit. */
function skala(werte: ReadonlyArray<number | null>): { lo: number; hi: number } {
  const xs = werte.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  if (!xs.length) return { lo: 0, hi: 100 };
  let lo = Math.max(0, Math.floor((Math.min(...xs) - 6) / 10) * 10);
  const hi = Math.min(100, Math.ceil((Math.max(...xs) + 3) / 10) * 10);
  if (hi - lo < 30) lo = Math.max(0, hi - 30);
  return { lo, hi };
}

export function eckeHover(ktx: HoverKontext, e: EckeZeile): TipInhalt {
  const zeilenVon = new Map(ktx.modell.zeilen.map((z) => [z.id, z] as const));
  return {
    titel: `Ecke ${e.name}`,
    zeilen: [
      ...e.disziplinen.map((id) => {
        const z = zeilenVon.get(id)!;
        return { name: z.name, wert: z.liga.rang != null ? `${z.wert.text} · Rang ${z.liga.rang}` : z.wert.text };
      }),
      { name: "Eckwert (Schnitt)", wert: e.wert.text, summe: true },
      ...(ktx.modell.verdeckt
        ? []
        : [
            { name: `${ktx.liga}, Mitte`, wert: de(e.ligaMittel) },
            { name: "Kader-Schnitt", wert: de(e.kaderSchnitt) },
            { name: "Platz im Kader", wert: e.kaderRang != null ? `Nr. ${e.kaderRang}` : "–" },
            { name: "Rang unter allen Spielern", wert: e.ligaRang != null ? `${e.ligaRang} von ${e.ligaVon}` : "–" },
            { name: `PP in Saison ${ktx.modell.saisonNummer ?? ""}`, wert: de(e.pp) },
          ]),
    ],
    fuss: ktx.modell.verdeckt ? "Ohne Scouting nur Bereiche. Fehlt eine Disziplin der Ecke, bleibt sie leer." : "Klick hebt die Disziplinen der Ecke in der Tabelle hervor.",
  };
}

export function DisziplinNetz({
  ktx,
  gewaehlt,
  onEcke,
  gruppeDerWahl,
}: {
  ktx: HoverKontext;
  gewaehlt: NetzGruppeId | null;
  onEcke: (id: NetzGruppeId) => void;
  /** Ecke der gewählten Disziplin (hervorgehoben, solange keine Ecke gewählt ist). */
  gruppeDerWahl: NetzGruppeId | null;
}) {
  const { modell } = ktx;
  const ecken = modell.ecken;
  const verdeckt = modell.verdeckt;
  const eigen = ecken.map((e) => (e.wert.art === "exakt" ? e.wert.von : null));
  const unten = ecken.map((e) => e.wert.von);
  const oben = ecken.map((e) => e.wert.bis);
  const kader = ecken.map((e) => e.kaderSchnitt);
  const liga = ecken.map((e) => e.ligaMittel);
  const { lo, hi } = skala(verdeckt ? [...unten, ...oben] : [...eigen, ...kader, ...liga]);
  const t = (v: number | null | undefined) => (v == null ? null : ((v - lo) / (hi - lo)) * 100);
  const punkte = (werte: ReadonlyArray<number | null>) => netzPunkte(werte.map(t), RADIUS, MITTE);
  const pfad = (werte: ReadonlyArray<number | null>) => `M${punkte(werte).split(" ").join("L")}Z`;
  const ringe: number[] = [];
  for (let v = lo + 10; v <= hi; v += 10) ringe.push(v);
  const vollstaendig = (w: ReadonlyArray<number | null>) => w.every((x) => x != null);
  const anId = gewaehlt ?? gruppeDerWahl;
  const zeilen = [...ecken].sort((a, b) => (wertSchluessel(b.wert) ?? -1) - (wertSchluessel(a.wert) ?? -1));

  return (
    <section className="spd-tafel spd-netztafel" data-testid="spielerprofil-diszi-netz">
      <header>
        <Tip inhalt={{ titel: "Das Netz", fuss: "Acht Ecken, jede der Schnitt ihrer Disziplinen. Klick auf eine Ecke hebt ihre Disziplinen in der Tabelle hervor." }}>
          <h2>Das Netz</h2>
        </Tip>
        <span className="spd-leg">
          <span>
            <u className="is-eigen" />
            {ktx.name}
          </span>
          {!verdeckt && vollstaendig(kader) ? (
            <span>
              <u className="is-kader" />
              Kader
            </span>
          ) : null}
          {!verdeckt && vollstaendig(liga) ? (
            <span>
              <u className="is-liga" />
              {ktx.liga}, Mitte
            </span>
          ) : null}
        </span>
      </header>
      <div className="spd-netz">
        <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Netz mit acht Ecken für ${ktx.name}`}>
          {ringe.map((r) => (
            <g key={r}>
              <polygon points={netzPunkte(Array(8).fill(t(r)), RADIUS, MITTE)} className={`spd-ring${r === hi ? " is-rand" : ""}`} />
              {r < hi ? (
                <text x={MITTE[0] + 3} y={MITTE[1] - (RADIUS * (t(r) ?? 0)) / 100 + 10} className="spd-ringtext">
                  {r}
                </text>
              ) : null}
            </g>
          ))}
          {ecken.map((e, i) => {
            const p = eckenPunkt(i, RADIUS, MITTE);
            return <line key={e.id} x1={MITTE[0]} y1={MITTE[1]} x2={p[0]} y2={p[1]} className="spd-speiche" />;
          })}
          {!verdeckt && vollstaendig(liga) ? <polygon points={punkte(liga)} className="spd-linie-liga" /> : null}
          {!verdeckt && vollstaendig(kader) ? <polygon points={punkte(kader)} className="spd-linie-kader" /> : null}
          {verdeckt ? (
            // Unbekannte Ecke: das Band reicht über die ganze Länge (nichts bekannt), nie auf null gezogen.
            <path
              d={`${pfad(oben.map((x) => x ?? hi))} ${pfad(unten.map((x) => x ?? lo))}`}
              className="spd-band"
              fillRule="evenodd"
              data-testid="spielerprofil-diszi-netz-band"
            />
          ) : vollstaendig(eigen) ? (
            <polygon points={punkte(eigen)} className="spd-linie-eigen" />
          ) : null}
          {ecken.map((e, i) => {
            const aussen = eckenPunkt(i, RADIUS + (i % 4 === 2 ? 30 : 40), MITTE);
            const x = aussen[0];
            const y = aussen[1];
            const an = anId === e.id;
            const innen = !verdeckt && e.wert.von != null ? eckenPunkt(i, (RADIUS * Math.max(0, Math.min(100, t(e.wert.von)!))) / 100, MITTE) : null;
            const tip = eckeHover(ktx, e)!;
            return (
              <HoverKarte<HTMLElement> key={e.id} inhalt={<HoverListe titel={tip.titel} zeilen={tip.zeilen} fuss={tip.fuss} />}>
                {(p) => (
                  <g
                    {...(p as unknown as Record<string, unknown>)}
                    className={`spd-ek${an ? " is-an" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={gewaehlt === e.id}
                    aria-label={`Ecke ${e.name}: ${e.wert.text}`}
                    onClick={() => onEcke(e.id)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        onEcke(e.id);
                      }
                    }}
                    data-testid={`spielerprofil-diszi-ecke-${e.id}`}
                  >
                    <rect x={x - 46} y={y - 21} width={94} height={42} rx={6} />
                    <circle cx={x - 37} cy={y - 8} r={4} className={`spd-b-${e.bereich}`} />
                    <text className="spd-ek-name" x={x - 29} y={y - 3}>
                      {e.name.toUpperCase()}
                    </text>
                    <text className="spd-ek-wert" x={x - 29} y={y + 15}>
                      {e.wert.text}
                    </text>
                    {e.kaderRang != null ? (
                      <text className="spd-ek-nr" x={x + 10} y={y + 15}>
                        Nr. {e.kaderRang}
                      </text>
                    ) : null}
                    {innen ? <circle cx={innen[0]} cy={innen[1]} r={an ? 5 : 3.5} className="spd-punkt" /> : null}
                  </g>
                )}
              </HoverKarte>
            );
          })}
        </svg>
        <div className="spd-et" role="table">
          <div className="spd-et-kopf" role="row">
            <span>Ecke</span>
            <span>Wert</span>
            <span>Alle</span>
          </div>
          {zeilen.map((e) => (
            <button type="button" role="row" key={e.id} className={`spd-et-z${gewaehlt === e.id ? " is-gew" : ""}`} onClick={() => onEcke(e.id)} data-testid={`spielerprofil-diszi-eckzeile-${e.id}`}>
              <span className="spd-ecke">
                <i className={`spd-b-${e.bereich}`} aria-hidden="true" />
                {e.name}
              </span>
              <span>
                <WertZelle wert={e.wert} feld={e.feldAbsolut} />
              </span>
              <span>{e.ligaRang != null ? <RangZelle rang={e.ligaRang} von={e.ligaVon} /> : nix}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
