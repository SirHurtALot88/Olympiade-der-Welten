/**
 * WAS EIN WESENSZUG IM SPIEL BEWIRKT (Reiter „Charakter“, 23.12.). Reine Anzeige: jede Zeile wird aus DERSELBEN Tabelle bzw. Funktion gelesen, die das
 * Spiel beim Rechnen benutzt (Training, Verhandlung, Fans, Mutator, Praegung des Charakters, Moral) - gezeigt = gebucht, nichts ist hier neu erfunden.
 * Was nur ueber eine nicht exportierte Zahl im Moraldienst liefe (Teamgefuege bei Selbstlosen u. a.), steht bewusst nicht hier.
 */
import { geduldStartFuer, hatEgoAnspruch, nimmtTieferRolleGelassen, GEDULD_SPIELER, ROLLEN_PREIS } from "@/lib/market/kaderrolle";
import { mutatorTraitLage } from "@/lib/lineups/legacy-lineup-modifiers";
import { TRAIT_TABELLE } from "@/lib/marketing/marketing-daten";
import { getContractIntent } from "@/lib/morale/player-morale-service";
import { PERSOENLICHKEITS_WERT_NAME, traitPraegung } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { buildTrainingTraitSignal } from "@/lib/training/trait-training-signal";
import { entwicklungsGewichte, type EntwicklungsParameter } from "@/lib/training/entwicklung-neu";
import type { AdminBalancingConfigInput, Player } from "@/lib/data/olyDataTypes";

export type WirkungTon = "gut" | "schlecht" | "neutral";

export type WesenszugWirkung = {
  id: "training" | "verhandlung" | "geduld" | "fans-reichweite" | "fans-ton" | "moral" | "mutator" | "praegung";
  name: string;
  wert: string;
  ton: WirkungTon;
  /** Erklaerung im Hover (Zeilen „links: rechts“). */
  hover: Array<[string, string]>;
  hinweis?: string;
  /** Wie stark die Zeile den Zug praegt (1 = so stark wie das Staerkste dieser Art); nur fuer die Auswahl der zwei Zeilen in der Kurzliste. */
  gewicht: number;
};

export type WirkungsUmgebung = {
  adminConfig?: AdminBalancingConfigInput | null;
  /** Gewichte Training/Leistung, wenn die neue Entwicklung gilt (Fleissige trainieren staerker); sonst `null`. */
  entwicklung?: EntwicklungsParameter | null;
  /** Gilt Marketing in diesem Spiel (dann zaehlen Reichweite und Ton)? */
  fans: boolean;
};

const vz = (n: number, stellen = 0) => {
  const t = Math.abs(n).toLocaleString("de-DE", { maximumFractionDigits: stellen });
  return n > 0 ? `+${t}` : n < 0 ? `−${t}` : "±0";
};
const tonVon = (n: number): WirkungTon => (n > 0 ? "gut" : n < 0 ? "schlecht" : "neutral");
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Die zwei Zeilen, die den Zug am staerksten praegen (alle stehen im Hover); bei Gleichstand bleibt die Reihenfolge der Liste. */
export function praegendeZwei(wirkungen: readonly WesenszugWirkung[]): WesenszugWirkung[] {
  return [...wirkungen].sort((a, b) => b.gewicht - a.gewicht).slice(0, 2);
}

