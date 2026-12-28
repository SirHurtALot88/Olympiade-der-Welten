/**
 * VERSPROCHENE EINSAETZE (Chris 22.12.): EINE Sicht auf alle offenen Einsatz-Versprechen eines Teams, fuer die Markierung in der Einsatzliste.
 * Zwei Quellen, gleich angezeigt:
 *  - Zusage aus einem Ereignis-Brief (`ereignisBuch.eintraege[].zusage`, Stempel `ereignisse`; abgerechnet in lib/ereignisse/takt.ts),
 *  - Kaderrolle aus dem Spielergespraech beim Wechsel (`rosters[].rollenVersprechen`, Stempel `verhandlungSpieler`; wirkt ueber die Einsaetze-Forderung auf die Moral).
 * Dazu die Kabinen-Zusagen „nicht mit …“ bzw. „gemeinsam mit …“ in einer Disziplin (M6) an beiden Spielern.
 * Reine Anzeige: gezaehlt wird genau wie beim Buchen (Brief: `zusage.stand`; Rolle: Saison-Einsaetze wie in der Moral-Rechnung). Erfuellt oder abgelaufen = weg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege } from "@/lib/ereignisse/buch";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { rollenIndex, rollenInfo, rollenNameFuer } from "@/lib/market/kaderrolle";
import { rollenSoll, ruhtGerade } from "@/lib/morale/wort-zaehlt";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { rollenZusageWirkt } from "@/lib/resolve/vertrags-punkte";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";

export type EinsatzVersprechen = {
  quelle: "brief" | "kaderrolle";
  playerId: string;
  /** Noch fehlende Einsaetze (immer > 0). */
  offen: number;
  geschafft: number;
  ziel: number;
  /** Letzter Spieltag (1-basiert), an dem noch gezaehlt wird. */
  bisSpieltag: number;
  /** false: selbst mit jedem moeglichen Einsatz bis `bisSpieltag` nicht mehr ganz zu schaffen. */
  erreichbar: boolean;
  /** Woher das Versprechen stammt (Anzeige im Hover). */
  herkunft: string;
  /** Kein Einsatz-Versprechen (Kabinen-Zusage „getrennt“): dieser Satz steht statt „noch x Einsätze“, ohne Zaehlstand. */
  satz?: string;
};

const einsaetzeWort = (n: number) => (n === 1 ? "Einsatz" : "Einsätze");

export function versprechenSatz(v: EinsatzVersprechen): string {
  if (v.satz) return v.satz;
  return `Versprochen: noch ${v.offen} ${einsaetzeWort(v.offen)} bis Spieltag ${v.bisSpieltag}`;
}

/** Ein Hover-Text fuer alle offenen Versprechen eines Spielers (das dringendste zuerst). */
export function versprechenHover(liste: EinsatzVersprechen[]): string {
  return liste
    .map((v) => v.satz ? `${v.satz} (${v.herkunft}).` : `${versprechenSatz(v)} (${v.herkunft}, ${v.geschafft} von ${v.ziel}${v.erreichbar ? "" : ", nicht mehr ganz zu schaffen"}).`)
    .join(" ");
}

