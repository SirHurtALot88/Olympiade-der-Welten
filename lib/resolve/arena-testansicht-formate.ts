/**
 * BATTLE ARENA (TESTANSICHT) ZEIGT IMMER DIE NEUEN FORMATE (16.12.): Die Testansicht liest und schreibt keinen Spielstand, soll aber
 * die Disziplinen zeigen, wie ein neues Spiel sie rechnet (TDM Respawn, Zeitfahren Rundfahrt mit Abschnitten, Schiri, Beziehungen, Showcase-Doppelbuehne).
 * Ein laufender Spielstand traegt die Stempel von vorher (neue Regeln erst ab Saisonwechsel) und zeigte dort darum noch
 * "MINI DM / Best of 3" bzw. die alte Strecke. Diese Funktion legt NUR fuer die Formatfrage eine Kopie mit den neuen Stempeln an;
 * der Spielstand selbst, Buchung und Wertung bleiben unberuehrt. Der Rueckweg `OLY_…=alt` gilt hier nicht (Testwerkzeug).
 * Im Spieltag (echte Arena) wird sie nie aufgerufen: dort gilt der Stempel des Spielstands.
 */
import type { FormatVariantenStempel } from "@/lib/resolve/format-varianten";

type Quelle = {
  seasonState?: ({ seasonId?: string } & Record<string, unknown>) | null;
  season?: { id?: string } | null;
  scenarioMeta?: { gameMode?: string | null } | null;
};

/** Die Ziehung der Testansicht: Gewichtheben nimmt teil und steht an keinem Spieltag mehr als Hantel-Duell. */
function ohneHantel(stempel: unknown, seasonId: string) {
  const s = stempel as FormatVariantenStempel | null | undefined;
  const basis =
    s && s.seasonId === seasonId && s.quelle === "spiel"
      ? s
      : { seasonId, quelle: "spiel" as const, disziplinen: [], ziehung: {}, wertung: {}, standardAb: null };
  const ziehung: FormatVariantenStempel["ziehung"] = {};
  for (const [md, zeile] of Object.entries(basis.ziehung)) {
    ziehung[md] = zeile.gewichtheben ? { ...zeile, gewichtheben: "schicht" } : zeile;
  }
  return { ...basis, disziplinen: [...new Set([...basis.disziplinen, "gewichtheben"])], ziehung };
}

export function mitNeuenFormaten<T extends Quelle>(gameState: T): T {
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (!gameState?.seasonState || !seasonId) return gameState;
  const wechsel = (format: string) => ({ seasonId, wechsel: [{ ab: null, format }] });
  return {
    ...gameState,
    scenarioMeta: { ...(gameState.scenarioMeta ?? {}), gameMode: "battle" },
    seasonState: {
      ...gameState.seasonState,
      kampfRegel: { seasonId, regel: "neu" },
      arenaKern: wechsel("neu"),
      kampfartNachtrag: wechsel("neu"),
      podKampfart: wechsel("neu"),   // 02.01.: Battlefield und Mini-DM mit Kampfart
      tdmFormat: wechsel("neu"),
      kampfLeicht: wechsel("neu"),   // 20.12.: Server-Standard OLY_KAMPF_LEICHT=neu; ohne diese Zeile zeigte die Testansicht den Knäuel mit Heiler mittendrin, den K2/K3 gerade beheben (Halt, Rückzug, Puste)
      tdmRollenAufstellung: wechsel("neu"),   // 20.12. (T2): die Testansicht zeigt die Rollen-Staffel wie ein neues Spiel mit Stempel
      tdmFaellt: { ...wechsel("neu"), ursprung: "neu" },   // 30.12.: wie in einem neuen Spiel
      tdmAngriffstempo: wechsel("neu"),
      tdmWendigkeit: wechsel("neu"),
      tdmSammeln: { ...wechsel("neu"), ursprung: "neu" },
      tdmAnteile: { ...wechsel("neu"), ursprung: "neu" },
      showcaseRegel: wechsel("neu"),
      duellPaarung: wechsel("neu"),       // 29.12.: Einzelduelle Bester gegen Besten, wie in einem neuen Spiel
      spurtTackleNaehe: wechsel("neu"),   // 23.12.: Spurt-Rempler nur bei echter Naehe, wie in einem neuen Spiel
      spurtDraengeln: { ...wechsel("neu"), ursprung: "neu" },   // 30.12.: Draengeln mit Wirkung, wie in einem neuen Spiel
      fechtenPlanke: wechsel("neu"),   // 22.12.: Fechten in der Testansicht wie in einem neuen Spiel (Planke mit Wortgefecht, Durchgaenge)
      juryRegel: wechsel("neu"),
      minidmFallen: wechsel("neu"),   // 28.12.: Fallen und Beute in Mini-DM
      minidmSchuetzen: wechsel("neu"),   // 02.01.: Beschossene gehen auf den Schuetzen los
      kampfRollen: wechsel("neu"),   // 23.12.: Kampfrollen in Mini-DM und Battlefield wie in einem neuen Spiel
      battlefieldBund: wechsel("neu"),   // 23.12.: Ueberzahl, Buendnis und Verrat im Battlefield wie in einem neuen Spiel
      schiriRegel: wechsel("neu"),
      spielerBeziehungenRegel: wechsel("neu"),
      sozialBaustein: wechsel("neu"),   // 23.12.: Freund und Rivale wirken wie in einem neuen Spiel
      charakterAnweisungen: { ...wechsel("neu"), neun: true },   // 23.12./30.12.: Anweisungen und alle neun Charakterwerte wie in einem neuen Spiel
      eingriffeRegel: { ...wechsel("neu"), ursprung: "neu" },   // 30.12.: Zurufe wie in einem neuen Spiel
      zurufWirkung: wechsel("neu"),   // 30.12.: spuerbare Folgen der Zurufe
      streckenAbschnitte: wechsel("abschnitte"),
      zeitfahrenEtappenLaenge: wechsel("neu"),
      zeitfahrenRundfahrt: wechsel("rundfahrt"),
      zeitfahrenEtappenProfil: wechsel("neu"),
      // 30.12. (Chris: NUR die neuen Fassungen): Takeshi im Pool-Kurs, grosse Staffel im Gelaende, Gewichtheben als Schicht.
      takeshiKurs: { seasonId, regel: "weit" },
      takeshiPool: wechsel("pool"),
      staffelFormat: wechsel("gross"),
      staffelStrecke: wechsel("gelaende"),
      formatVarianten: ohneHantel(gameState.seasonState.formatVarianten, seasonId),
    },
  };
}
