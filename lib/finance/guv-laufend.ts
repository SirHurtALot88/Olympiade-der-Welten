/**
 * LAUFENDE POSTEN DER GuV (Chris, 2.1.: „alle Einnahmen und Ausgaben erwarte ich dort in den Finanzen abgebildet“).
 *
 * Die GuV führte bisher Sponsor, Gehalt, Gebäude, Apron usw.; Reisen, Strafen, Zinsen, Boni, Klubzahlungen u. a. standen nur im Kontoauszug. Der Geldfluss
 * zählte sie dazu, die GuV-Prognose nicht — zwei Zahlen für dieselbe Saison. Hier entstehen sie einmal als GuV-Posten, aus denselben Zeilen wie der
 * Kontoauszug, Einnahmen und Ausgaben immer GETRENNT (kein Posten verrechnet Plus mit Minus). Nur Anzeige: gebucht wird nichts.
 *
 * Nicht hier: Transfers, Handgeld, Bauten (Investitionen), Kredit-Aufnahme, -Tilgung, -Rückfluss und Vorschuss (Finanzierung) — beides steht im Geldfluss
 * in eigenen Blöcken.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { abfindungsRatenDerSaison } from "@/lib/finance/abfindungs-raten";
import { boniZahlungBisSaisonende } from "@/lib/finance/einsatz-boni-offen";
import { buildKontoauszuege, type KontoauszugArt } from "@/lib/finance/kontoauszug";
import type { SeasonGuvLaufendKey, SeasonGuvPosten } from "@/lib/finance/season-end-guv";

const r2 = (v: number) => Math.round(v * 100) / 100;

type Gruppe = { arten: KontoauszugArt[]; ein?: [SeasonGuvLaufendKey, string]; aus?: [SeasonGuvLaufendKey, string] };

const GRUPPEN: Gruppe[] = [
  { arten: ["reisekosten"], aus: ["reisekosten", "Auswärtsfahrten"] },
  { arten: ["reisetopf"], ein: ["reisetopf", "Reisetopf der Liga"] },
  { arten: ["strafe_karte"], aus: ["strafen", "Geldstrafen für Karten"] },
  { arten: ["strafe_einbehalt"], ein: ["strafen_einbehalt", "Strafen vom Gehalt einbehalten"] },
  { arten: ["strafen_topf"], ein: ["strafen_topf", "Strafen-Topf der Liga"] },
  { arten: ["leiden_behandlung_spieltag"], aus: ["leiden", "Behandlung von Leiden"] },
  { arten: ["strafzins_spieltag"], aus: ["strafzinsen", "Strafzinsen aufs Minus"] },
  { arten: ["guthabenzins_spieltag"], ein: ["guthabenzinsen", "Guthabenzinsen"] },
  { arten: ["scouting_auftrag_spieltag"], aus: ["scouting", "Scouting-Aufträge"] },
  { arten: ["einsatz_bonus"], ein: ["boni_ein", "Einsatz-Boni erhalten"], aus: ["boni_aus", "Einsatz-Boni gezahlt"] },
  { arten: ["einsatz_praemie"], ein: ["praemien_ein", "Einsatzprämien erhalten"], aus: ["praemien_aus", "Einsatzprämien gezahlt"] },
  { arten: ["gehalt_zuschuss"], ein: ["zuschuss_ein", "Gehaltszuschuss erhalten"], aus: ["zuschuss_aus", "Gehaltszuschuss gezahlt"] },
  { arten: ["abfindung_rate_spieltag"], aus: ["abfindungen", "Raten für aufgelöste Verträge"] },
  { arten: ["klubgespraech_geld"], ein: ["klub_ein", "Klubgespräche: erhalten"], aus: ["klub_aus", "Klubgespräche: gezahlt"] },
  { arten: ["leihe_geld"], ein: ["leihe_ein", "Leihen: erhalten"], aus: ["leihe_aus", "Leihen: gezahlt"] },
  { arten: ["freundschaftsspiel"], ein: ["freundschaft", "Freundschaftsspiele"] },
  { arten: ["vorstand_praemien"], ein: ["vorstandspraemien", "Sieg- und Treueprämien"] },
  { arten: ["notfall_kasse"], ein: ["notfall", "Notfall-Kasse"] },
];

/** Ereignis-Briefe und Marketing-Aktionen aus dem Ereignisbuch (dieselbe Quelle wie `ereignisKasseJeTeam`), getrennt nach Vorzeichen. */
function ereignisPosten(gameState: GameState, teamId: string): SeasonGuvPosten[] {
  const summen = new Map<SeasonGuvLaufendKey, { label: string; betrag: number; anzahl: number }>();
  const lege = (key: SeasonGuvLaufendKey, label: string, betrag: number) => {
    const s = summen.get(key) ?? summen.set(key, { label, betrag: 0, anzahl: 0 }).get(key)!;
    s.betrag = r2(s.betrag + betrag);
    s.anzahl += 1;
  };
  for (const e of ereignisEintraege(gameState)) {
    if (e.teamId !== teamId || e.seasonId !== gameState.season.id) continue;
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art !== "kasse") continue;
      const betrag = r2(-f.betrag);
      if (betrag === 0) continue;
      if (e.katalogNr === "MA-sponsorenabend") lege("sponsorenabend", "Sponsorenabend", betrag);
      else if (e.katalogNr?.startsWith("MA-")) lege(betrag > 0 ? "aktionen_ein" : "aktionen_aus", betrag > 0 ? "Marketing-Aktionen: Einnahmen" : "Marketing-Aktionen: Ausgaben", betrag);
      else lege(betrag > 0 ? "ereignisse" : "ereignisse_aus", betrag > 0 ? "Ereignis-Briefe: Einnahmen" : "Ereignis-Briefe: Ausgaben", betrag);
    }
  }
  return [...summen].map(([key, s]) => ({ key, label: s.label, amount: s.betrag, counted: true, note: `${s.anzahl}× gebucht` }));
}

