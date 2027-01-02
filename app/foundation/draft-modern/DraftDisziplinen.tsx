/**
 * ALLE 20 DISZIPLINEN BEIM GEWÄHLTEN SPIELER (Chris, 02.01.: „wie im scouting bericht die 20 diszis hin und die auswirkung
 * davon + stammplatzanzahl“, danach: „vergleich mit dem was ICH im kader habe!“). Je Disziplin: sein Wert (Nebel bleibt), dein
 * bisher Bester, sein Platz in deinem Kader mit der Zahl der Startplätze (oder „Lücke“, solange du sie nicht besetzen kannst)
 * und der Sprung im Liga-Rang.
 */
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
  // Unter dem Nebel ist der Platz eine Spanne: „sicher“ nur, wenn auch der schlechteste Fall reicht.
  let stamm = 0;
  let vielleicht = 0;
  let luecken = 0;
  let besserAlsBester = 0;
  const zeilen = officialDisciplineWeightOrder.map((d) => {
    const w = z.sicht.disziplinen[d];
    const slots = info[d]?.plaetze ?? 0;
    const name = namen[d] ?? d;
    let bester: React.ReactNode = <s />;
    let mitte: React.ReactNode = <b />;
    let rechts: React.ReactNode = <i />;
    if (w && w.schaetzung != null && w.von != null && w.bis != null && k.vorbereitung) {
      // Steht er schon im Kader, ist „dein Bester“ der Beste der anderen und er zählt sich nicht ein zweites Mal.
      const eigene = [...(k.vorbereitung.werte[d] ?? [])];
      if (imKader) {
        const i = eigene.indexOf(Math.round(w.schaetzung));
        if (i >= 0) eigene.splice(i, 1);
      }
      const top = eigene.length ? Math.round(Math.max(...eigene)) : null;
      if (top == null || w.von > top) besserAlsBester += 1;
      bester = <s title={top == null ? `${name}: noch niemand bei dir` : `${name}: dein Bester hat ${top}`}>{top ?? "–"}</s>;
      const platz = platzImKader(eigene, w.von, w.bis);
      const platzText = platz.von === platz.bis ? `${platz.von}.` : `${platz.von}.–${platz.bis}.`;
      const titel = `${name}: wäre bei dir Platz ${platzText} von ${slots} Startplätzen`;
      if (eigene.length < slots) {
        luecken += 1;
        stamm += 1;
        mitte = <b className="dd-stamm" title={`${titel}; du hast erst ${eigene.length} Spieler dafür`}>Lücke</b>;
      } else {
        const art = platz.bis <= slots ? "dd-stamm" : platz.von <= slots ? "dd-vielleicht" : undefined;
        if (art === "dd-stamm") stamm += 1;
        else if (art) vielleicht += 1;
        mitte = <b className={art} title={titel}>{platz.von === platz.bis ? `${platz.von}.` : `${platz.von}.–${platz.bis}.`}<u>{slots}</u></b>;
      }
      if (!imKader) {
        const r = wirkungMitKandidat(k.vorbereitung, d, kandidatSpanne(z.sicht, d));
        const sprung = r.vorher - r.nachherBest;
        rechts = <i className={sprung > 0 ? "dd-auf" : undefined} title={`Liga-Rang in ${name}: ${r.vorher}. → ${r.nachherBest === r.nachherSchlecht ? `${r.nachherBest}.` : `${r.nachherBest}.–${r.nachherSchlecht}.`}`}>{sprung > 0 ? `▲${sprung}` : ""}</i>;
      }
    }
    return {
      id: d,
      name,
      kategorie: info[d]?.kategorie ?? "power",
      inhalt: (
        <>
          <span className={fertigesKaestchen(w ? stufenKlasseFuerSichtWert(w, spalteDisziplin(d), k.stufenSchwellen) : "", Boolean(w && w.von !== w.bis))}>{w?.text ?? "?"}</span>
          {bester}
          {mitte}
          {rechts}
        </>
      ),
    };
  });
  return (
    <section className="dd" data-testid="draft-disziplinen">
      <header>
        <b>
          {luecken
            ? `Füllt eine Lücke in ${luecken} von 20`
            : `Stammplatz in ${stamm}${vielleicht ? ` (+${vielleicht} vielleicht)` : ""} von 20`}
        </b>
        <small>{`Besser als dein Bester in ${besserAlsBester}`}</small>
        <small className="dd-spalten">Wert · dein Bester · Platz bei dir | Startplätze · Liga-Ränge</small>
      </header>
      <DisziplinRaster className="dd-raster" zeilen={zeilen} />
    </section>
  );
}