/** Alle Wirkungen eines Wesenszugs, in fester Reihenfolge. */
export function wesenszugWirkungen(trait: string, umgebung: WirkungsUmgebung): WesenszugWirkung[] {
  const zeilen: WesenszugWirkung[] = [];
  const einzeln = { traitsPositive: [trait], traitsNegative: [] as string[] };

  const signal = buildTrainingTraitSignal({ traitsPositive: [trait], traitsNegative: [], adminConfig: umgebung.adminConfig ?? null });
  const prozent = signal.compressedTraitTrainingPct;
  if (prozent !== 0) {
    zeilen.push({
      id: "training",
      name: "Training: Lerntempo",
      wert: `${vz(prozent, 1)} %`,
      ton: tonVon(prozent),
      hover: [["Lerntempo", `${vz(prozent, 1)} %`]],
      hinweis: "Alle Wesenszüge werden zusammengezählt, zusammen mindestens −20 % und höchstens +25 %.",
      gewicht: Math.abs(prozent) / 8,
    });
  }
  if (umgebung.entwicklung && norm(trait) === "diligent") {
    const fleissig = entwicklungsGewichte(true, umgebung.entwicklung).training;
    const normal = entwicklungsGewichte(false, umgebung.entwicklung).training;
    zeilen.push({
      id: "training",
      name: "Training zählt mehr",
      gewicht: 1,
      wert: `${Math.round(fleissig * 100)} statt ${Math.round(normal * 100)} %`,
      ton: "gut",
      hover: [["Anteil Training an der Entwicklung", `${Math.round(fleissig * 100)} %`], ["Sonst", `${Math.round(normal * 100)} %`]],
    });
  }

  if (nimmtTieferRolleGelassen(einzeln)) {
    zeilen.push({
      id: "verhandlung",
      name: "Kleinere Rolle",
      gewicht: 1,
      wert: "halber Aufschlag",
      ton: "gut",
      hover: [
        ["Üblicher Aufschlag je Rollenstufe", `${Math.round(ROLLEN_PREIS.aufschlagJeStufe * 100)} %`],
        ["Mit diesem Wesenszug", `${Math.round(ROLLEN_PREIS.aufschlagJeStufe * 50)} %`],
      ],
      hinweis: "Bietest du eine kleinere Rolle an, als die Stärke hergibt, kostet das beim Gehalt weniger Zuschlag.",
    });
  }
  if (hatEgoAnspruch(einzeln)) {
    zeilen.push({
      id: "verhandlung",
      name: "Fordert eine Rolle höher",
      gewicht: 1.2,
      wert: "+1 Stufe",
      ton: "schlecht",
      hover: [["Erwartete Rolle", "eine Stufe über der Stärke"]],
      hinweis: "Gilt in der Vertragsverhandlung; nie höher als Star.",
    });
  }
  const geduld = geduldStartFuer(einzeln, null) - GEDULD_SPIELER.basis;
  if (geduld !== 0) {
    zeilen.push({
      id: "geduld",
      name: "Geduld im Gespräch",
      gewicht: Math.abs(geduld) / 20,
      wert: vz(geduld),
      ton: tonVon(geduld),
      hover: [["Üblich", String(GEDULD_SPIELER.basis)], ["Mit diesem Wesenszug", String(GEDULD_SPIELER.basis + geduld)]],
      hinweis: "Wie lange eine Verhandlung durchgehalten wird.",
    });
  }

  const fan = umgebung.fans ? TRAIT_TABELLE[norm(trait)] : undefined;
  if (fan && fan.reichweite !== 0) {
    zeilen.push({ id: "fans-reichweite", name: "Fans: Reichweite", gewicht: Math.abs(fan.reichweite) / 10, wert: vz(fan.reichweite), ton: tonVon(fan.reichweite), hover: [["Reichweite", vz(fan.reichweite)], ["Ton", vz(fan.ton, 1)]], hinweis: "Zum Vergleich: Fanliebling +12, Ton +1." });
  }
  if (fan && fan.ton !== 0) {
    zeilen.push({ id: "fans-ton", name: "Fans: Ton", gewicht: Math.abs(fan.ton), wert: vz(fan.ton, 1), ton: tonVon(fan.ton), hover: [["Ton", vz(fan.ton, 1)]], hinweis: "+1 heißt Liebling, −1 heißt Bösewicht." });
  }

  const ohne = { traitsPositive: [], traitsNegative: [] } as unknown as Player;
  const mit = { traitsPositive: [trait], traitsNegative: [] } as unknown as Player;
  // Moral ueber denselben Weg wie das Spiel: eine Stufe der Vertragsbereitschaft bei schlechter Laune.
  for (const moral of [15, 55]) {
    if (getContractIntent(moral, mit) !== getContractIntent(moral, ohne)) {
      zeilen.push(
        moral === 15
          ? { id: "moral", gewicht: 1, name: "Bei schlechter Laune", wert: "verlängert noch", ton: "gut", hover: [["Moral unter 22", "lehnt nicht ab"], ["Ohne den Wesenszug", "lehnt ab"]], hinweis: "Stimmung zum Vertrag im Reiter Vertrag." }
          : { id: "moral", gewicht: 1, name: "Unter Moral 60", wert: "will mehr Gehalt", ton: "schlecht", hover: [["Moral unter 60", "fordert Aufwertung"], ["Ohne den Wesenszug", "verlängert"]], hinweis: "Stimmung zum Vertrag im Reiter Vertrag." },
      );
      break;
    }
  }

  if (mutatorTraitLage(trait)) {
    zeilen.push({ id: "mutator", name: "Mutator des Spieltags", gewicht: 0, wert: "kann treffen", ton: "neutral", hover: [["Wird der Wesenszug gezogen", "wirkt auf die Form"]], hinweis: "Der Mutator ändert nur die Form, nie die Punkte." });
  }

  const praegung = traitPraegung(trait);
  if (praegung.length > 0) {
    const erste = praegung[0]!;
    zeilen.push({
      id: "praegung",
      name: "Prägt den Charakter",
      gewicht: Math.abs(erste.delta) / 20,
      wert: `${PERSOENLICHKEITS_WERT_NAME[erste.wert]} ${vz(erste.delta)}`,
      ton: "neutral",
      hover: praegung.map((p) => [PERSOENLICHKEITS_WERT_NAME[p.wert], vz(p.delta)] as [string, string]),
    });
  }
  return zeilen;
}
