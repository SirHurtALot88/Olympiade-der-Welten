/**
 * Text der Bauchbinde „Kapitäns-Moment“ (07.12.), geschlechtsrichtig. Eigene kleine Datei, damit die Arena-Vorstellung nur sie laedt.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import type { KapitaensMoment } from "@/lib/morale/kapitaens-form";
import { aufDemPlatzSatz, kapitaensTitel } from "@/lib/morale/kapitaens-sprache";

/** Vorzeichen-Zahl wie im Mockup: +1,4 / −0,4 / ±0,0. */
export function vz(x: number, n = 1): string {
  const r = Number(x.toFixed(n));
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r).toFixed(n).replace(".", ",");
}

export type KapitaensMomentText = { kopf: string; titel: string; satz: string; chips: string[] };

export function kapitaensMomentText(moment: KapitaensMoment, traeger: Pick<Player, "name" | "gender">, gegnerName: string | null, anderswo?: string | null): KapitaensMomentText {
  const name = traeger.name;
  const platz = moment.kapitaenAufgestellt ? `${kapitaensTitel(traeger)} auf dem Platz: voll` : `${kapitaensTitel(traeger)} ${anderswo ? "in anderer Disziplin" : "auf der Bank"}: halb`;
  if (moment.art === "nerven") {
    return {
      kopf: `Kapitäns-Moment · Nervenstärke ${vz(moment.stufe)}`,
      titel: moment.ton === "plus" ? `${name} hält die Kabine ruhig` : `${name} wird selbst nervös`,
      satz: `Rivalen-Duell${gegnerName ? ` gegen ${gegnerName}` : ""}. ${aufDemPlatzSatz(traeger, moment.kapitaenAufgestellt, anderswo)} ${vz(moment.form)} Form für alle Aufgestellten.`,
      chips: [`Nervenstärke ${vz(moment.form)} Form`, platz],
    };
  }
  return {
    kopf: `Kapitäns-Moment · Spielplan ${vz(moment.stufe)}`,
    titel: moment.ton === "plus" ? `${name} legt die Kapitäns-Karte` : `${name} verplant die Kapitäns-Karte`,
    satz: `Die erste Pluskarte des Spieltags ist die Kapitäns-Karte. ${aufDemPlatzSatz(traeger, moment.kapitaenAufgestellt, anderswo)} ${vz(moment.form)} Form für ihre Farbträger.`,
    chips: [`Spielplan ${vz(moment.form)} Form`, platz],
  };
}
