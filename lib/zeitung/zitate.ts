/**
 * Z28 Zitat der Woche und Z55 Aus den Kabinen: kurze Saetze je Wesenszug. Es zaehlen NUR die Wesenszuege, die auch ein fremder
 * Manager ohne Scouting sieht (`getScoutedTraitView` Stufe 0): die Zeitung liest jeder, sie verraet nichts Verdecktes.
 */
import { getScoutedTraitView } from "@/lib/market/transfermarkt-scouting";
import type { Spieler } from "@/lib/zeitung/lage";

export function oeffentlicheWesenszuege(spieler: Spieler): string[] {
  const sicht = getScoutedTraitView({ traitsPositive: spieler.roh.traitsPositive, traitsNegative: spieler.roh.traitsNegative, scoutingLevel: 0 });
  return [...(sicht.visiblePositiveTraits ?? []), ...(sicht.visibleNegativeTraits ?? [])];
}

export const SIEGER_ZITAT: Record<string, string> = {
  Mercenary: "Schöner Abend. Wann kommt die Prämie?",
  Loyal: "Das war für die Leute auf der Tribüne.",
  Ambitious: "Das war erst der Anfang.",
  Eloquent: "Ich könnte viel dazu sagen, und ich werde es auch tun.",
  Cool: "Nervös war ich nicht. Wozu auch?",
  ColdBlooded: "Ich habe getan, was nötig war. Mehr nicht.",
  Egomaniac: "Ehrlich gesagt habe ich das fast allein erledigt.",
  Diva: "Für so eine Leistung hätte ich mehr Licht erwartet.",
  FiredUp: "Noch eine Runde, und zwar sofort!",
  Timid: "Ich wollte eigentlich nur nicht im Weg stehen.",
  Diligent: "Morgen wird wieder trainiert.",
  Lazy: "Schön, dass es schon vorbei ist.",
  Relaxed: "Lief doch. Ich weiß gar nicht, was alle haben.",
  FanFavorite: "Ohne die Kurve wäre das nichts geworden.",
  Gambler: "Ich hatte auf uns gesetzt. Rein theoretisch.",
  Fearless: "Sollen die Nächsten ruhig kommen.",
  Caring: "Hauptsache, alle sind heil geblieben.",
  Disciplined: "Wir haben uns an den Plan gehalten. So einfach ist das.",
};

export const SIEGER_ZITAT_OHNE: readonly string[] = [
  "Ich nehme die Punkte, die Komplimente auch.",
  "Wir hatten einen Plan, und diesmal hat ihn jeder gelesen.",
  "Gut war es. Besser geht immer.",
  "Fragt mich morgen noch einmal, heute wird gefeiert.",
  "Ich habe nur gemacht, was man mir gesagt hat. Ausnahmsweise.",
  "Das nächste Mal bitte schwerer.",
  "Ich rede lieber auf dem Platz. Heute hat er zugehört.",
  "Die Beine sind schwer, der Rest ist leicht.",
  "Dafür stehe ich morgen gern früh auf. Na gut, halbwegs früh.",
  "Wer mich sucht, ich bin beim Essen.",
  "Das war Handwerk. Schönes Handwerk.",
  "Ich nehme an, dass wir das jetzt jede Woche machen.",
  "Die anderen waren gut. Wir waren nur etwas besser.",
  "Erst duschen, dann reden.",
  "Mein Rezept bleibt geheim, ich kenne es selbst nicht.",
  "So kann man arbeiten.",
];

/** `%` = Name des Spielers. Ohne Fürwörter, damit das Geschlecht keine Rolle spielt. */
export const KABINE: Record<string, string> = {
  Diligent: "% war schon wieder vor dem Zeugwart in der Halle. Der Zeugwart nimmt das persönlich.",
  Lazy: "% hat das Auslaufen erfunden, bei dem man sitzt.",
  Diva: "% hat eine eigene Kabine beantragt. Der Antrag liegt beim Vorstand, ganz unten.",
  Egomaniac: "% hat der Kabine ein Poster geschenkt. Es zeigt %.",
  Eloquent: "% hielt nach dem Training eine Rede. Sie dauerte länger als das Training.",
  Caring: "% bringt seit Neuestem Suppe mit. Niemand hat danach gefragt, alle nehmen welche.",
  Disciplined: "% führt Buch über Schlafenszeiten. Leider auch über die der anderen.",
  Gambler: "% wettet inzwischen darauf, wer als Erstes duscht.",
  Mercenary: "% hat gefragt, ob das Aufwärmen gesondert bezahlt wird.",
  FanFavorite: "% brauchte nach dem Spiel länger für die Autogramme als für das Spiel.",
  Relaxed: "% wurde vor dem Anpfiff schlafend auf der Massagebank gefunden.",
  FiredUp: "% hat beim Aufwärmen eine Bank zerlegt. Die Bank hatte nichts getan.",
  Timid: "% hat sich beim Gegner entschuldigt, vorsorglich und schon vor dem Spiel.",
};

export const KABINE_OHNE: readonly string[] = [
  "% soll nach dem Spiel als Erstes nach dem Essen gefragt haben.",
  "% verlässt die Kabine immer als Letztes. Warum, weiß niemand.",
  "% hat beim Zeugwart ein Paar Schuhe reklamiert. Es waren die eigenen.",
  "% erklärt dem Nachwuchs neuerdings die Taktik. Der Nachwuchs hört höflich zu.",
];
