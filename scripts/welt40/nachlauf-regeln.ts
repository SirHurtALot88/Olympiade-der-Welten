/** Die Regeln des Nachlaufs vom 22.12.: erster Lauf (REGELN_NEU) plus Chris' Entscheidungen. Höhe der Auslandsgebote ist eine Annahme; `trainingsMenge` ist am Modell von #2950 (75f42cc9) geeicht. */
import { REGELN_NEU, type Regeln } from "@/scripts/welt40/modell";

export const NEU_2: Regeln = { ...REGELN_NEU, name: "N", reineAttribute: true, wiedergeburtStart: [0.62, 0.68], auslandBieten: { bis: 0.6, anteilUns: 0.5 }, mwRelativ: true, trainingsMenge: 1.25 };
