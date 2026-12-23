/** Kopfzeile, mit der ein Browser seine gespeicherten Sitzplaetze nennt (`CODE:token`, kommagetrennt). Nie in der Adresse. */
export const RAUM_SITZE_HEADER = "x-raum-sitze";

/** Schluessel im localStorage, unter dem Startseite und Warteraum das Sitz-Token ablegen. */
export const RAUM_SITZ_SCHLUESSEL = "oly-seat:";

export type RaumSitz = { roomCode: string; seatToken: string };

export function sitzeAlsHeader(sitze: readonly RaumSitz[]): string {
  return sitze.map((sitz) => `${sitz.roomCode}:${sitz.seatToken}`).join(",");
}

export function sitzeAusHeader(wert: string | null | undefined): RaumSitz[] {
  return (wert ?? "")
    .split(",")
    .map((teil) => {
      const trenner = teil.indexOf(":");
      return { roomCode: teil.slice(0, trenner).trim().toUpperCase(), seatToken: teil.slice(trenner + 1).trim() };
    })
    .filter((sitz) => sitz.roomCode && sitz.seatToken)
    .slice(0, 20);
}

/** Alle gespeicherten Sitzplaetze dieses Browsers (nur im Browser). */
export function gespeicherteSitze(speicher: Storage): RaumSitz[] {
  const sitze: RaumSitz[] = [];
  for (let index = 0; index < speicher.length; index += 1) {
    const schluessel = speicher.key(index);
    if (!schluessel?.startsWith(RAUM_SITZ_SCHLUESSEL)) continue;
    const seatToken = speicher.getItem(schluessel)?.trim();
    if (seatToken) sitze.push({ roomCode: schluessel.slice(RAUM_SITZ_SCHLUESSEL.length).toUpperCase(), seatToken });
  }
  return sitze;
}