/** Die laufenden GuV-Posten eines Teams für die aktuelle Saison. Offene Boni und Abfindungsraten stehen mit dabei (Höchstbetrag). */
export function laufendeGuvPosten(gameState: GameState, teamId: string, saisonendeGebucht = false): SeasonGuvPosten[] {
  const zeilen = buildKontoauszuege(gameState, gameState.season.id).get(teamId)?.zeilen ?? [];
  const posten: SeasonGuvPosten[] = [...ereignisPosten(gameState, teamId)];
  for (const g of GRUPPEN) {
    const werte = zeilen.filter((z) => g.arten.includes(z.art)).map((z) => z.betrag);
    for (const [seite, vorzeichen] of [[g.ein, 1], [g.aus, -1]] as const) {
      if (!seite) continue;
      // Gibt es nur eine Seite, gehört jede Zeile dazu (Rundung und Rückbuchungen eingeschlossen).
      const eigene = g.ein && g.aus ? werte.filter((w) => Math.sign(w) === vorzeichen) : werte;
      let amount = r2(eigene.reduce((s, w) => s + w, 0));
      let note = "bisher gebucht";
      if (seite[0] === "abfindungen" && !saisonendeGebucht) {
        const ganz = r2(-abfindungsRatenDerSaison(gameState, teamId));
        if (ganz < 0) {
          amount = ganz;
          note = "ganze Saison";
        }
      }
      if (amount !== 0) posten.push({ key: seite[0], label: seite[1], amount, counted: true, note });
    }
  }
  const offen = saisonendeGebucht ? 0 : boniZahlungBisSaisonende(gameState, teamId);
  if (offen > 0) posten.push({ key: "boni_offen", label: "Offene Einsatz-Boni (höchstens)", amount: r2(-offen), counted: true, note: "noch nicht fällig" });
  return posten;
}
