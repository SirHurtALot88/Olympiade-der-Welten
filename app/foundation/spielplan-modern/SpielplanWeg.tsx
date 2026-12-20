"use client";

/**
 * DEIN WEG (Mockup 17.12.): alle Spieltage der Saison, einmal. Ersetzt die alte Leiste und die Wegliste der Blick-Tafel und ist zugleich die
 * Navigation: ein Klick waehlt den Spieltag. Gewertete Tage zeigen die geholten Punkte, offene die erwarteten (gestrichelt, Forecast-Regel
 * in `lib/foundation/spielplan-prognose.ts`). Der Fuss nennt den erwarteten Endplatz.
 */
import { Fragment } from "react";

import { erwartungTag, SP_KNAPP } from "@/lib/foundation/spielplan-prognose";

import { DiszMarke, Ico, nurGruppenName, podArt, Wappen, type SpKontext } from "./spielplan-teile";

export type SpPrognoseEnde = { ende: Map<string, number>; platz: Map<string, number> };

export default function SpielplanWeg({ ctx, prognose }: { ctx: SpKontext; prognose: SpPrognoseEnde }) {
  const { modell, blickId } = ctx;
  const blick = modell.teamVon.get(blickId);
  const eigen = blickId === ctx.ownTeamId;
  const wege = modell.wege.get(blickId) ?? [];
  const heimN = wege.filter((w) => w.heim).length;
  const heimRest = wege.filter((w) => w.heim && !modell.tage[w.nr - 1]?.gewertet).length;
  const endPunkte = prognose.ende.get(blickId);
  const endPlatz = prognose.platz.get(blickId);

  return (
    <section className="spl-pan spl-weg" data-testid="spielplan-weg" aria-label="Alle Spieltage der Saison">
      <div className="spl-pk">
        <h2>{eigen ? "Dein Weg" : `Weg von ${blick?.name ?? ""}`}</h2>
        <span className="sp" />
        <span className="gk" data-bc-tip={`Heimspiele bringen Ticket-Einnahmen. ${heimN} von ${modell.anzahlTage} Spieltagen sind Heimspiele, ${heimRest} davon kommen noch.`} tabIndex={0}>
          {heimN} Heim · {wege.length - heimN} Auswärts
        </span>
      </div>
      <div className="spl-wl">
        {wege.map((w) => {
          const tag = modell.tage[w.nr - 1];
          if (!tag) return null;
          const gegner = w.gegnerId ? modell.teamVon.get(w.gegnerId) : undefined;
          const erw = tag.gewertet ? null : erwartungTag(modell, blickId, w.nr);
          const hinspiel = w.istRueckspiel && w.hinspielNr ? wege[w.hinspielNr - 1] : null;
          const klassen = ["spl-wr", tag.gewertet ? "gew" : "", w.nr === ctx.st ? "an" : "", tag.aktuell && !tag.gewertet ? "jetzt" : "", tag.slots.some((s) => podArt(s) === "alle") ? "alle" : tag.slots.some((s) => s.pod) ? "gruppe" : ""].filter(Boolean).join(" ");
          const nameTeile = (gegner?.name ?? nurGruppenName(tag.slots)).split(" ");
          const letztes = nameTeile.pop() ?? "";
          return (
            <Fragment key={w.nr}>
              {modell.pauseNach != null && w.nr === modell.pauseNach + 1 ? (
                <div className="spl-pause" data-bc-tip={`Spielfreier Tag zwischen Spieltag ${modell.pauseNach} und ${w.nr}: alle erholen sich, keine Wertung.`} tabIndex={0}>
                  Pause · Regeneration
                </div>
              ) : null}
              <button type="button" className={klassen} data-testid={`spielplan-tag-${w.nr}`} aria-pressed={w.nr === ctx.st} onClick={() => ctx.setSt(w.nr)}>
                <span className="nr bc-t">{w.nr}</span>
                <span className={`ha ${w.heim ? "h" : "a"}`} data-bc-tip={w.heim ? "Heimspiel" : "Auswärtsspiel"}>
                  {w.heim ? "H" : "A"}
                </span>
                <span className="tp bc-t" data-bc-tip={gegner ? "Tabellenplatz des Gegners heute" : undefined}>
                  {gegner?.tabellenRang != null ? `${gegner.tabellenRang}.` : ""}
                </span>
                {gegner ? <Wappen team={gegner} klasse="s" /> : <span className="spl-wap s" />}
                <span className="nn">
                  {nameTeile.length ? `${nameTeile.join(" ")} ` : ""}
                  <span>
                    {letztes}
                    {hinspiel ? (
                      <span className="rk" data-bc-tip={`Rückspiel. Das Hinspiel war am Spieltag ${w.hinspielNr}${hinspiel.punkte != null ? `: ${hinspiel.punkte} Punkte` : ""}.`}>
                        <Ico name="rueck" />
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className="dd">
                  {tag.slots.map((s) => {
                    const seite = w.seiten[s.slot];
                    return <DiszMarke key={s.slot} kompakt slot={s} erg={tag.gewertet && seite.gewertet ? (seite.punkte ?? 0) : null} zusatz={tag.gewertet ? undefined : s.spieler != null ? String(s.spieler) : undefined} />;
                  })}
                </span>
                <span className="re bc-t">
                  {tag.gewertet ? (
                    <b className={`spl-pkt p${Math.min(w.punkte ?? 0, 4)}`} data-bc-tip="Punkte dieses Spieltags">
                      {w.punkte ?? 0} P
                    </b>
                  ) : erw ? (
                    <span className={`spl-erw p${Math.min(erw.punkte, 4)}`} data-bc-tip={erw.text}>
                      {erw.punkte} P
                    </span>
                  ) : null}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
      <div
        className="spl-wfuss"
        data-bc-tip={`Prognose: In jedem offenen Spiel gewinnt je Disziplin das Team mit dem besseren Kaderstärke-Rang. Liegen die Ränge höchstens ${SP_KNAPP} auseinander, zählt es als Unentschieden. In Vierergruppen entscheidet die Reihenfolge der Ränge. Gestrichelt umrandete Zahlen sind erwartet, nicht gespielt.`}
        tabIndex={0}
      >
        <span className="spl-erw klein">erwartet</span>
        <span className="gk">Saisonende</span>
        <span className="sp" />
        {endPlatz != null && endPunkte != null ? (
          <>
            <b>Platz {endPlatz}</b>
            <strong className="bc-t">{endPunkte} Punkte</strong>
          </>
        ) : (
          <span className="gk">–</span>
        )}
      </div>
    </section>
  );
}
