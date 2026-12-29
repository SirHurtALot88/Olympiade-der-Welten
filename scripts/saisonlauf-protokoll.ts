/**
 * PROTOKOLL JE WOCHE (29.12., Chris: die Wochen ohne Spiel „sauber gecheckt und INTENSIV ausgewertet“). Nach jeder Woche und jedem Spieltag
 * wird aufgeschrieben, was sich in den Buechern geaendert hat: Leihen (wer, von wem, wohin, Einsaetze, Rueckkehr), Marktrunden (Angebote,
 * Mitbieter, Zusagen, Absagen mit Grund), Klub-Wochen, Nachlegen, Rueckkaeufe, Winterpause, Vertragsaufloesungen, Dauer und Speicher.
 * Nur lesend. Ergebnis: `protokoll-sN.md` (`docs/regeln/messweg-saisonlauf.md`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";

type Obj = Record<string, any>;

export type Abschnitt = { titel: string; sek: number; speicherMb: number; zeilen: string[] };

const c = (x: unknown) => (typeof x === "number" ? `${Math.round(x * 100) / 100} C` : "?");

/** Was zuletzt gesehen wurde: je Eintrag ein kurzer Fingerabdruck, damit nur Neues und Geaendertes erscheint. */
export class WochenProtokoll {
  private gesehen = new Map<string, string>();
  private abschnitte: Abschnitt[] = [];
  private seit = Date.now();

  constructor(anfang?: GameState) {
    // Was vor dem Lauf schon in den Buechern stand, kommt nicht ins Protokoll.
    if (anfang) this.lies(anfang, []);
  }

  /** Ein Abschnitt (Woche oder Spieltag) ist vorbei. */
  notiere(g: GameState, titel: string): void {
    const zeilen: string[] = [];
    this.lies(g, zeilen);
    this.abschnitte.push({ titel, sek: Math.round((Date.now() - this.seit) / 100) / 10, speicherMb: Math.round(process.memoryUsage().rss / 1024 / 1024), zeilen });
    this.seit = Date.now();
  }

  private neu(schluessel: string, zustand: unknown): boolean {
    const text = JSON.stringify(zustand) ?? "";
    if (this.gesehen.get(schluessel) === text) return false;
    this.gesehen.set(schluessel, text);
    return true;
  }

