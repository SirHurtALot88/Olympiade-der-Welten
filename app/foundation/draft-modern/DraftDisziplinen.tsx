/**
 * ALLE 20 DISZIPLINEN BEIM GEWÄHLTEN SPIELER (Chris, 02.01.: „wie im scouting bericht die 20 diszis hin und die auswirkung
 * davon + stammplatzanzahl“, danach: „vergleich mit dem was ICH im kader habe!“). Je Disziplin: sein Wert (Nebel bleibt), dein
 * bisher Bester, sein Platz in deinem Kader mit der Zahl der Startplätze (oder „Lücke“, solange du sie nicht besetzen kannst)
 * Startplätze und Liga-Rang stehen im Hover. Brauchbar ist ein Wert ab derselben Eignung wie in der Draft-Abdeckung.
 */
import { DisziplinRaster } from "@/app/foundation/shared/DisziplinRaster";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { fertigesKaestchen, spalteDisziplin, stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";
import { officialDisciplineWeightLabels, officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import type { DraftKontext, DraftZeile } from "./draft-kontext";
import { platzImKader } from "./DraftSteckbriefSpalte";
import { EIGNUNG_ABDECKUNG } from "./draft-ergebnis";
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
  let offeneLuecken = 0;
  const zeilen = officialDisciplineWeightOrder.map((d) => {
    const w = z.sicht.disziplinen[d];
    const slots = info[d]?.plaetze ?? 0;
    const name = namen[d] ?? d;
    let bester: React.ReactNode = <s />;
    let mitte: React.ReactNode = <b />;
    let titel = name;
    if (w && w.schaetzung != null && w.von != null && w.bis != null && k.vorbereitung) {
      // Steht er schon im Kader, ist „dein Bester“ der Beste der anderen und er zählt sich nicht ein zweites Mal.
      const eigene = [...(k.vorbereitung.werte[d] ?? [])];
      if (imKader) {
        const i = eigene.indexOf(Math.round(w.schaetzung));
        if (i >= 0) eigene.splice(i, 1);
      }
      const top = eigene.length ? Math.round(Math.max(...eigene)) : null;
      if (top == null || w.von > top) besserAlsBester += 1;
      const platz = platzImKader(eigene, w.von, w.bis);
      const platzText = platz.von === platz.bis ? `${platz.von}.` : `${platz.von}.–${platz.bis}.`;
      const luecke = eigene.length < slots;
      titel = `${name}: wäre bei dir Platz ${platzText} von ${slots} Startplätzen, dein Bester ${top == null ? "fehlt noch" : `hat ${top}`}`;
      if (!imKader) {
        const r = wirkungMitKandidat(k.vorbereitung, d, kandidatSpanne(z.sicht, d));
        titel += ` · Liga-Rang ${r.vorher}. → ${r.nachherBest === r.nachherSchlecht ? `${r.nachherBest}.` : `${r.nachherBest}.–${r.nachherSchlecht}.`}`;
      }
      bester = <s title={titel}>{top ?? "–"}</s>;
      if (luecke) {
        // Grün nur, wenn er die Lücke brauchbar füllt: sonst läse sich auch ein schwacher Spieler wie ein Gewinn.
        const brauchbar = w.schaetzung >= EIGNUNG_ABDECKUNG;
        if (brauchbar) {
          luecken += 1;
          stamm += 1;
        } else offeneLuecken += 1;
        mitte = <b className={brauchbar ? "dd-stamm" : undefined} title={`${titel} · du hast erst ${eigene.length} Spieler dafür`}>Lücke</b>;
      } else {
        const istStamm = platz.bis <= slots;
        if (istStamm) stamm += 1;
        else if (platz.von <= slots) vielleicht += 1;
        mitte = <b className={istStamm ? "dd-stamm" : undefined} title={titel}>{platzText.replace(".–", "–")}</b>;
      }
    }
    return {
      id: d,
      name,
      kategorie: info[d]?.kategorie ?? "power",
      inhalt: (
        <>
          <span title={titel} className={fertigesKaestchen(w ? stufenKlasseFuerSichtWert(w, spalteDisziplin(d), k.stufenSchwellen) : "", Boolean(w && w.von !== w.bis))}>{w?.text ?? "?"}</span>
          {bester}
          {mitte}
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
            : offeneLuecken
              ? "Füllt keine Lücke brauchbar"
              : `Stammplatz in ${stamm}${vielleicht ? ` (+${vielleicht} vielleicht)` : ""} von 20`}
        </b>
        <small>{`Besser als dein Bester in ${besserAlsBester}`}</small>
      </header>
      <DisziplinRaster
        className="dd-raster"
        zeilen={zeilen}
        kopf={
          <>
            <span />
            <span />
            <span>Wert</span>
            <span>Bester</span>
            <span>bei dir</span>
          </>
        }
      />
    </section>
  );
}
