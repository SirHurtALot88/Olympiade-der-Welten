/**
 * MESS-HAKEN (22.12.): NUR der Messlauf `scripts/messe-saisonlauf-echt.ts --claude` setzt hier etwas. Im Spiel bleibt er leer (`null`), dann rechnet jede Stelle wie bisher.
 * Damit entscheidet im Testlauf Claude fuer ausgewaehlte Auslandsklubs (Liga-Teams laufen ueber den normalen Menschen-Weg und brauchen keinen Haken).
 * Jede Funktion darf `undefined` liefern: dann entscheidet die Regel.
 */
export type BeraterHaken = {
  /** Auslaufender Vertrag eines Auslandsklubs beim Saisonabschluss. `regel` = was die Regel taete. */
  auslandVerlaengert?: (klubId: string, playerId: string, regel: boolean) => boolean | undefined;
  /** Handelsrunde im Ausland: Hoechstpreis fuer diesen Spieler; `null` = der Klub will ihn nicht; `undefined` = Regel. */
  auslandKauft?: (klubId: string, playerId: string) => number | null | undefined;
  /** Welle auf Liga-Spieler: die Gebote dieses Klubs; `undefined` = Regel. */
  auslandBietet?: (klubId: string) => Array<{ playerId: string; betrag: number }> | undefined;
  /** Auslandsklub als Verkaeufer: Mindestpreis; `null` = unverkaeuflich; `undefined` = Regel. */
  auslandVerkauftAb?: (klubId: string, playerId: string) => number | null | undefined;
  /** Mitschrift: was aus einer Vorgabe geworden ist. */
  melde?: (ereignis: { art: string; klubId: string; playerId?: string; betrag?: number; ergebnis: string }) => void;
};

let haken: BeraterHaken | null = null;

export function setzeBeraterHaken(neu: BeraterHaken | null): void {
  haken = neu;
}

export function beraterHaken(): BeraterHaken | null {
  return haken;
}
