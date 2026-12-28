/**
 * AM TISCH MIT DEM SPIELER (28.12., „Lebendige Welt“ Schritt 6a, Teil `spieler-tisch`; Doku `docs/regeln/spieler-tisch.md`). Reine Rechnung.
 *
 * Verlaengern ueber mehrere Runden: Geduld, ein Gespraech je Fenster, genannte Forderung gilt, Nein immer mit Grund. Preis, Laufzeit, Rolle, Zwei Ja,
 * Alter und „Star gibt nach“ rechnet die bestehende Verlaengerung (`previewContractRenewalAction`) — hier steht NUR das Gespraech darueber.
 * Alle Zahlen sind Vorschlaege und ungemessen. Client-tauglich (keine Spielstand-Module importieren).
 */

export const SPIELER_TISCH = {
  geduld: 5,
  /** Ein Angebot unter seiner Forderung. */
  kostenGegen: 1,
  /** Ein Angebot weit darunter (Verdikt „zu niedrig“). */
  kostenLowball: 2,
  /** Weniger geboten als schon einmal in dieser Saison, und er lehnt ab (Konzept „Vertragspoker“). */
  kostenGesenkt: 2,
  /** Ein Star, der nachgibt, bindet sich nur so lange (gerechnet in `buildContractNegotiationPreview`). */
  kurzBeimNachgeben: 2,
  /** So viele Runden bleiben je Spieler im Spielstand (fuer „so lief es“). */
  verlaufHoechstens: 12,
} as const;

export type SpielerTischFenster = "herbst" | "winter" | "fruehjahr" | "sommer";

export const FENSTER_NAME: Record<SpielerTischFenster, string> = { herbst: "Herbst", winter: "Winter", fruehjahr: "Frühjahr", sommer: "Sommer" };

/** `spieltag` = der laufende Spieltag (gebuchte + 1). Herbst bis 9 (auch vor Spieltag 4, verlaengern geht immer), Winter 10/11, Fruehjahr ab 12. */
export function fensterFuerSpieltag(spieltag: number, saisonVorbei: boolean): SpielerTischFenster {
  if (saisonVorbei) return "sommer";
  if (spieltag >= 12) return "fruehjahr";
  return spieltag >= 10 ? "winter" : "herbst";
}

/**
 * Ein Klub, der den Spieler wirklich will. HEUTE IMMER LEER: erst Schritt 7 („Der Markt antwortet“) liefert echte Interessenten, nie erfundene.
 * Wirkung schon jetzt festgelegt: unter das beste echte Angebot geht er nicht.
 */
export type SpielerTischInteressent = { teamId: string; name: string; gehalt: number };

export function interessentenBoden(interessenten: readonly SpielerTischInteressent[]): number {
  return interessenten.reduce((max, i) => (Number.isFinite(i.gehalt) && i.gehalt > max ? i.gehalt : max), 0);
}

export type SpielerTischNeinGrund = "will_nicht" | "geduld";

export type SpielerTischAntwort = "zusage" | "gegen" | "zu_wenig" | "zu_kurz" | "nein";

export type SpielerTischRunde = {
  fenster: SpielerTischFenster;
  spieltag: number;
  gehalt: number;
  laufzeit: number;
  rolle: string | null;
  antwort: SpielerTischAntwort;
  /** Seine Forderung nach dieser Runde. */
  verlangt: number;
};

export type SpielerTischStand = {
  seasonId: string;
  fenster: SpielerTischFenster;
  phase: "offen" | "einig" | "nein";
  geduld: number;
  neinGrund?: SpielerTischNeinGrund | null;
  /** Der Grund im Klartext (bei `nein`). */
  satz?: string | null;
  /** Hoechstes Gehalt, das in dieser Saison schon auf dem Tisch lag. */
  hoechstesGebot: number | null;
  /** Genannte Forderung je Paket (Laufzeit, Form, Rolle, Klauseln) in diesem Fenster: gilt, er verlangt danach nie mehr und sagt dazu ja. */
  genannt: Record<string, number>;
  verlauf: SpielerTischRunde[];
};

