/**
 * GEGEN WEN VERGLEICHT „WARUM“ IN EINER GRUPPE (02.01.): eine Stelle für Arena (Reiter „Warum“) und Spieltagswertung. Verglichen
 * wird das eigene Team (sonst der Erste) mit dem Gruppensieger, als Sieger mit dem Zweiten. Gilt für Vierergruppe und Große Staffel.
 * Rein: kein React.
 */
export type GruppenVergleich = {
  /** Eigenes Team, sonst der Gruppenerste. */
  linksId: string;
  rechtsId: string;
  /** Platz des eigenen Teams, `null`, wenn es nicht dabei ist oder noch keinen Platz hat. */
  platz: { eigen: number; von: number } | null;
  ausgang: "links" | "rechts" | "remis" | null;
};

export function gruppenVergleich(gruppe: ReadonlyArray<{ teamId: string; platz: number | null }>, ownTeamId: string | null | undefined): GruppenVergleich | null {
  const reihe = [...gruppe].sort((a, b) => (a.platz ?? 99) - (b.platz ?? 99));
  const eigen = reihe.find((z) => z.teamId === ownTeamId) ?? null;
  const links = eigen ?? reihe[0];
  const rechts = reihe.find((z) => z.teamId !== links?.teamId);
  if (!links || !rechts) return null;
  const ausgang = links.platz == null || rechts.platz == null ? null : links.platz === rechts.platz ? "remis" : links.platz < rechts.platz ? "links" : "rechts";
  return { linksId: links.teamId, rechtsId: rechts.teamId, platz: eigen?.platz != null ? { eigen: eigen.platz, von: reihe.length } : null, ausgang };
}