  private lies(g: GameState, zeilen: string[]): void {
    const ss = g.seasonState as unknown as Obj;
    const namen = new Map(g.players.map((p) => [p.id, p.name]));
    const s = (id: string) => namen.get(id) ?? id;

    // Leihen: laufende (am Kader), Anfragen, beendete mit Einsaetzen.
    const verliehen = g.rosters.filter((r) => r.leihe);
    for (const r of verliehen) {
      const l = r.leihe as unknown as Obj;
      if (this.neu(`leihe|${r.playerId}|${g.season.id}`, [r.teamId, l.verleiherTeamId])) {
        zeilen.push(`Leihe: ${s(r.playerId)} von ${l.verleiherTeamId} zu ${r.teamId} (${l.dauer ?? "?"}, Gehaltsanteil ${l.gehaltsAnteil ?? "?"}${l.kaufOption ? `, Kaufoption ${c(l.kaufOption)}` : ""})`);
      }
    }
    for (const a of ss.leihBuch?.angebote ?? []) {
      if (this.neu(`leihangebot|${a.id}`, a.status)) zeilen.push(`Leih-Anfrage ${a.status}: ${s(a.playerId)} von ${a.verleiherTeamId} zu ${a.ausleiherTeamId}`);
    }
    for (const v of ss.leihBuch?.verlauf ?? []) {
      if (this.neu(`leihende|${v.seasonId}|${v.playerId}|${v.verleiherTeamId}`, v)) {
        zeilen.push(`Leihe beendet: ${s(v.playerId)} (${v.verleiherTeamId} an ${v.ausleiherTeamId}), ${v.ende === "gekauft" ? "gekauft" : "zurueck"}, ${v.einsaetze} Einsaetze an ${v.spieltage} Spieltagen`);
      }
    }

    // Marktrunden: Schritte, Wechsel, geplatzte Angebote.
    const runden = ss.kiMarktRunden;
    for (const schritt of runden?.erledigt ?? []) {
      if (!this.neu(`runde|${runden.seasonId}|${schritt}`, 1)) continue;
      const wechsel = runden.wechsel?.[schritt] ?? [];
      zeilen.push(`Marktrunde „${schritt}“: ${wechsel.length} Wechsel, ${runden.geplatzt?.[schritt]?.length ?? 0} geplatzt (mit Menschen)`);
      for (const w of wechsel) zeilen.push(`  Zusage: ${s(w.playerId)} von ${w.vonTeamId} zu ${w.zuTeamId}, ${c(w.betrag)}`);
    }

    // Angebote zwischen Klubs: jeder neue Stand, mit Grund und Mitbietern.
    for (const a of ss.angebote ?? []) {
      if (!this.neu(`angebot|${a.id}`, [a.status, a.grund, a.betrag, a.gegenBetrag])) continue;
      zeilen.push(
        `Angebot ${a.status}${a.grund ? ` (Grund: ${a.grund})` : ""}: ${a.kaeuferTeamId} fuer ${s(a.playerId)} (${a.verkaeuferTeamId}), ${c(a.betrag)}${a.gegenBetrag ? `, Gegenforderung ${c(a.gegenBetrag)}` : ""}${a.verhandlungMitbieter ? `, ${a.verhandlungMitbieter} Mitbieter` : ""}${a.rueckkaufVertragId ? ", ueber Rueckkaufrecht" : ""}`,
      );
    }
    for (const n of ss.kiNachfassen ?? []) {
      if (this.neu(`nach|${n.id}`, [n.art, n.abschnitt])) zeilen.push(`Nachlegen (${n.art ?? "?"}): ${n.kaeuferTeamId} fuer ${s(n.playerId)} nach Absage (Grund: ${n.grund ?? "-"}), Gebot war ${c(n.gebot)}`);
    }

    // Klub-Wochen.
    for (const a of ss.klubHandel?.abmachungen ?? []) {
      if (this.neu(`abmachung|${a.id}`, a.status)) zeilen.push(`Klub-Abmachung ${a.art} (${a.status}): ${a.geberTeamId} und ${a.nehmerTeamId}${a.playerId ? `, ${s(a.playerId)}` : ""}`);
    }
    for (const a of ss.klubHandel?.anrufe ?? []) {
      if (this.neu(`anruf|${a.id}`, a.status)) zeilen.push(`Klub-Anruf ${a.status}: ${a.vonTeamId} bei ${a.anTeamId}`);
    }

    for (const k of ss.klauselVertraege ?? []) {
      if (k.art === "rueckkauf" && this.neu(`klausel|${k.id}`, [k.erledigt, k.bisSaisonNr])) zeilen.push(`Rueckkaufrecht ${k.erledigt ? "erledigt" : "steht"}: ${k.empfaengerTeamId} darf ${s(k.playerId)} von ${k.zahlerTeamId} holen (${c(k.betrag)})`);
    }
    for (const v of ss.vorvertraege ?? []) {
      if (this.neu(`vorvertrag|${v.id}`, v.status)) zeilen.push(`Vorvertrag ${v.status}: ${s(v.playerId)}${v.kaeuferTeamId ? ` zu ${v.kaeuferTeamId}` : ""}`);
    }
    // Der Grund einer Ablehnung steht nicht im Spielstand (`AiDissolutionDecision.reason` wird nicht gespeichert).
    for (const d of ss.contractDissolutions ?? []) {
      if (this.neu(`aufloesung|${d.seasonId}|${d.teamId}|${d.playerId}|${d.decidedAt}`, d.decision)) zeilen.push(`Vertragsaufloesung ${d.decision === "declined" ? "abgelehnt" : "angenommen"}: ${d.teamId}, ${s(d.playerId)}, Erloes ${c(d.salePrice)}, erlassene Abfindung ${c(d.waivedBuyout)}`);
    }
    for (const [teamId, bahnen] of Object.entries((ss.winterpause?.teams ?? {}) as Obj)) {
      for (const z of bahnen as Obj[]) {
        if (this.neu(`winter|${ss.winterpause.seasonId}|${teamId}|${z.playerId}|${z.art}`, z)) zeilen.push(`Winterpause ${teamId}: ${s(z.playerId)} (${z.art}) ${Object.entries(z.wochen ?? {}).map(([w, t]) => `W${w} ${t}`).join(", ")}`);
      }
    }
    for (const e of g.transferHistory as unknown as Obj[]) {
      if (this.neu(`transfer|${e.id}`, 1)) zeilen.push(`Transfer ${e.source} ${e.transferType}: ${s(e.playerId)} ${e.fromTeamId ?? "-"} → ${e.toTeamId ?? e.zielKlubId ?? "-"}, ${c(e.fee)}`);
    }
  }

  /** Markdown der Saison; danach beginnt ein leeres Protokoll. `nie` = Funktionen mit Zaehler 0. */
  schliesseSaison(saison: number, nie: string[]): string {
    const teile = [
      `# Protokoll Saison ${saison}`,
      "",
      ...(nie.length ? [`> **WARNUNG: ${nie.length} Funktionen kamen in dieser Saison NIE vor:** ${nie.join("; ")}`, ""] : []),
      "| Abschnitt | Dauer (s) | Speicher (MB) | Ereignisse |",
      "|---|---|---|---|",
      ...this.abschnitte.map((a) => `| ${a.titel} | ${a.sek} | ${a.speicherMb} | ${a.zeilen.length} |`),
      "",
      ...this.abschnitte.flatMap((a) => [`## ${a.titel}`, ...(a.zeilen.length ? a.zeilen.map((z) => (z.startsWith("  ") ? `  - ${z.trim()}` : `- ${z}`)) : ["(nichts)"]), ""]),
    ];
    this.abschnitte = [];
    return teile.join("\n");
  }
}
