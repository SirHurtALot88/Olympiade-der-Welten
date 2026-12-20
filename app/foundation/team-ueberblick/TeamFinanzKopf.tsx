"use client";

/**
 * KOPF DER FINANZEN (20.12., Vorbild Football-Manager-Übersicht, Pixel-Stil des Spiels): Kontostand groß, Kontolinie mit Prognose,
 * Einnahmen gegen Ausgaben, verbleibendes Transferbudget, Gehalt gegen Gehaltsbudget. Alle Zahlen kommen aus `baueTeamFinanzen` (`fin.kopf`).
 * Nebel: Bei fremden Teams steht die Kasse nur als Bereich (Stufe), die Linie endet in dieser Spanne, es gibt keine Prognose und keine
 * Vorstands-Zahlen; Einnahmen und Ausgaben zeigen dann die letzte abgeschlossene Saison (exakt).
 */
import type { CSSProperties } from "react";

import { BcPanel } from "@/components/foundation/broadcast";
import type { FinKopf, FinLinienPunkt } from "@/lib/foundation/team-reiter-modell";

import { f1, mitVorzeichen } from "./tue-bausteine";

function Kontolinie({ kopf }: { kopf: FinKopf }) {
  const punkte = kopf.linie;
  if (punkte.length === 0) {
    return <p className="tue-leer">Noch kein Kassenstand gebucht.</p>;
  }
  const alle = punkte.flatMap((p) => [p.wert, p.von ?? p.wert, p.bis ?? p.wert]);
  let lo = Math.min(...alle);
  let hi = Math.max(...alle);
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const wahrLo = lo;
  const wahrHi = hi;
  const pad = (hi - lo) * 0.12;
  lo -= pad;
  hi += pad;
  const x = (p: FinLinienPunkt) => (p.x / kopf.achseBis) * 100;
  const y = (w: number) => 100 - ((w - lo) / (hi - lo)) * 100;
  const gebucht = punkte.filter((p) => p.art === "gebucht");
  const letzteGebucht = gebucht.at(-1) ?? null;
  const prog = letzteGebucht ? [letzteGebucht, ...punkte.filter((p) => p.art === "prognose")] : [];
  const pfad = (zs: FinLinienPunkt[]) => zs.map((p) => `${x(p).toFixed(2)},${y(p.wert).toFixed(2)}`).join(" ");
  const flaeche =
    gebucht.length > 1
      ? `${pfad(gebucht)} ${x(gebucht.at(-1)!).toFixed(2)},100 ${x(gebucht[0]!).toFixed(2)},100`
      : null;
  const nullLinie = lo < 0 && hi > 0 ? y(0) : null;
  const ganzeSaisons = Array.from({ length: kopf.achseBis }, (_, i) => i + 1);
  const nebelPunkt = gebucht.find((p) => p.von != null && p.bis != null) ?? null;
  return (
    <div className="tue-kl" data-testid="tue-kontolinie">
      <div className="tue-kl__flaeche">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {nullLinie != null ? <line className="null" x1="0" x2="100" y1={nullLinie} y2={nullLinie} vectorEffect="non-scaling-stroke" /> : null}
          {ganzeSaisons.slice(0, -1).map((n) => (
            <line key={n} className="teiler" x1={(n / kopf.achseBis) * 100} x2={(n / kopf.achseBis) * 100} y1="0" y2="100" vectorEffect="non-scaling-stroke" />
          ))}
          {flaeche ? <polygon className="flaeche" points={flaeche} /> : null}
          {gebucht.length > 1 ? <polyline className="gebucht" points={pfad(gebucht)} fill="none" vectorEffect="non-scaling-stroke" /> : null}
          {prog.length > 1 ? <polyline className="prognose" points={pfad(prog)} fill="none" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        <span className="tue-kl__ypos hoch bc-t">{f1(wahrHi)}</span>
        <span className="tue-kl__ypos tief bc-t">{f1(wahrLo)}</span>
        {nebelPunkt ? (
          <span
            className="tue-kl__nebel"
            style={{ left: `${x(nebelPunkt)}%`, top: `${y(nebelPunkt.bis!)}%`, height: `${Math.max(2, y(nebelPunkt.von!) - y(nebelPunkt.bis!))}%` }}
            title={`Kasse im Nebel: ${f1(nebelPunkt.von)} bis ${f1(nebelPunkt.bis)} C`}
          />
        ) : null}
        {punkte
          .filter((p) => p.art === "gebucht" && p.label.startsWith("Ende S"))
          .map((p) => (
            <span key={p.label} className="tue-kl__pkt" style={{ left: `${x(p)}%`, top: `${y(p.wert)}%` }} title={`${p.label}: ${f1(p.wert)} C`} />
          ))}
        {letzteGebucht ? (
          <span
            className="tue-kl__pkt jetzt"
            style={{ left: `${x(letzteGebucht)}%`, top: `${y(letzteGebucht.wert)}%` }}
            title={`${letzteGebucht.label}: ${f1(letzteGebucht.wert)} C${letzteGebucht.von != null ? " (Mitte der Spanne)" : ""}`}
          />
        ) : null}
        {kopf.prognoseEnde != null && prog.length > 1 ? (
          <span
            className="tue-kl__pkt prog"
            style={{ left: `${x(prog.at(-1)!)}%`, top: `${y(prog.at(-1)!.wert)}%` }}
            title={`Prognose Saisonende: ${f1(kopf.prognoseEnde)} C`}
          />
        ) : null}
      </div>
      <div className="tue-kl__achse" style={{ gridTemplateColumns: `repeat(${kopf.achseBis}, minmax(0, 1fr))` }}>
        {ganzeSaisons.map((n) => (
          <span key={n} className={n === kopf.achseBis ? "jetzt" : undefined}>
            S{n}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ein Balken mit Wert links und Rest rechts; `ueber` färbt ihn rot, wenn die Grenze überschritten ist. */
function Balken({
  titel,
  wert,
  grenze,
  ton,
  hover,
}: {
  titel: string;
  wert: number;
  grenze: number;
  ton: "gruen" | "rot" | "gold" | "blau";
  hover: string;
}) {
  const anteil = grenze > 0 ? Math.min(1, Math.max(0, wert / grenze)) : 0;
  return (
    <div className="tue-fb" title={hover}>
      <span className="tue-fb__t">{titel}</span>
      <span className="tue-fb__bahn">
        <i className={ton} style={{ width: `${anteil * 100}%` } as CSSProperties} />
      </span>
    </div>
  );
}

export default function TeamFinanzKopf({ kopf }: { kopf: FinKopf }) {
  const k = kopf.kasse;
  const kasseText = k.text ?? "—";
  const prognose = kopf.prognoseEnde;
  const eaMax = Math.max(1, kopf.einAus?.ein ?? 0, kopf.einAus?.aus ?? 0);
  const ergebnis = kopf.einAus ? kopf.einAus.ein - kopf.einAus.aus : null;
  const tb = kopf.transferBudget;
  const g = kopf.gehalt;
  const gehaltUeber = g.wert != null && g.budget != null && g.wert > g.budget;
  return (
    <div className="tue-fkopf" data-testid="tue-finanzkopf">
      <BcPanel
        className="tue-fk tue-fk--konto"
        titel="Kontostand"
        kopfInhalt={
          <span className="tue-legende">
            <i className="gold" />
            gebucht <i className="gold strich" />
            Prognose
          </span>
        }
      >
        <div className="tue-fk__innen tue-fk__innen--konto">
          <div className="tue-fk__kopf">
            <div
              className="tue-fk__gross"
              title={k.exakt ? "Kasse des Teams" : "Die Kasse fremder Teams siehst du nur als Bereich; der wahre Wert liegt darin"}
            >
              <strong className="bc-t">{kasseText}</strong>
              <small>C{k.exakt ? "" : " · Bereich, im Nebel"}</small>
            </div>
            <div
              className="tue-fk__prog"
              title={
                prognose != null
                  ? "Erwarteter Kassenstand nach der Saisonabrechnung: Kasse plus erwartete Posten, vorgemerkte Käufe und Verkäufe eingerechnet"
                  : "Die Prognose gibt es nur für Teams, deren Kasse du exakt siehst"
              }
            >
              <small>Prognose Saisonende</small>
              <strong className="bc-t">{prognose != null ? `${f1(prognose)} C` : "im Nebel"}</strong>
            </div>
          </div>
          <Kontolinie kopf={kopf} />
        </div>
      </BcPanel>

      <BcPanel
        className="tue-fk tue-fk--ea"
        titel="Einnahmen gegen Ausgaben"
        kopfInhalt={
          <span className="tue-hinweis">
            {kopf.einAus ? (kopf.einAus.laufend ? `Saison ${kopf.einAus.nr} bisher` : `Saison ${kopf.einAus.nr}, abgeschlossen`) : ""}
          </span>
        }
      >
        <div className="tue-fk__innen">
          {kopf.einAus ? (
            <>
              <div className="tue-fz">
                <div className="tue-fz__zeile">
                  <span>Einnahmen</span>
                  <b className="bc-t">{f1(kopf.einAus.ein)} C</b>
                </div>
                <Balken titel="" wert={kopf.einAus.ein} grenze={eaMax} ton="gruen" hover={kopf.einAus.laufend ? "Alle Zuflüsse dieser Saison laut Kontoauszug (Sponsor, Arena, Gebäude, Prämien, Verkäufe)" : "Einnahmen der abgeschlossenen Saison laut GuV"} />
              </div>
              <div className="tue-fz">
                <div className="tue-fz__zeile">
                  <span>Ausgaben</span>
                  <b className="bc-t">{f1(kopf.einAus.aus)} C</b>
                </div>
                <Balken titel="" wert={kopf.einAus.aus} grenze={eaMax} ton="rot" hover={kopf.einAus.laufend ? "Alle Abflüsse dieser Saison laut Kontoauszug (Gehälter, Unterhalt, Zinsen, Ablösen)" : "Ausgaben der abgeschlossenen Saison laut GuV"} />
              </div>
              <div className="tue-fz__erg" title="Einnahmen minus Ausgaben">
                <span>Ergebnis</span>
                <b className={`bc-t ${ergebnis != null && ergebnis >= 0 ? "plus" : "minus"}`}>{mitVorzeichen(ergebnis)} C</b>
              </div>
            </>
          ) : (
            <p className="tue-leer">{kopf.kasse.exakt ? "Noch keine abgeschlossene Saison." : "Noch keine abgeschlossene Saison. Die laufende Saison liegt im Nebel."}</p>
          )}
        </div>
      </BcPanel>

      <BcPanel className="tue-fk tue-fk--budget" titel="Budgets" kopfInhalt={<span className="tue-hinweis">Vorstand</span>}>
        <div className="tue-fk__innen">
          {tb ? (
            <div className="tue-fz" title="Was der Vorstand für Ablösen und Gebäude freigegeben hat, was davon ausgegeben ist und was noch frei ist">
              <div className="tue-fz__zeile">
                <span>Verbleibendes Transferbudget</span>
                <b className="bc-t gold">{f1(tb.frei)} C</b>
              </div>
              <Balken titel="" wert={tb.ausgegeben} grenze={tb.gesamt} ton="gold" hover={`${f1(tb.ausgegeben)} von ${f1(tb.gesamt)} C ausgegeben`} />
              <div className="tue-fz__fuss">
                <span>Transferbudget, davon {f1(tb.ausgegeben)} ausgegeben</span>
                <b className="bc-t">{f1(tb.gesamt)} C</b>
              </div>
            </div>
          ) : (
            <div className="tue-fz" title="Die Vorstands-Freigabe eines fremden Teams siehst du nicht">
              <div className="tue-fz__zeile">
                <span>Transferbudget</span>
                <b className="bc-t nebel">im Nebel</b>
              </div>
            </div>
          )}
          <div className="tue-fz" title="Summe der Jahresgehälter des Kaders gegen das Gehaltsbudget, das der Vorstand freigibt">
            <div className="tue-fz__zeile">
              <span>Derzeitiges Gehalt</span>
              <b className={`bc-t${gehaltUeber ? " minus" : ""}`}>{g.wert != null ? f1(g.wert) : (g.text ?? "—")} C/J.</b>
            </div>
            {g.wert != null && g.budget != null ? (
              <Balken titel="" wert={g.wert} grenze={g.budget} ton={gehaltUeber ? "rot" : "blau"} hover={`${f1(g.wert)} von ${f1(g.budget)} C Gehaltsbudget`} />
            ) : null}
            <div className="tue-fz__fuss">
              <span>Gehaltsbudget</span>
              <b className="bc-t">{g.budget != null ? `${f1(g.budget)} C/J.` : "im Nebel"}</b>
            </div>
          </div>
        </div>
      </BcPanel>
    </div>
  );
}
