// Spielernamen in einem Meldungstext finden, damit sie zum Profil führen (Chris 25.12.). Reine Anzeige.

export type NamensTeil = { text: string; spielerId: string | null };

const BUCHSTABE = /[\p{L}\p{N}]/u;

/** Steht der Name an dieser Stelle als eigenes Wort da? Ein angehängtes Genitiv-s („Lys Puppenkopfs“) zählt mit. */
function istWort(text: string, von: number, bis: number): boolean {
  if (von > 0 && BUCHSTABE.test(text[von - 1]!)) return false;
  const danach = text[bis] ?? "";
  if (!BUCHSTABE.test(danach)) return true;
  return danach === "s" && !BUCHSTABE.test(text[bis + 1] ?? "");
}

/**
 * Zerlegt `text` in Fließtext und Spielernamen. `spieler` in Vorrang-Reihenfolge: bei gleichem Namen gewinnt der erste (also der
 * Spieler der Meldung), bei überlappenden Namen der längere.
 */
export function teileNachSpielerNamen(text: string, spieler: ReadonlyArray<{ id: string; name: string }>): NamensTeil[] {
  const jeName = new Map<string, string>();
  for (const s of spieler) if (s.name.length > 1 && !jeName.has(s.name) && text.includes(s.name)) jeName.set(s.name, s.id);
  if (jeName.size === 0) return [{ text, spielerId: null }];
  const treffer: Array<{ von: number; bis: number; id: string }> = [];
  for (const [name, id] of [...jeName].sort((a, b) => b[0].length - a[0].length)) {
    for (let von = text.indexOf(name); von >= 0; von = text.indexOf(name, von + name.length)) {
      const bis = von + name.length;
      if (istWort(text, von, bis) && !treffer.some((t) => von < t.bis && bis > t.von)) treffer.push({ von, bis, id });
    }
  }
  const teile: NamensTeil[] = [];
  let stand = 0;
  for (const t of treffer.sort((a, b) => a.von - b.von)) {
    if (t.von > stand) teile.push({ text: text.slice(stand, t.von), spielerId: null });
    teile.push({ text: text.slice(t.von, t.bis), spielerId: t.id });
    stand = t.bis;
  }
  if (stand < text.length) teile.push({ text: text.slice(stand), spielerId: null });
  return teile;
}
