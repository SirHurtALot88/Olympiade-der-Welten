/**
 * DER ARENABOTE KENNT DAS WARUM (28.12., Konzept „Lebendige Welt“, Abschnitt „Geschichten mit ehrlichem Warum“).
 *
 * Rein: aus den gebuchten Anteilen beider Seiten (`disciplineResults[].teile`) und den Einsätzen die EINE Ursache eines
 * Duells bestimmen. Gründe werden nie erfunden: was nicht in den Anteilen steht, sagt die Zeitung nicht. Moral, genaue Stärke
 * und Vieraugengespräche sind privat: Moral steckt mit Rolle und Rest in „Kleinigkeiten“, Stärken erscheinen nie als Zahl.
 */
import type { ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";

export type Posten = "besetzung" | "vorbereitung" | "form" | "kapitaen" | "verletzung" | "frische" | "kleinigkeiten";

export type Ursache =
  | "vorbereitungPlus"
  | "vorbereitungMinus"
  | "vorbereitungBeide"
  | "form"
  | "formSchwach"
  | "besetzung"
  | "star"
  | "gedreht"
  | "augenhoehe"
  | "kapitaen"
  | "verletzung"
  | "frische"
  | "kleinigkeiten";

export type Anteil = { posten: Posten; diff: number };

export type Befund = {
  ursache: Ursache;
  /** Sieger minus Verlierer, je Posten, größter Betrag zuerst. */
  anteile: Anteil[];
  /** Wie klar die schwächere bzw. stärkere Seite war: Unterschied des Team-Werts, relativ. */
  vorsprung: number;
};

/** Ab diesem relativen Unterschied gilt eine Seite als stärker (darunter: Augenhöhe). */
export const AUGENHOEHE = 0.03;
/** Unter diesem Anteil an allen Vorteilen trägt kein Posten allein: „mehrere kleine Vorteile“. */
const ALLEIN_AB = 0.35;

type Werte = Record<Posten, number>;

const werte = (t: ErgebnisTeile): Werte => ({
  besetzung: t.staerke,
  vorbereitung: t.karte,
  form: t.form,
  kapitaen: t.kapitaen,
  verletzung: t.verletzung,
  frische: t.ermuedung,
  kleinigkeiten: t.rolle + t.moral + t.uebrige,
});

/** `star`: Der beste Spieler des Siegers lag weiter über seinen Mitspielern als der Sieger über dem Verlierer. */
export function bestimmeUrsache(sieger: ErgebnisTeile, verlierer: ErgebnisTeile, star = false): Befund {
  const w = werte(sieger);
  const l = werte(verlierer);
  const anteile: Anteil[] = (Object.keys(w) as Posten[])
    .map((posten) => ({ posten, diff: Math.round((w[posten] - l[posten]) * 10) / 10 }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  const mittel = (Math.abs(sieger.gesamt) + Math.abs(verlierer.gesamt)) / 2 || 1;
  const vorsprung = (sieger.gesamt - verlierer.gesamt) / mittel;
  const befund = (ursache: Ursache): Befund => ({ ursache, anteile, vorsprung });
  if (vorsprung < -AUGENHOEHE) return befund("gedreht");
  if (vorsprung <= AUGENHOEHE) return befund("augenhoehe");

  const vorteile = anteile.filter((a) => a.diff > 0).sort((a, b) => b.diff - a.diff);
  const summe = vorteile.reduce((s, a) => s + a.diff, 0);
  const haupt = vorteile[0];
  if (!haupt || haupt.diff < summe * ALLEIN_AB) return befund("kleinigkeiten");
  if (haupt.posten === "besetzung") return befund(star ? "star" : "besetzung");
  if (haupt.posten === "vorbereitung") {
    const gut = w.vorbereitung > 0;
    const schlecht = l.vorbereitung < 0;
    return befund(gut && schlecht ? "vorbereitungBeide" : schlecht ? "vorbereitungMinus" : "vorbereitungPlus");
  }
  if (haupt.posten === "form") return befund(w.form <= 0 || (l.form < 0 && -l.form > w.form) ? "formSchwach" : "form");
  return befund(haupt.posten);
}

export type KastenZeile = { posten: Posten; diff: number; anteil: number; seite: "sieger" | "verlierer" | "gleich" };

/** Die Zeilen des Kastens: die gewichtigsten Posten (höchstens `max`), dazu immer Besetzung und Vorbereitung. */
export function kastenZeilen(befund: Befund, max = 4): KastenZeile[] {
  const groesster = Math.max(...befund.anteile.map((a) => Math.abs(a.diff)), 0.1);
  const wichtig = befund.anteile.filter((a) => Math.abs(a.diff) >= groesster * 0.06);
  const pflicht = befund.anteile.filter((a) => a.posten === "besetzung" || a.posten === "vorbereitung");
  const gewaehlt = [...wichtig.slice(0, max)];
  for (const p of pflicht) {
    if (gewaehlt.includes(p)) continue;
    if (gewaehlt.length >= max) {
      const weg = [...gewaehlt].reverse().find((a) => !pflicht.includes(a));
      if (weg) gewaehlt.splice(gewaehlt.indexOf(weg), 1);
    }
    gewaehlt.push(p);
  }
  return gewaehlt
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .map((a) => {
      const gleich = Math.abs(a.diff) < groesster * 0.06;
      return {
        posten: a.posten,
        diff: a.diff,
        anteil: gleich ? 0.02 : Math.max(0.05, Math.round((Math.abs(a.diff) / groesster) * 20) / 20),
        seite: gleich ? "gleich" : a.diff > 0 ? "sieger" : "verlierer",
      };
    });
}
