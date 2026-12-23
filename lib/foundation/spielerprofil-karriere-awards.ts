/**
 * AWARD-TAFEL der Karriereseite (23.12., `docs/design/karriereseite-23-12.md`, Chris' Rückmeldung am selben Tag): eine Karte je
 * Auszeichnung. Sie ersetzt den Reiter „Awards“. Reine Anzeige, rechnet nichts neu: Quelle ist `spielerprofil-awards-modell.ts`.
 *
 * GEWONNEN und LAUFENDES RENNEN bleiben getrennt: eine gewonnene Karte nennt nur Saison und Stufe („S4 · Gold“). Der Platz der
 * laufenden Saison steht nur auf der Karte, wenn er unter den besten zehn liegt, und dann in Worten; sonst nur im Hover.
 */
import { AWARD_EMBLEM } from "@/lib/awards/emblem-zuordnung";
import { gewonneneZellen, type AwardsReiterModell, type AwardZeile } from "@/lib/foundation/spielerprofil-awards-modell";

/** Bis zu diesem Platz steht das laufende Rennen auf der Karte selbst. */
export const RENNEN_AUF_KARTE_BIS = 10;

export const STUFE_WORT = { 1: "Gold", 2: "Silber", 3: "Bronze" } as const;

export type AwardSieg = { kurz: string; stufe: 1 | 2 | 3; wertText: string | null; team: string | null };

export type AwardKarte = {
  id: string;
  label: string;
  emblem: string;
  /** Beste gewonnene Stufe (Farbe des Emblems); ohne Sieg `null`. */
  stufe: 1 | 2 | 3 | null;
  siege: AwardSieg[];
  /** Zeilen auf der Karte, je Stufe eine: „S4 · Gold“, „S3, S5 · Silber“, ab vier Siegen derselben Stufe „5× · Gold“. */
  siegZeilen: Array<{ stufe: 1 | 2 | 3; text: string }>;
  /** Platz im laufenden Rennen, nur wenn er auf die Karte gehört. */
  imRennen: number | null;
  zeile: AwardZeile;
};

export function siegZeilen(siege: ReadonlyArray<Pick<AwardSieg, "kurz" | "stufe">>): AwardKarte["siegZeilen"] {
  return ([1, 2, 3] as const).flatMap((stufe) => {
    const je = siege.filter((s) => s.stufe === stufe);
    if (je.length === 0) return [];
    return [{ stufe, text: `${je.length > 3 ? `${je.length}×` : je.map((s) => s.kurz).join(", ")} · ${STUFE_WORT[stufe]}` }];
  });
}

/** Platz im Rennen der laufenden Saison, sofern er noch offen ist und gilt (Meisterschale nur in Liga 1). */
function platzImRennen(z: AwardZeile): number | null {
  const j = z.jetzt;
  if (j.art !== "rang" || j.rang == null || j.gebucht) return null;
  return z.id === "meister" && j.grund ? null : j.rang;
}

/** Gewonnene zuerst (beste Stufe, dann die meisten), danach die offenen: die aussichtsreichsten vorn, ohne Rennen zuletzt. */
export function awardKarten(m: AwardsReiterModell): AwardKarte[] {
  const karten = m.zeilen.map((zeile): AwardKarte => {
    const siege = gewonneneZellen(m, zeile).map((x) => ({ kurz: x.kurz, stufe: x.c.stufe as 1 | 2 | 3, wertText: x.c.wertText, team: x.c.team }));
    const rang = platzImRennen(zeile);
    return {
      id: zeile.id,
      label: zeile.label,
      emblem: AWARD_EMBLEM[zeile.id] ?? "medaille",
      stufe: siege.length ? (Math.min(...siege.map((s) => s.stufe)) as 1 | 2 | 3) : null,
      siege,
      siegZeilen: siegZeilen(siege),
      imRennen: rang != null && rang <= RENNEN_AUF_KARTE_BIS ? rang : null,
      zeile,
    };
  });
  const anteil = (k: AwardKarte) => {
    const rang = platzImRennen(k.zeile);
    return rang == null ? 9 : rang / Math.max(k.zeile.jetzt.von ?? rang, 1);
  };
  return [...karten].sort((a, b) => {
    if (a.stufe != null || b.stufe != null) return (a.stufe ?? 9) - (b.stufe ?? 9) || b.siege.length - a.siege.length;
    if (a.imRennen != null || b.imRennen != null) return (a.imRennen ?? 99) - (b.imRennen ?? 99);
    return anteil(a) - anteil(b);
  });
}

/** Emblem zu einem Award der Saisontabelle (auch ältere Kennungen aus dem Saisonrückblick). */
export function emblemFuerAward(id: string): string {
  const alt: Record<string, string> = { player_of_the_season: "rb-spieler", mvs_king: "rb-mvs", discipline_monster: "rb-monster", best_transfer: "rb-transfer" };
  if (id.startsWith("all_star")) return AWARD_EMBLEM.allstar!;
  if (id === "pps_king") return AWARD_EMBLEM.mvp!;
  return AWARD_EMBLEM[alt[id] ?? id] ?? "medaille";
}
