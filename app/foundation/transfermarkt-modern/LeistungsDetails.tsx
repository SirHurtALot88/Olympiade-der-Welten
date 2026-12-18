"use client";

import { DISZIPLIN_FARBE, FARBE_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import type { VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";

import { de } from "./tm-format";

type Bereich = "pow" | "spe" | "men" | "soc";
const BEREICHE: Bereich[] = ["pow", "spe", "men", "soc"];

/**
 * MEHR LEISTUNGSDATEN der Verkaufs-Einschätzung (Chris 18.12.: „im VK-Screen ist noch Platz für ein paar mehr Stats oder Grafiken …
 * was hat sie an PPs in POW SPE MEN SOC geholt, Verletzungen“). Reine Anzeige: alle Zahlen kommen fertig aus `baueVerhandlungsInfo`
 * (`ppJeDisziplin`, `ppVerlauf`, `verletzungsListe`), hier wird nur gruppiert und gezeichnet. Bereichsfarben wie überall (`--bereich-*`),
 * Hover zeigt die Disziplinen hinter einem Balken bzw. den Spieltag hinter einer Säule.
 */
export default function LeistungsDetails({ info }: { info: VerhandlungsInfo | null }) {
  if (!info) return null;
  const saison = info.saisons.find((s) => (s.ppJeDisziplin?.length ?? 0) > 0) ?? null;
  const jeBereich = BEREICHE.map((id) => {
    const diszis = (saison?.ppJeDisziplin ?? []).filter((d) => DISZIPLIN_FARBE[d.disziplinId] === id);
    return { id, pp: diszis.reduce((summe, d) => summe + d.pp, 0), diszis };
  });
  const summe = jeBereich.reduce((s, b) => s + Math.max(0, b.pp), 0);
  const verlauf = saison?.aktuell ? info.ppVerlauf ?? [] : [];
  const spitze = Math.max(1, ...verlauf.map((v) => v.pp));
  const verletzungen = info.verletzungsListe ?? [];

  return (
    <div className="dsp ld" data-testid="tisch-leistung-details">
      <h4>PP nach Bereich{saison ? ` · ${saison.label}` : ""}</h4>
      {saison && summe > 0 ? (
        <div className="ld-bereiche" data-testid="ld-bereiche">
          {jeBereich.map((b) => (
            <div key={b.id} className={`ld-b ld-${b.id}`} tabIndex={0}>
              <span className="ld-name">{FARBE_LABEL[b.id]}</span>
              <span className="ld-bahn" role="img" aria-label={`${FARBE_LABEL[b.id]} ${de(b.pp, 1)} PP`}>
                <i style={{ width: `${Math.max(b.pp > 0 ? 3 : 0, (b.pp / summe) * 100)}%` }} />
              </span>
              <b className="t">{de(b.pp, 1)}</b>
              <small className="t">{summe > 0 ? Math.round((b.pp / summe) * 100) : 0} %</small>
              <span className="ld-tip" role="tooltip">
                {b.diszis.length ? (
                  b.diszis.map((d) => (
                    <span key={d.disziplinId}>
                      {d.name}
                      <b className="t">{de(d.pp, 1)}</b>
                    </span>
                  ))
                ) : (
                  <span>Keine PP in {FARBE_LABEL[b.id]}</span>
                )}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="hin">Noch keine PP gebucht.</div>
      )}

      {verlauf.length > 1 ? (
        <>
          <h4>PP je Spieltag</h4>
          <div className="ld-verlauf" data-testid="ld-verlauf">
            {verlauf.map((v) => (
              <div key={v.matchdayId} className="ld-s" tabIndex={0}>
                <i style={{ height: `${Math.max(4, (v.pp / spitze) * 100)}%` }} />
                <span className="ld-tip" role="tooltip">
                  {v.label}
                  <b className="t">{de(v.pp, 1)} PP</b>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <h4>Verletzungs-Historie</h4>
      {verletzungen.length ? (
        <div className="ld-verl" data-testid="ld-verletzungen">
          {verletzungen.slice(0, 5).map((v) => (
            <div key={v.eventId}>
              <span>{v.saison.replace("Saison ", "S")} · {v.spieltag}</span>
              <b className="t">{v.verpasst} {v.verpasst === 1 ? "Spieltag" : "Spieltage"} verpasst</b>
            </div>
          ))}
          {verletzungen.length > 5 ? <div className="hin">+ {verletzungen.length - 5} ältere</div> : null}
        </div>
      ) : (
        <div className="hin">Bisher keine Verletzungen.</div>
      )}
    </div>
  );
}
