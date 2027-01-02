/**
 * ANZEIGE DES FOLGESCHADENS (rein): was eine Verletzung gekostet hat, was zurueckkommt und was bleibt. Zahlen sieht nur der eigene Klub
 * (Fremde sehen die Diagnose in der Verletzungsliste, nicht die Punkte). Postfach und Akte lesen dieselbe Funktion (gezeigt = gebucht).
 */
import type { GameState, PlayerGeneratorAttributeName, VerletzungsSchadenRecord } from "@/lib/data/olyDataTypes";
import { verletzungsSchadenAktivFuer } from "@/lib/resolve/verletzungs-schaden";
import { spieltageText } from "@/lib/verletzung/verletzungs-anzeige";
import { ARTEN, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { restAbzug } from "@/lib/verletzung/verletzungs-schaden";
import { SCHWERE_NAME } from "@/lib/verletzung/verletzungs-tabelle";

export type SchadenAttribut = { attribut: PlayerGeneratorAttributeName; name: string; verloren: number; kommtZurueck: number; bleibt: number; heute: number };

export type SchadenAnsicht = {
  id: string;
  seit: VerletzungsSchadenRecord["seit"];
  fertig: VerletzungsSchadenRecord["fertig"];
  titel: string;
  schwereName: string;
  attribute: SchadenAttribut[];
  verloren: number;
  kommtZurueck: number;
  bleibt: number;
  heute: number;
  /** „Kommt ab der Rückkehr über 2 Spieltage zurück“, „Noch 1 Spieltag Erholung“ oder „Erholung abgeschlossen“. */
  stand: string;
  /** Satz zum Potenzial (Stempel `potenzialSchaden`), sonst `null`. Ohne Zahl: das Potenzial selbst bleibt verdeckt. */
  potenzial: string | null;
};

const rund = (w: number) => Math.round(w * 10) / 10;
export const punkteZahl = (w: number) => w.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const summe = (liste: readonly SchadenAttribut[], feld: "verloren" | "kommtZurueck" | "bleibt" | "heute") => rund(liste.reduce((s, a) => s + a[feld], 0));

export function schadenAnsichtVon(eintrag: VerletzungsSchadenRecord): SchadenAnsicht {
  const gesenkt = Object.keys(eintrag.imPotenzial ?? {}) as PlayerGeneratorAttributeName[];
  const heute = restAbzug(eintrag, eintrag.schritt);
  const ende = restAbzug(eintrag, eintrag.dauer);
  const attribute = (Object.entries(eintrag.verlust) as Array<[PlayerGeneratorAttributeName, number]>).map(([attribut, verloren]) => ({
    attribut,
    name: gross(attribut),
    verloren: rund(verloren),
    kommtZurueck: rund(verloren - (ende[attribut] ?? 0)),
    bleibt: rund(ende[attribut] ?? 0),
    heute: rund(heute[attribut] ?? 0),
  }));
  const offen = eintrag.dauer - eintrag.schritt;
  return {
    id: eintrag.id,
    seit: eintrag.seit,
    fertig: eintrag.fertig,
    titel: eintrag.diagnose ?? ARTEN[eintrag.art as VerletzungsArt]?.name ?? "Verletzung",
    schwereName: SCHWERE_NAME[eintrag.schwere],
    attribute,
    potenzial: gesenkt.length ? `Auch das Potenzial ist dauerhaft gesunken (${gesenkt.map(gross).join(", ")}).` : null,
    verloren: summe(attribute, "verloren"),
    kommtZurueck: summe(attribute, "kommtZurueck"),
    bleibt: summe(attribute, "bleibt"),
    heute: summe(attribute, "heute"),
    stand: eintrag.fertig
      ? "Erholung abgeschlossen"
      : eintrag.schritt === 0
        ? `Erholung nach der Rückkehr über ${spieltageText(eintrag.dauer)}`
        : `Noch ${spieltageText(offen)} Erholung`,
  };
}

/**
 * Klartext je Attribut: „32 → 19, erholt sich auf 25“. `wert` ist der heutige, schon gesenkte Wert. Ist nichts mehr offen,
 * bleibt es beim heutigen Wert. `null`, wenn an diesem Attribut kein Abzug steht.
 */
export function attributSchadenText(schaeden: readonly SchadenAnsicht[], attribut: string, wert: number | null): string | null {
  const zeilen = schaeden.flatMap((s) => s.attribute.filter((a) => a.attribut === attribut));
  const heute = zeilen.reduce((s, a) => s + a.heute, 0);
  if (wert == null || heute <= 0) return null;
  const ganz = (w: number) => Math.round(w).toLocaleString("de-DE");
  const ziel = ganz(wert + heute - zeilen.reduce((s, a) => s + a.bleibt, 0));
  const pfeil = `${ganz(wert + heute)} → ${ganz(wert)}`;
  return ziel === ganz(wert) ? `${pfeil}, bleibt so` : `${pfeil}, erholt sich auf ${ziel}`;
}

/** Alle Folgeschaeden eines Spielers des eigenen Klubs, juengster zuerst; leer fuer Fremde oder ohne Regel. */
export function verletzungsSchaedenFuer(gameState: GameState | null | undefined, playerId: string, viewerTeamId: string | null | undefined): SchadenAnsicht[] {
  if (!gameState || !viewerTeamId || !verletzungsSchadenAktivFuer(gameState)) return [];
  if (!gameState.rosters.some((r) => r.playerId === playerId && r.teamId === viewerTeamId)) return [];
  const eintraege = gameState.players.find((p) => p.id === playerId)?.verletzungsSchaeden ?? [];
  return eintraege.map(schadenAnsichtVon).reverse();
}

/** Zeile je Attribut: „Speed −18,2 (kommt 12,1 zurück, bleibt 6,1)“. */
export function schadenZeilen(a: SchadenAnsicht): string {
  return a.attribute.map((z) => `${z.name} −${punkteZahl(z.verloren)}`).join(" · ");
}

/** Was sonst noch am Potenzial haengt (Stempel `potenzialSchaden`): ausgeheilte Leiden und das seltene Daran-Wachsen. Nur der eigene Klub, ohne Zahlen. */
export function potenzialSaetzeFuer(gameState: GameState | null | undefined, playerId: string, viewerTeamId: string | null | undefined): string[] {
  if (!gameState || !viewerTeamId) return [];
  if (!gameState.rosters.some((r) => r.playerId === playerId && r.teamId === viewerTeamId)) return [];
  const zeilen = gameState.playerPotential?.find((r) => r.playerId === playerId)?.potenzialSchaeden ?? [];
  return zeilen.flatMap((z) => {
    if (z.quelle === "gewachsen") return [`An „${z.anlass}“ mental gewachsen: Das Potenzial ist gestiegen.`];
    if (z.quelle === "leiden" && z.geheilt) return [`„${z.anlass}“ ist ausgeheilt. Das meiste Potenzial ist zurück, ein kleiner Rest fehlt.`];
    return [];
  });
}