export function paketSchluessel(p: { laufzeit: number; form?: string | null; rolle?: string | null; ausstieg?: number | null; praemie?: boolean | null; werbeklausel?: number | null }): string {
  return [p.laufzeit, p.form ?? "balanced", p.rolle ?? "-", p.ausstieg ?? "-", p.praemie ? 1 : 0, p.werbeklausel || 0].join("|");
}

export type SpielerTischLage =
  | { offen: true; stand: SpielerTischStand }
  | { offen: false; stand: SpielerTischStand; grund: "schon_einig" | "gespraech_beendet" | "geduld_verbraucht" };

/**
 * Das Gespraech dieses Fensters. Schreibt nichts. Gleiches Fenster: derselbe Stand (Neuladen aendert nichts). Neues Fenster: neue Geduld, der
 * Verlauf und das hoechste Gebot bleiben. Wer die Geduld verloren hat, redet erst im letzten Gespraech (Sommer) wieder.
 */
export function gespraechImFenster(alt: SpielerTischStand | null | undefined, seasonId: string, fenster: SpielerTischFenster): SpielerTischLage {
  const vorhanden = alt && alt.seasonId === seasonId ? alt : null;
  const neu: SpielerTischStand = {
    seasonId,
    fenster,
    phase: "offen",
    geduld: SPIELER_TISCH.geduld,
    hoechstesGebot: vorhanden?.hoechstesGebot ?? null,
    genannt: {},
    verlauf: vorhanden?.verlauf ?? [],
  };
  if (!vorhanden) return { offen: true, stand: neu };
  if (vorhanden.phase === "einig") return { offen: false, stand: vorhanden, grund: "schon_einig" };
  if (vorhanden.fenster === fenster) {
    if (vorhanden.phase === "offen") return { offen: true, stand: vorhanden };
    return { offen: false, stand: vorhanden, grund: vorhanden.neinGrund === "geduld" ? "geduld_verbraucht" : "gespraech_beendet" };
  }
  if (vorhanden.neinGrund === "geduld" && fenster !== "sommer") return { offen: false, stand: vorhanden, grund: "geduld_verbraucht" };
  return { offen: true, stand: neu };
}

/** Was die bestehende Verlaengerung zu diesem Angebot sagt. */
export type SpielerTischUrteil = {
  /** Seine Forderung fuer dieses Paket laut Verlaengerung (ohne Angebot). */
  forderung: number;
  verdikt: "accept" | "counter_money" | "counter_conditions" | "reject_not_about_money" | "reject_lowball" | "reject_affront" | null;
  gegenGehalt: number | null;
  /** Gesetzt, wenn er auch bei voller Forderung nein sagt (Satz). */
  neinSatz: string | null;
  /** Er sagt nur zu DIESEM Angebot nein (zu wenig), bei voller Forderung nicht. */
  zuWenig: boolean;
  /** Die Laufzeit lehnt er ab. */
  mindestLaufzeit: number | null;
  /** Darunter unterschreibt er nicht (heutiges Gehalt, Schmerzgrenze): er nennt nie eine kleinere Zahl. */
  gehaltsBoden?: number | null;
};

/** Was er jetzt fuer dieses Paket verlangt: die Forderung, hoechstens das schon Genannte, nie unter dem besten echten Angebot. */
export function verlangtFuer(stand: SpielerTischStand, paket: string, forderung: number, boden: number): number {
  return Math.round(Math.max(boden, Math.min(forderung, stand.genannt[paket] ?? forderung)) * 100) / 100;
}

export type SpielerTischErgebnisRunde = { stand: SpielerTischStand; antwort: SpielerTischAntwort; verlangt: number; kosten: number };

