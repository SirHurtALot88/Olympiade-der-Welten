/**
 * Was der Reiter „Vergleich“ je Spieler braucht, aus Profildaten und Spielstand zusammengetragen. REINE ANZEIGE.
 *
 * SCOUTING: Es geht nur hinein, was der Betrachter auch in den anderen Ansichten sieht. Fremde Werte sind Spannen (`data.scoutSpannen`)
 * oder die groben Nebel-Bereiche; laufendes Gehalt und Moral fremder Spieler kommen gar nicht vor. Die „Forderung“ eines fremden Spielers
 * ist das marktübliche Gehalt zur SICHTBAREN Marktwert-Spanne (Gehaltsleiter der Liga), nie seine echte Forderung oder sein echtes Gehalt.
 */
import { gehaltsLeiterWert } from "@/lib/contracts/gehalts-lage";
import { gehaltsLeiterFuer } from "@/lib/contracts/gehalts-lage-spielstand";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { eignungVon, NETZ_GRUPPEN, type NetzGruppeId } from "@/lib/foundation/disziplin-netz-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { baueLeistungStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import { bereichAusText, genau, type Bereich, type DisziplinLage } from "@/lib/foundation/spielerprofil-vergleich-modell";
import { vertragsLageFaktor } from "@/lib/market/abloese-modell";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";

export type Seite = "a" | "b" | "c";

/** Disziplinen in der Reihenfolge des Mockups: nach Bereich (Speed, Mental, Social, Power). */
const ACHSEN_FOLGE: readonly AchseId[] = ["spe", "men", "soc", "pow"];

export type Disziplin = DisziplinLage & { name: string; achse: AchseId };

export type VergleichSpieler = {
  seite: Seite;
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  name: string;
  kurz: string;
  /** Spieler des eigenen Teams (alles genau, Gehalt und Moral sichtbar). */
  eigen: boolean;
  vereinslos: boolean;
  verletzt: boolean;
  eignung: (disziplinId: string) => Bereich | null;
  staerke: Bereich | null;
  potenzial: Bereich | null;
  marktwert: Bereich | null;
  /** Eigener: sein Gehalt. Fremder: marktüblich zu seinem Marktwert. */
  gehalt: Bereich | null;
  abloese: { bereich: Bereich; wort: "schon bei uns" | "vereinslos" | "ablösefrei" | null } | null;
  vertragsEnde: number | null;
  moral: number | null;
  charakter: string | null;
  leistung: { pp: number; einsaetze: number; schnitt: number | null } | null;
};

export const kurzName = (name: string) => (name.length > 9 ? (name.split(" ")[0] ?? name) : name);

