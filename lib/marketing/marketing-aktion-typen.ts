/** Eingabe und Antwort des Schreibwegs `POST /api/marketing` (Marketing-Seite: Aushaengeschild, Marketing-Satz). Nur Typen, client-sicher. */
export type MarketingAktionEingabe = { aktion: "aushaengeschild"; playerId: string } | { aktion: "satz"; spielerProzent: number };

export type MarketingAktionAntwort = { ok: boolean; reason: string | null; meldung: string };

export type MarketingAktionFn = (input: MarketingAktionEingabe) => Promise<MarketingAktionAntwort>;
