/**
 * Reiter Sponsoren: eine Liste aller Sponsorentermine und Marketing-Aktionen der Saison eines Teams
 * (Chris, 02.01.: „die Reiter sprechen nicht miteinander“). Nur Anzeige, dieselben Quellen wie die Finanzen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuellerSpieltag, ereignisEintraege } from "@/lib/ereignisse/buch";
import { aktionsLage } from "@/lib/marketing/marketing-aktionen";
import { sponsorTermine } from "@/lib/sponsors/sponsor-topf-termine";

export type TerminAktionZeile = {
  id: string;
  spieltag: number;
  art: "termin" | "aktion";
  name: string;
  /** Geld in C (plus = Einnahme); `null`, solange die Aktion nicht gewählt ist oder bei einer Truhe. */
  betrag: number | null;
  status: "offen" | "erledigt" | "abgesagt";
  hinweis: string | null;
};

const rund = (x: number) => Math.round(x * 100) / 100;

export function termineUndAktionen(gameState: GameState, teamId: string): TerminAktionZeile[] {
  const seasonId = gameState.season.id;
  const zeilen: TerminAktionZeile[] = sponsorTermine(gameState, teamId).map((t) => ({
    id: t.id,
    spieltag: t.nachSpieltag,
    art: "termin",
    name: "Sponsorentermin",
    betrag: t.status === "truhe" ? null : t.status === "abgesagt" ? 0 : rund(t.betrag),
    status: t.status === "offen" ? "offen" : t.status === "abgesagt" ? "abgesagt" : "erledigt",
    hinweis: t.status === "truhe" ? "Eisentruhe" : null,
  }));
  for (const e of ereignisEintraege(gameState)) {
    if (e.teamId !== teamId || e.seasonId !== seasonId || !e.katalogNr?.startsWith("MA-")) continue;
    const geld = (e.antwort?.wirkung ?? []).reduce((s, f) => (f.art === "kasse" ? s - f.betrag : s), 0);
    // Buchungen ohne Geld (z. B. ein Werbetopf-Ausgleich von 0) sind keine Aktion, die man sehen muss.
    if (e.katalogNr === "MA-topf" && Math.abs(geld) < 0.05) continue;
    zeilen.push({ id: e.id, spieltag: e.spieltag, art: "aktion", name: e.titel ?? "Marketing-Aktion", betrag: rund(geld), status: "erledigt", hinweis: null });
  }
  const lage = aktionsLage(gameState, teamId);
  if (lage?.offen) {
    zeilen.push({ id: `aktion-offen-${lage.block}`, spieltag: aktuellerSpieltag(gameState), art: "aktion", name: "Marketing-Aktion wählen", betrag: null, status: "offen", hinweis: `bis Spieltag ${lage.bis}` });
  }
  return zeilen.sort((a, b) => a.spieltag - b.spieltag || a.art.localeCompare(b.art) || a.id.localeCompare(b.id));
}
