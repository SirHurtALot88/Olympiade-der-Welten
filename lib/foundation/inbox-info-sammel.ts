import type { GameInboxItem } from "@/lib/data/olyDataTypes";

/**
 * INFO-BRIEFE GEBÜNDELT (24.12.): nach vier Spieltagen lagen 45 Briefe im Postfach, davon 38 Wiederholungen (Scouting-Fortschritt,
 * Transfer-Meldungen, Interesse je Klub, Gerüchte). Ab drei gleichartigen Info-Briefen eines Teams zeigt das Postfach EINE Meldung.
 * Nur die Anzeige bündelt: die Briefe bleiben mit Kennung, Text und Ziel erhalten und stehen einzeln in der Sammelmeldung.
 * Nie gebündelt: rote und gelbe Meldungen, Erledigtes und alles mit Entscheidung (diese Quellen stehen nicht in der Liste).
 */
export const INFO_SAMMEL_AB = 3;

type SammelRegel = {
  titel: (briefe: GameInboxItem[]) => string;
  targetView: string;
  ctaLabel: string;
  /** Vorschau-Text je Brief, wo die Titel alle gleich sind. */
  zeile?: (brief: GameInboxItem) => string;
};

const REGELN: Record<string, SammelRegel> = {
  scout_intel_pipeline: { titel: (b) => `Scouting: ${b.length} Berichte sind genauer geworden`, targetView: "scoutingCenterV2", ctaLabel: "Scouting öffnen" },
  transfer_history: {
    titel: (b) => {
      const kaeufe = b.filter((item) => item.title === "Transfer gekauft").length;
      const verkaeufe = b.length - kaeufe;
      return `Transfers: ${[kaeufe > 0 ? `${kaeufe} ${kaeufe === 1 ? "Kauf" : "Käufe"}` : null, verkaeufe > 0 ? `${verkaeufe} ${verkaeufe === 1 ? "Verkauf" : "Verkäufe"}` : null].filter(Boolean).join(", ")}`;
    },
    targetView: "history",
    ctaLabel: "Transferverlauf öffnen",
  },
  ki_interesse: { titel: (b) => `Interesse an deinen Spielern: ${b.length} Hinweise`, targetView: "teams", ctaLabel: "Zum Team" },
  scout_geruecht: { titel: (b) => `Scouting-Gerüchte: ${b.length}`, targetView: "scoutingCenterV2", ctaLabel: "Scouting öffnen" },
  facility_events: { titel: (b) => `Gebäude: ${b.length} Meldungen`, targetView: "trainingV2", ctaLabel: "Gebäude ansehen" },
  cash_prize_apply_logs: { titel: (b) => `Abrechnungen: ${b.length} Buchungen`, targetView: "prize", ctaLabel: "Abrechnung ansehen" },
  // 29.12.: die Wiederholungen, die am Saisonende und -start die Liste füllten.
  "story:season_recap": { titel: (b) => `Saisonrückblick: ${b.length} Schlagzeilen`, targetView: "history", ctaLabel: "Verlauf öffnen" },
  moral_gekippt: { titel: (b) => `Moral gekippt: ${b.length} Spieler`, targetView: "trainingCompact", ctaLabel: "Zum Training" },
  player_return: { titel: (b) => `Wieder einsetzbar: ${b.length} Spieler`, targetView: "lineup", ctaLabel: "Zur Taktik" },
  // Die Vorschau nennt je Termin den freigegebenen Betrag (bzw. „keine neue Baufreigabe“).
  baufreigabe: { titel: (b) => `Vorstand: ${b.length} Kassenstürze`, targetView: "finances", ctaLabel: "Zu den Finanzen" },
  "story:sponsor_payout_log": {
    titel: (b) => `Sponsor: ${b.length} Auszahlungen`,
    targetView: "finances",
    ctaLabel: "Zu den Finanzen",
    // Die Titel sind alle gleich („Sponsor-Meilenstein“), erst der Text nennt Betrag und Anlass.
    zeile: (item) => item.description.replace(/^[^:]+: Sponsor-Auszahlung /, "").replace(/\.$/, "").replace(/(\d)\.(\d)/g, "$1,$2"),
  },
};

export function istSammelbarerInfoBrief(item: GameInboxItem): boolean {
  return item.status === "open" && item.severity === "info" && Object.hasOwn(REGELN, item.source);
}

export function infoSammelSchluessel(item: GameInboxItem): string {
  return `${item.teamId ?? ""}|${item.source}`;
}

/** Die Sammelmeldung zu einer Gruppe gleichartiger Briefe (mindestens `INFO_SAMMEL_AB`). */
export function infoSammelBrief(briefe: GameInboxItem[], spielerName?: (playerId: string) => string | undefined): GameInboxItem {
  const erster = briefe[0]!;
  const regel = REGELN[erster.source]!;
  const namen = Array.from(new Set(briefe.map((b) => (b.playerId ? spielerName?.(b.playerId) : undefined)).filter((n): n is string => Boolean(n))));
  const vorschau = namen.length > 0 ? namen : briefe.map((b) => regel.zeile?.(b) ?? b.title.replace(/^(Gerücht|Vorstand|Schlagzeile): /, ""));
  const rest = vorschau.length - 4;
  return {
    ...erster,
    itemId: `info_sammel:${erster.source}:${erster.teamId ?? "team"}`,
    playerId: null,
    title: regel.titel(briefe),
    description: `${vorschau.slice(0, 4).join(namen.length > 0 ? ", " : " · ")}${rest > 0 ? ` und ${rest} weitere` : ""}.`,
    targetView: regel.targetView,
    targetParams: { team: erster.teamId ?? null },
    ctaLabel: regel.ctaLabel,
  };
}

/** Wie viele ungelesene Zeilen die Liste nach dem Bündeln zeigt (für die Zahl an der Icon-Schiene). */
export function zaehleNachInfoSammel(items: GameInboxItem[], istUngelesen: (item: GameInboxItem) => boolean): number {
  const gruppen = new Map<string, GameInboxItem[]>();
  for (const item of items.filter(istSammelbarerInfoBrief)) {
    const schluessel = infoSammelSchluessel(item);
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), item]);
  }
  let gespart = 0;
  for (const gruppe of gruppen.values()) {
    const ungelesen = gruppe.filter(istUngelesen).length;
    if (gruppe.length >= INFO_SAMMEL_AB && ungelesen > 1) gespart += ungelesen - 1;
  }
  return items.filter(istUngelesen).length - gespart;
}