/** Die 20 Disziplinen mit Plätzen und unseren Kaderwerten (Verletzte zählen nicht, wie in der Kaderstärke). */
export function baueDisziplinen(gameState: GameState, teamId: string): Disziplin[] {
  const verletzt = new Set((gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderIds = gameState.rosters.filter((r) => r.teamId === teamId && !verletzt.has(r.playerId)).map((r) => r.playerId);
  const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
  const liste = gameState.disciplines.map((d) => ({
    id: d.id,
    name: d.name,
    achse: achseVonKategorie(d.category),
    plaetze: plaetze.get(d.id) ?? d.playerCount ?? 0,
    kader: kaderIds.flatMap((playerId) => {
      const spieler = spielerVon.get(playerId);
      const wert = spieler ? eignungVon(spieler, d.id) : null;
      return wert == null ? [] : [{ playerId, wert }];
    }),
  }));
  return liste.sort((a, b) => ACHSEN_FOLGE.indexOf(a.achse) - ACHSEN_FOLGE.indexOf(b.achse));
}

/** Setzt die Werte der verglichenen eigenen Spieler auf die des Profils (dieselbe Zahl wie in den anderen Reitern). */
export function mitProfilWerten(disziplinen: readonly Disziplin[], spieler: readonly VergleichSpieler[]): Disziplin[] {
  const eigene = spieler.filter((s) => s.eigen);
  if (eigene.length === 0) return [...disziplinen];
  return disziplinen.map((d) => ({
    ...d,
    kader: d.kader.map((k) => {
      const s = eigene.find((x) => x.data.playerId === k.playerId);
      const wert = s?.eignung(d.id);
      return wert ? { ...k, wert: wert.von } : k;
    }),
  }));
}

function eignungen(data: PlayerDetailDrawerData, modell: SpielerprofilModell): (id: string) => Bereich | null {
  const zeilen = new Map(data.disciplineValues.map((z) => [z.id, z.value] as const));
  return (id) => {
    const spanne = modell.spannen?.disziplinen[id];
    if (spanne) return { von: spanne.von, bis: spanne.bis };
    const wert = zeilen.get(id);
    if (wert == null || !Number.isFinite(wert)) return null;
    return modell.nebel && modell.nebelBreite > 0 ? nebelKorb(wert, modell.nebelBreite) : genau(wert);
  };
}

export function baueVergleichSpieler(seite: Seite, data: PlayerDetailDrawerData, modell: SpielerprofilModell, betrachterTeamId: string | null): VergleichSpieler {
  const gameState = modell.gameState;
  const eigen = Boolean(data.teamId && data.teamId === betrachterTeamId);
  const vereinslos = !data.teamId;
  const ovr = data.ovr != null && data.ovr > 0 ? data.ovr : null;
  const staerkeSpanne = modell.spannen?.staerke;
  const staerkeWert = modell.nebel ? ovr : modell.staerkePotenzial.staerke;
  const staerke = staerkeSpanne
    ? { von: staerkeSpanne.von, bis: staerkeSpanne.bis }
    : staerkeWert == null
      ? null
      : modell.nebel && modell.nebelBreite > 0
        ? nebelKorb(staerkeWert, modell.nebelBreite)
        : genau(staerkeWert);
  const potenzialSpanne = modell.spannen?.potenzial;
  const potenzialWert = modell.nebel ? null : modell.staerkePotenzial.potenzial;
  const potenzial = potenzialSpanne ? { von: potenzialSpanne.von, bis: potenzialSpanne.bis } : potenzialWert == null ? null : genau(potenzialWert);
  const spanne = data.marktwertSpanne;
  const marktwert = spanne && !spanne.exakt ? { von: spanne.von, bis: spanne.bis } : data.marketValue == null ? null : genau(data.marketValue);

  let gehalt: Bereich | null = null;
  if (data.gehaltSpanne) {
    gehalt = { von: data.gehaltSpanne.von, bis: data.gehaltSpanne.bis };
  } else if (eigen) {
    gehalt = data.salary == null ? null : genau(data.salary);
  } else if (gameState && marktwert) {
    const leiter = gehaltsLeiterFuer(gameState);
    const bis = gehaltsLeiterWert(leiter, marktwert.bis);
    if (bis > 0) gehalt = { von: gehaltsLeiterWert(leiter, marktwert.von), bis };
  }

  const eintrag = gameState?.rosters.find((r) => r.playerId === data.playerId) ?? null;
  let abloese: VergleichSpieler["abloese"] = null;
  if (eigen) abloese = { bereich: genau(0), wort: "schon bei uns" };
  else if (vereinslos) abloese = { bereich: genau(0), wort: "vereinslos" };
  else if (marktwert) {
    if (gameState && eintrag && nurNochAbloesefrei(gameState, eintrag)) abloese = { bereich: genau(0), wort: "ablösefrei" };
    else {
      const faktor = gameState && eintrag ? vertragsLageFaktor(gameState, eintrag) : 1;
      abloese = { bereich: { von: marktwert.von * faktor, bis: marktwert.bis * faktor }, wort: null };
    }
  }

  let leistung: VergleichSpieler["leistung"] = null;
  if (data.ausland?.saison) {
    const { pp, einsaetze } = data.ausland.saison;
    leistung = { pp, einsaetze, schnitt: einsaetze > 0 ? pp / einsaetze : null };
  } else if (gameState) {
    const kategorie = new Map(data.disciplineValues.map((z) => [z.id, z.category] as const));
    const l = baueLeistungStart(gameState, data.playerId, (id) => achseVonKategorie(kategorie.get(id)));
    leistung = l ? { pp: l.pp, einsaetze: l.einsaetze, schnitt: l.schnitt } : null;
  }

  return {
    seite,
    data,
    modell,
    name: data.name,
    kurz: kurzName(data.name),
    eigen,
    vereinslos,
    verletzt: modell.verletzung.verletzt,
    eignung: eignungen(data, modell),
    staerke,
    potenzial,
    marktwert,
    gehalt,
    abloese,
    vertragsEnde: vertragsEndSaisonFuerSpieler(gameState, data.playerId, data.teamId),
    moral: eigen ? (modell.form?.moral ?? data.morale?.morale ?? null) : null,
    charakter: modell.charakter?.begriff ?? null,
    leistung,
  };
}

/** Eckwerte des Netzes: je Gruppe der Schnitt der Disziplinen, als Bereich; `null`, wenn eine Disziplin ganz unbekannt ist. */
export function eckenWerte(s: VergleichSpieler): Array<{ id: NetzGruppeId; name: string; wert: Bereich | null }> {
  return NETZ_GRUPPEN.map((gruppe) => {
    const werte = gruppe.disziplinen.map((id) => s.eignung(id));
    if (werte.some((w) => !w)) return { id: gruppe.id, name: gruppe.name, wert: null };
    const bekannt = werte as Bereich[];
    return {
      id: gruppe.id,
      name: gruppe.name,
      wert: { von: bekannt.reduce((a, w) => a + w.von, 0) / bekannt.length, bis: bekannt.reduce((a, w) => a + w.bis, 0) / bekannt.length },
    };
  });
}

/** Ein Attribut, wie der Betrachter es kennt: Zahl, Bereich oder gar nicht. */
export function attributVon(s: VergleichSpieler, key: string) {
  const zeile = s.data.attributeStats.find((z) => z.key === key);
  const bereich: Bereich | null = zeile?.value != null ? genau(zeile.value) : bereichAusText(zeile?.rangeLabel);
  return { zeile, bereich };
}
