/** Eingabe und Antwort des Schreibwegs `POST /api/marketing` (Marketing-Seite, Reiter Aushaengeschild). Nur Typen, client-sicher. */
export type MarketingAktionEingabe =
  | { aktion: "aushaengeschild"; playerId: string }
  | { aktion: "werbesatz"; stufe: -1 | 0 | 1 }
  /** Marketing-Aktion des Blocks (26.12.); `playerId` nur beim Gesicht der Stadt. */
  | { aktion: "marketing_aktion"; id: string; playerId?: string };

export type MarketingAktionAntwort = { ok: boolean; reason: string | null; meldung: string };

export type MarketingAktionFn = (input: MarketingAktionEingabe) => Promise<MarketingAktionAntwort>;