/** EINE RUNDE. Rein: liefert den neuen Stand, bucht nichts. */
export function spielerTischRunde(input: {
  stand: SpielerTischStand;
  angebot: { gehalt: number; laufzeit: number; rolle: string | null; paket: string };
  urteil: SpielerTischUrteil;
  interessenten: readonly SpielerTischInteressent[];
  spieltag: number;
}): SpielerTischErgebnisRunde {
  const { stand, angebot, urteil } = input;
  const boden = Math.max(interessentenBoden(input.interessenten), Math.round((urteil.gehaltsBoden ?? 0) * 100) / 100);
  const verlangt = verlangtFuer(stand, angebot.paket, urteil.forderung, boden);
  const gesenkt = stand.hoechstesGebot != null && angebot.gehalt < stand.hoechstesGebot - 0.005;
  const genanntErreicht = stand.genannt[angebot.paket] != null && angebot.gehalt >= verlangt - 0.005;

  const fertig = (antwort: SpielerTischAntwort, neuVerlangt: number, kosten: number, extra: Partial<SpielerTischStand> = {}): SpielerTischErgebnisRunde => {
    const geduld = Math.max(0, stand.geduld - kosten);
    const leer = antwort !== "zusage" && antwort !== "nein" && geduld <= 0;
    const ergebnis: SpielerTischAntwort = leer ? "nein" : antwort;
    return {
      antwort: ergebnis,
      verlangt: neuVerlangt,
      kosten,
      stand: {
        ...stand,
        ...extra,
        geduld,
        phase: ergebnis === "zusage" ? "einig" : ergebnis === "nein" ? "nein" : "offen",
        neinGrund: ergebnis === "nein" ? (leer ? "geduld" : "will_nicht") : null,
        satz: ergebnis === "nein" ? (leer ? "Mir reicht's. Für heute war das genug." : urteil.neinSatz) : null,
        hoechstesGebot: Math.max(stand.hoechstesGebot ?? 0, angebot.gehalt),
        verlauf: [
          ...stand.verlauf,
          { fenster: stand.fenster, spieltag: input.spieltag, gehalt: angebot.gehalt, laufzeit: angebot.laufzeit, rolle: angebot.rolle, antwort: ergebnis, verlangt: neuVerlangt },
        ].slice(-SPIELER_TISCH.verlaufHoechstens),
      },
    };
  };
  const kostet = (grund: number) => (gesenkt ? Math.max(grund, SPIELER_TISCH.kostenGesenkt) : grund);

  if (urteil.neinSatz) return fertig("nein", verlangt, 0);
  if (urteil.mindestLaufzeit != null) return fertig("zu_kurz", verlangt, kostet(SPIELER_TISCH.kostenGegen));
  const lowball = urteil.verdikt === "reject_lowball" || urteil.verdikt === "reject_affront" || urteil.verdikt === "reject_not_about_money" || urteil.zuWenig;
  const reichtBoden = angebot.gehalt >= boden - 0.005;
  // Die volle Forderung und die einmal genannte Zahl sind immer eine Zusage.
  const volleForderung = angebot.gehalt >= urteil.forderung - 0.005;
  if (!lowball && reichtBoden && (volleForderung || genanntErreicht || urteil.verdikt === "accept" || urteil.verdikt == null)) return fertig("zusage", angebot.gehalt, 0);

  const gegenRoh = urteil.verdikt === "counter_money" && urteil.gegenGehalt != null ? Math.min(urteil.gegenGehalt, verlangt) : verlangt;
  const gegen = Math.round(Math.max(boden, gegenRoh) * 100) / 100;
  if (!lowball && angebot.gehalt >= gegen - 0.005 && urteil.verdikt !== "counter_conditions") return fertig("zusage", angebot.gehalt, 0);
  return fertig(lowball ? "zu_wenig" : "gegen", gegen, kostet(lowball ? SPIELER_TISCH.kostenLowball : SPIELER_TISCH.kostenGegen), {
    genannt: { ...stand.genannt, [angebot.paket]: gegen },
  });
}