/** Offene Versprechen je Spieler-Id des Teams; Listen sind nach Dringlichkeit sortiert. */
export function einsatzVersprechenFuer(gameState: GameState, teamId: string): Map<string, EinsatzVersprechen[]> {
  const aus = new Map<string, EinsatzVersprechen[]>();
  const merke = (v: EinsatzVersprechen) => aus.set(v.playerId, [...(aus.get(v.playerId) ?? []), v]);
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const imKader = new Set(kader.map((r) => r.playerId));

  if (ereignisseAktivFuer(gameState)) {
    const saison = aktuelleSaisonId(gameState);
    const heute = aktuellerSpieltag(gameState);
    for (const eintrag of ereignisEintraege(gameState)) {
      const z = eintrag.zusage;
      if (z?.kabine?.art === "getrennt" && z.status === "offen" && eintrag.teamId === teamId && eintrag.seasonId === saison && heute <= z.bisSpieltag) {
        const paar = [z.spielerId, z.kabine.partnerId];
        for (const [ich, anderer] of [paar, [...paar].reverse()]) {
          if (!imKader.has(ich!) || !imKader.has(anderer!)) continue;
          const name = gameState.players.find((p) => p.id === anderer)?.name ?? anderer;
          merke({ quelle: "brief", playerId: ich!, offen: 1, geschafft: 0, ziel: 1, bisSpieltag: z.bisSpieltag, erreichbar: true, herkunft: `Zusage aus „${eintrag.titel}“`, satz: `Zugesagt: bis Spieltag ${z.bisSpieltag} nicht in derselben Disziplin wie ${name}` });
        }
        continue;
      }
      if (z?.kabine?.art === "zusammen" && z.status === "offen" && eintrag.teamId === teamId && eintrag.seasonId === saison && heute <= z.bisSpieltag) {
        const paar = [z.spielerId, z.kabine.partnerId];
        const offen = z.einsaetze - z.stand;
        for (const [ich, anderer] of [paar, [...paar].reverse()]) {
          if (offen <= 0 || !imKader.has(ich!) || !imKader.has(anderer!)) continue;
          const name = gameState.players.find((p) => p.id === anderer)?.name ?? anderer;
          merke({ quelle: "brief", playerId: ich!, offen, geschafft: z.stand, ziel: z.einsaetze, bisSpieltag: z.bisSpieltag, erreichbar: offen <= z.bisSpieltag - heute + 1, herkunft: `Zusage aus „${eintrag.titel}“`, satz: `Zugesagt: bis Spieltag ${z.bisSpieltag} noch ${offen}× in derselben Disziplin wie ${name}` });
        }
        continue;
      }
      // „Schonen“ ist eine Zusage, NICHT aufzustellen: die bekommt keine Einsatz-Marke.
      if (!z || z.bedingung === "pause" || eintrag.teamId !== teamId || eintrag.seasonId !== saison || z.status !== "offen") continue;
      const offen = z.einsaetze - z.stand;
      if (offen <= 0 || heute > z.bisSpieltag || !imKader.has(z.spielerId)) continue;
      merke({
        quelle: "brief",
        playerId: z.spielerId,
        offen,
        geschafft: z.stand,
        ziel: z.einsaetze,
        bisSpieltag: z.bisSpieltag,
        // Ein Spieler steht je Spieltag nur in einer Disziplin.
        erreichbar: offen <= z.bisSpieltag - heute + 1,
        herkunft: z.art ? "Versprechen aus der Ansprache" : `Zusage aus „${eintrag.titel}“`,
      });
    }
  }

  if (rollenZusageWirkt(gameState)) {
    const spieltage = resolveSeasonTotalMatchdays(gameState);
    const gewertet = Math.min(spieltage, (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length);
    for (const eintrag of kader) {
      const zusage = eintrag.rollenVersprechen;
      // Ein Rollen-Versprechen aus der Ansprache steht schon oben als Zusage mit Frist (M8): nicht doppelt zeigen.
      if (!zusage || ereignisEintraege(gameState).some((e) => e.teamId === teamId && e.zusage?.art === "rolle" && e.zusage.status === "offen" && e.zusage.spielerId === eintrag.playerId)) continue;
      // WORT_ZAEHLT: kleine Vertragsrollen bekommen keine Marke (sonst truege sie jeder), Verletzte und Gesperrte auch nicht.
      if (zusage.vertrag && rollenIndex(zusage.rolle) > rollenIndex("stamm")) continue;
      if (ruhtGerade(gameState, teamId, eintrag.playerId)) continue;
      const ziel = rollenSoll(gameState, zusage, spieltage);
      const geschafft = buildPlayerSeasonPerformance(gameState, eintrag.playerId)?.appearances ?? 0;
      if (geschafft >= ziel || gewertet >= spieltage) continue;
      const geschlecht = gameState.players.find((p) => p.id === eintrag.playerId)?.gender;
      merke({
        quelle: "kaderrolle",
        playerId: eintrag.playerId,
        offen: ziel - geschafft,
        geschafft,
        ziel,
        bisSpieltag: spieltage,
        erreichbar: geschafft + (spieltage - gewertet) >= ziel,
        herkunft: `${zusage.vertrag ? "laut Vertrag" : "beim Wechsel als"} ${rollenNameFuer(rollenInfo(zusage.rolle).name, geschlecht)}${zusage.vertrag ? "" : " zugesagt"}`,
      });
    }
  }

  for (const liste of aus.values()) liste.sort((a, b) => a.bisSpieltag - b.bisSpieltag || b.offen - a.offen);
  return aus;
}
