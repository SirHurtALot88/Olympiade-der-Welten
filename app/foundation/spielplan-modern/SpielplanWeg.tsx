"use client";

/**
 * DEIN WEG (Mockup 17.12.): alle Spieltage der Saison, einmal. Ersetzt die alte Leiste und die Wegliste der Blick-Tafel und ist zugleich die
 * Navigation: ein Klick waehlt den Spieltag. Gewertete Tage zeigen die geholten Punkte, offene die erwarteten (gestrichelt, Forecast-Regel
 * in `lib/foundation/spielplan-prognose.ts`). Der Fuss nennt den erwarteten Endplatz.
 */
import { Fragment } from "react";

import { wuenscheErwarteteTabelle } from "@/lib/foundation/saisonstand-wunsch";
import { erwartungTag } from "@/lib/foundation/spielplan-prognose";

import { formatPunkte } from "@/lib/standings/punkte-format";

import { DiszMarke, Ico, nurGruppenName, PodZeichen, podArt, tippZeilen, Wappen, type SpKontext } from "./spielplan-teile";
import { TeamLink } from "@/components/foundation/broadcast";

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
        <span className="gk" data-bc-tip={`Heimspiele: ${heimN} von ${modell.anzahlTage}\nnoch offen: ${heimRest}\nbringen Ticket-Einnahmen`} tabIndex={0}>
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
                <div className="spl-pause" data-bc-tip={`Spielfrei (Spieltag ${modell.pauseNach} bis ${w.nr})\nalle erholen sich\nkeine Wertung`} tabIndex={0}>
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
                {gegner ? (
                  <TeamLink id={gegner.teamId} als="span" className="spl-bildlink">
                    <Wappen team={gegner} klasse="s" />
                  </TeamLink>
                ) : (
                  <span className="spl-wap s gruppe" data-bc-tip="Gruppenspieltag: kein einzelner Gegner">
                    <PodZeichen art={tag.slots.some((s) => podArt(s) === "alle") ? "alle" : "vier"} />
                  </span>
                )}
                <span className="nn">
                  {nameTeile.length ? (
                    <TeamLink id={gegner?.teamId} als="span">
                      {`${nameTeile.join(" ")} `}
                    </TeamLink>
                  ) : null}
                  <span>
                    <TeamLink id={gegner?.teamId} als="span">
                      {letztes}
                    </TeamLink>
                    {hinspiel ? (
                      <span className="rk" data-bc-tip={`Rückspiel\nHinspiel: Spieltag ${w.hinspielNr}${hinspiel.punkte != null ? `\n${formatPunkte(hinspiel.punkte)} Punkte` : ""}`}>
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
                    <b className={`spl-pkt p${Math.min(Math.floor(w.punkte ?? 0), 4)}`} data-bc-tip="Punkte dieses Spieltags">
                      {formatPunkte(w.punkte ?? 0)} P
                    </b>
                  ) : erw ? (
                    <span className={`spl-erw p${Math.min(Math.floor(erw.punkte), 4)}`} data-bc-tip={tippZeilen(erw.text)}>
                      {formatPunkte(erw.punkte)} P
                    </span>
                  ) : null}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
      <button
        type="button"
        className="spl-wfuss"
        data-testid="spielplan-weg-fuss"
        data-bc-tip={"Zur erwarteten Abschlusstabelle\nPrognose:\nSiegchance aus dem Rang-Abstand\ndazu die bisherige Ausbeute\ngestrichelt = erwartet"}
        onClick={() => {
          wuenscheErwarteteTabelle(ctx.liga);
          ctx.onNavigate?.("seasonV2");
        }}
      >
        <span className="spl-erw klein">erwartet</span>
        <span className="gk">Saisonende</span>
        <span className="sp" />
        {endPlatz != null && endPunkte != null ? (
          <>
            <b>Platz {endPlatz}</b>
            <strong className="bc-t">{formatPunkte(endPunkte)} Punkte</strong>
          </>
        ) : (
          <span className="gk">–</span>
        )}
        <span className="mehr">Tabelle ›</span>
      </button>
    </section>
  );
}
