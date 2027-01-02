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
  const ergebnis = officialDisciplineWeightOrder.map((d) => {
    const w = z.sicht.disziplinen[d];
    const slots = info[d]?.plaetze ?? 0;
    const name = namen[d] ?? d;
    let bester: React.ReactNode = <s />;
    let mitte: React.ReactNode = <b />;
    let titel = name;
    // Unter dem Nebel ist der Platz eine Spanne: „sicher“ nur, wenn auch der schlechteste Fall reicht.
    let art: "stamm" | "vielleicht" | "luecke" | "schwacheLuecke" | null = null;
    let besser = false;
    if (w && w.schaetzung != null && w.von != null && w.bis != null && k.vorbereitung) {
      // Steht er schon im Kader, ist „dein Bester“ der Beste der anderen und er zählt sich nicht ein zweites Mal.
      const eigene = [...(k.vorbereitung.werte[d] ?? [])];
      if (imKader) {
        const i = eigene.indexOf(Math.round(w.schaetzung));
        if (i >= 0) eigene.splice(i, 1);
      }
      const top = eigene.length ? Math.round(Math.max(...eigene)) : null;
      besser = top == null || w.von > top;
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
        art = brauchbar ? "luecke" : "schwacheLuecke";
        mitte = <b className={brauchbar ? "dd-stamm" : undefined} title={`${titel} · du hast erst ${eigene.length} Spieler dafür`}>Lücke</b>;
      } else {
        const istStamm = platz.bis <= slots;
        art = istStamm ? "stamm" : platz.von <= slots ? "vielleicht" : null;
        mitte = <b className={istStamm ? "dd-stamm" : undefined} title={titel}>{platzText.replace(".–", "–")}</b>;
      }
    }
    const zeile = {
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
    return { zeile, art, besser };
  });
  const zeilen = ergebnis.map((x) => x.zeile);
  const anzahl = (art: string) => ergebnis.filter((x) => x.art === art).length;
  const luecken = anzahl("luecke");
  const offeneLuecken = anzahl("schwacheLuecke");
  // Eine brauchbar gefüllte Lücke ist auch ein Stammplatz.
  const stamm = anzahl("stamm") + luecken;
  const vielleicht = anzahl("vielleicht");
  const besserAlsBester = ergebnis.filter((x) => x.besser).length;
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
