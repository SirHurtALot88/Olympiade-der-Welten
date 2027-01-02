/**
 * Urteil in der Mappe (02.01.): fett steht, was den Spieler unterscheidet; ist der Rat nur eine Geld-Aussage („zu teuer“, steht bei einem
 * Team über dem Budget fast überall), wandert er klein dahinter. Nur Anzeige, die Sätze selbst bleiben.
 */
export function urteilZeilen(meinung: { rat: string; kurz: string }): { haupt: string; neben: string } {
  if (!/zu teuer|kein Gehalt frei/i.test(meinung.rat)) return { haupt: meinung.rat, neben: meinung.kurz };
  const ende = meinung.kurz.search(/[.!?](\s|$)/);
  const haupt = ende < 0 ? meinung.kurz : meinung.kurz.slice(0, ende + 1);
  const rest = meinung.kurz.slice(haupt.length).trim();
  // Beginnt die Kurzfassung selbst mit dem Geld, sagt sie nichts Unterscheidendes: dann bleibt der Rat oben.
  if (!haupt || /^(Kostet|Zu teuer)/.test(haupt)) return { haupt: meinung.rat, neben: meinung.kurz };
  return { haupt, neben: rest || meinung.rat };
}
