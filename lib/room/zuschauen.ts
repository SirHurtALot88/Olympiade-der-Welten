/**
 * ZUSCHAUEN (28.12.): Ein Gast, dessen Spiel gerade läuft, soll nichts vorab erfahren und nicht herausgezogen werden. Solange hier
 * ein Eintrag steht, laedt der Browser keinen neuen Spielstand nach (es bleibt der Stand davor, ohne zweite Kopie) und zeigt ausser
 * der Arena nur einen Vorhang. `sessionStorage`, damit es ein Neuladen mitten im Spiel uebersteht. Reine Anzeige je Tab.
 */
export type Zuschauen = {
  roomCode: string;
  matchdayId: string;
  disciplineId: string;
  /** Der Host hat waehrenddessen den Spieltag abgeschlossen: dann erst auf Knopfdruck weiter, das Spielende bleibt stehen. */
  spieltagWeiter?: boolean;
};

const SCHLUESSEL = "oly-zuschauen";
const hoerer = new Set<() => void>();
let zwischen: { roh: string | null; wert: Zuschauen | null } = { roh: null, wert: null };

function speicher(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function leseZuschauen(): Zuschauen | null {
  const roh = speicher()?.getItem(SCHLUESSEL) ?? null;
  if (roh !== zwischen.roh) {
    let wert: Zuschauen | null = null;
    try {
      wert = roh ? (JSON.parse(roh) as Zuschauen) : null;
    } catch {
      wert = null;
    }
    zwischen = { roh, wert };
  }
  return zwischen.wert;
}

export function setzeZuschauen(wert: Zuschauen | null): void {
  const s = speicher();
  if (!s) return;
  if (wert) s.setItem(SCHLUESSEL, JSON.stringify(wert));
  else s.removeItem(SCHLUESSEL);
  hoerer.forEach((melde) => melde());
}

export function hoereZuschauen(melde: () => void): () => void {
  hoerer.add(melde);
  return () => {
    hoerer.delete(melde);
  };
}

export function schautZu(roomCode: string | null | undefined): boolean {
  return Boolean(roomCode) && leseZuschauen()?.roomCode === roomCode;
}
