/**
 * MEHR_WECHSEL (Stempel `mehrWechsel`, Doku `docs/regeln/mehr-wechsel.md`): die Stellschrauben an einer Stelle. Ungemessen ueber eine ganze Saison.
 * Keine Zwangsquote: jede Zahl ist eine Obergrenze, ob gekauft wird, entscheiden weiter Bedarf (Kaufnutzen) und Geld.
 */
export const MW_PARAMETER = {
  /** Gebote je KI-Klub und Rechnung: freie Kaderplaetze plus so viele Tausch-Plaetze, mindestens 2, hoechstens `maxGebote`. */
  tauschPlaetze: 3,
  maxGebote: 6,
  /** So viele der besten Ziele rechnet ein Klub durch (ohne die Regel 12). */
  zielePruefen: 40,
  /** Nachruecken: wer ueberboten wird, nimmt in derselben Rechnung das naechstbeste Ziel (so viele Runden). */
  nachrueckRunden: 3,
  /** Nach dem Wechsel im offenen Fenster: so viele weitere Runden aus Bieten, Antworten und Wechseln. */
  fensterRunden: 2,
  /** Offene Angebote je KI-Kaeufer (Mensch weiter 3). */
  maxOffenKi: 8,
  /** UEBER WERT (Chris 22.12.: „60 fuer einen 50er“): so weit ueber Marktwert. */
  ueberWert: 1.2,
  /** Wer fuer so viele solche Preise Geld frei hat, gilt als reich. */
  reichAbVielfachem: 2,
  /** Ueber-Wert-Gebote je Klub und Rechnung. */
  ueberWertJeKlub: 2,
  /** Kein abgebender Klub faellt unter diesen Kader. */
  mindestKader: 11,
  /** Geht der Abgang an einen dritten Klub, ist das der kleinste Preis (Anteil des Marktwerts, wie beim Spielervermittler). */
  drittPreisMin: 0.55,
  /** AUSLAND: Durchgaenge je Handelsrunde (ein zweiter Kauf nur bei Kader unter `auslandZweitkaufUnter`), Verkaeufe je Klub und Runde, ab diesem Kader nur noch echte Verbesserungen. */
  auslandDurchgaenge: 2,
  auslandVerkaeufeJeKlub: 2,
  auslandNurBesserAb: 14,
  auslandBesserFaktor: 1.3,
  auslandZweitkaufUnter: 14,
} as const;
