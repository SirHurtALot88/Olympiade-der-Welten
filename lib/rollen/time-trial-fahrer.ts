/** Vom Spieler zum Rollen-Fahrer: EINE Umrechnung fuer Bildschirm und Arena-Uebergabe (gezeigt = gerechnet). */
import type { Player, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import type { ZfFahrer } from "@/lib/rollen/time-trial";

export function zfFahrerVon(player: Player, opts: { kapitaen?: boolean; attribute?: PlayerAttributeSheetStats | null } = {}): ZfFahrer {
  const werte = berechnePersoenlichkeitsWerte(player);
  return {
    id: player.id,
    name: player.name,
    eignung: Number(player.disciplineRatings?.["time-trial"] ?? 0),
    attribute: (opts.attribute ?? player.attributeSheetStats ?? {}) as ZfFahrer["attribute"],
    teamgeist: werte.TEA,
    profi: werte.PRO,
    wesen: { agg: werte.AGG, ner: werte.NER, ehr: werte.EHR, ram: werte.RAM, fue: werte.FUE, egoman: [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].some((t) => /egomaniac/i.test(String(t))) },
    ...(opts.kapitaen ? { kapitaen: true } : {}),
  };
}
