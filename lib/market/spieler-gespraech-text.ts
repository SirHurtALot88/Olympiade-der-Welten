/**
 * Saetze des Spielers im Spielergespraech (S5, Stempel `verhandlungSpieler`): frech, ruppig, nie beleidigend gegen Menschen. Eine Quelle fuer den Kasten im Profil und die Tests.
 * Zahlen kommen vom Aufrufer (`formatiere`), nichts wird hier gerundet oder gerechnet.
 */
import type { ContractShape, KaderRolle, SpielerGespraechRecord } from "@/lib/data/olyDataTypes";
import { CONTRACT_SHAPE_LABELS } from "@/lib/foundation/contract-shape-label";
import { rollenInfo, rollenNameFuer } from "@/lib/market/kaderrolle";

const jahre = (n: number) => `${n} ${n === 1 ? "Jahr" : "Jahre"}`;

export const NEIN_TEXT: Record<NonNullable<SpielerGespraechRecord["neinGrund"]>, string> = {
  wille: "Ich will nicht zu diesem Team. Daran ändert auch kein Gehalt etwas.",
  geld: "Mit Geld ist hier nichts mehr zu machen. Das Gespräch ist beendet.",
  rueckzieher: "Erst ein Vorschlag, dann ein schlechteres Angebot? Das war's.",
  geduld: "Mir reicht's. Ich habe lange genug verhandelt.",
};

/** Der Satz zur letzten Antwort des Spielers (leer vor dem ersten Gebot). */
export function spielerSpruch(
  antwort: SpielerGespraechRecord["antwort"] | null,
  gegen: SpielerGespraechRecord["gegen"] | null,
  rolle: KaderRolle | null,
  neinGrund: SpielerGespraechRecord["neinGrund"] | null,
  formatiereGehalt: (gehalt: number) => string,
  /** Geschlecht des Spielers (m/f/n): die Rolle steht in seiner Form („Stammspielerin“). */
  gender?: string | null,
  /** Wie eine geforderte Länge genannt wird; die Oberfläche hängt das Vertragsende an. */
  laufzeitText: (n: number) => string = jahre,
): string | null {
  if (antwort === "zusage") return rolle ? `Abgemacht. Ich komme als ${rollenNameFuer(rollenInfo(rolle).name, gender)}.` : "Abgemacht.";
  if (antwort === "lowball") return "Das ist nicht dein Ernst. Komm mit einer Zahl wieder, über die man reden kann.";
  if (antwort === "zu_kurz") return gegen?.laufzeit ? `So kurz binde ich mich nicht. Mindestens ${laufzeitText(gegen.laufzeit)}.` : "So kurz binde ich mich nicht.";
  if (antwort === "nein") return NEIN_TEXT[neinGrund ?? "geld"];
  if (antwort === "gegen" && gegen) {
    if (gegen.gehalt != null && gegen.laufzeit) return `Für ${formatiereGehalt(gegen.gehalt)} je Saison und mindestens ${laufzeitText(gegen.laufzeit)} bin ich dabei.`;
    if (gegen.gehalt != null) return `Für ${formatiereGehalt(gegen.gehalt)} je Saison bin ich dabei.`;
    const form: ContractShape | null = gegen.form;
    return `${gegen.laufzeit ? laufzeitText(gegen.laufzeit) : "Diese Laufzeit"}${form ? ` und „${CONTRACT_SHAPE_LABELS[form]}“` : ""}, dann reden wir.`;
  }
  return null;
}
