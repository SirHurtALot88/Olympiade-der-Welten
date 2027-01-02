/**
 * ALLE 20 DISZIPLINEN BEIM GEWÄHLTEN SPIELER (Chris, 02.01.: „wie im scouting bericht die 20 diszis hin und die auswirkung
 * davon + stammplatzanzahl“). Wert wie in der Liste (Nebel bleibt), Platz im eigenen Kader wie im Scout-Bericht, daneben die
 * Startplätze der Disziplin und der Sprung im Liga-Rang. Solange der eigene Kader die Startplätze nicht füllt, wäre jeder
 * Stammspieler: dann steht dort, wie weit vorn er unter allen noch freien Spielern liegt.
 */
import { useMemo } from "react";
import { DisziplinRaster } from "@/app/foundation/shared/DisziplinRaster";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { fertigesKaestchen, spalteDisziplin, stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";
import { officialDisciplineWeightLabels, officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import type { DraftKontext, DraftZeile } from "./draft-kontext";
import { platzImKader } from "./DraftSteckbriefSpalte";
import "./draft-disziplinen.css";

export function DraftDisziplinen({ k, z }: { k: DraftKontext; z: DraftZeile }) {
  const namen = officialDisciplineWeightLabels as Record<string, string>;
  const imKader = k.meinKader.some((s) => s.playerId === z.item.playerId);
  const info = k.disziplinInfo ?? {};
  // Erst wenn der Kader jede Disziplin besetzen kann, sagt „Platz bei dir“ etwas über Stammplätze.
  const vergleichbar = k.vorbereitung != null && k.meinKader.length >= Math.max(1, ...Object.values(info).map((x) => x.plaetze));
  const feld = useMemo(() => {
    const jeDisziplin: Record<string, number[]> = {};
    for (const zeile of k.zeilen) for (const [d, w] of Object.entries(zeile.sicht.disziplinen)) if (w.schaetzung != null) (jeDisziplin[d] ??= []).push(w.schaetzung);
    return jeDisziplin;
  }, [k.zeilen]);
  // Unter dem Nebel ist der Platz eine Spanne: „sicher“ nur, wenn auch der schlechteste Fall reicht.
  let stamm = 0;
  let vielleicht = 0;
  const zeilen = officialDisciplineWeightOrder.map((d) => {
    const w = z.sicht.disziplinen[d];
    const slots = info[d]?.plaetze ?? 0;
    const name = namen[d] ?? d;
    let mitte: React.ReactNode = <b />;
    let rechts: React.ReactNode = <i />;
    if (w && w.schaetzung != null && w.von != null && w.bis != null) {
      if (vergleichbar) {
        // Steht er schon im Kader, zählt er sich nicht ein zweites Mal.
        const eigene = k.vorbereitung!.werte[d] ?? [];
        const von = 1 + eigene.filter((v) => v > Math.round(w.bis as number)).length;
        const bis = imKader ? von : platzImKader(eigene, w.von, w.bis).bis;
        const platzText = von === bis ? `${von}.` : `${von}.–${bis}.`;
        const art = bis <= slots ? "dd-stamm" : von <= slots ? "dd-vielleicht" : undefined;
        if (art === "dd-stamm") stamm += 1;
        else if (art) vielleicht += 1;
        mitte = <b className={art} title={`${name}: Platz ${platzText} in deinem Kader, ${slots} Stammplätze`}>{platzText}</b>;
        if (!imKader) {
          const r = wirkungMitKandidat(k.vorbereitung!, d, kandidatSpanne(z.sicht, d));
          const sprung = r.vorher - r.nachherBest;
          rechts = <i className={sprung > 0 ? "dd-auf" : undefined} title={`Liga-Rang in ${name}: ${r.vorher}. → ${r.nachherBest === r.nachherSchlecht ? `${r.nachherBest}.` : `${r.nachherBest}.–${r.nachherSchlecht}.`}`}>{sprung > 0 ? `▲${sprung}` : ""}</i>;
        }
      } else {
        const alle = feld[d] ?? [];
        const besser = alle.filter((v) => v > (w.schaetzung as number)).length;
        const schlechter = alle.filter((v) => v < (w.schaetzung as number)).length;
        const anteil = alle.length ? Math.floor((schlechter / alle.length) * 100) : null;
        mitte = <b className={anteil != null && anteil >= 90 ? "dd-stamm" : undefined} title={`${name}: Platz ${besser + 1} von ${alle.length} freien Spielern`}>{anteil != null ? `${anteil} %` : ""}</b>;
      }
    }
    return {
      id: d,
      name,
      kategorie: info[d]?.kategorie ?? "power",
      inhalt: (
        <>
          <span className={fertigesKaestchen(w ? stufenKlasseFuerSichtWert(w, spalteDisziplin(d), k.stufenSchwellen) : "", Boolean(w && w.von !== w.bis))}>{w?.text ?? "?"}</span>
          {mitte}
          <em title={`${name}: ${slots} Stammplätze`}>{slots || ""}</em>
          {rechts}
        </>
      ),
    };
  });
  return (
    <section className="dd" data-testid="draft-disziplinen">
      <header>
        <b>
          {vergleichbar
            ? `Stammplatz in ${stamm}${vielleicht ? ` (+${vielleicht} vielleicht)` : ""} von 20`
            : "So stark unter den freien Spielern"}
        </b>
        <small>{vergleichbar ? `Wert · Platz bei dir · Stammplätze${imKader ? "" : " · Liga-Ränge"}` : "Wert · besser als … % · Stammplätze"}</small>
      </header>
      <DisziplinRaster className="dd-raster" zeilen={zeilen} />
    </section>
  );
}
