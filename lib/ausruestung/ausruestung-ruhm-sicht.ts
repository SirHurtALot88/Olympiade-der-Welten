/**
 * AUSRUESTUNG: SICHT AUF RUHM UND TRUHEN (05.12., Ruhm-Regel 2). EINE Funktion fuer die Seite: alles, was der Reiter „Ruhm und Truhen“ zeigt,
 * kommt von hier, und jede Zahl ist dieselbe, die gebucht wird (`truhenStatus`, `ruhmTage`, `ruhmHerkunft`, `platzierungsGutscheine`).
 * Die Seite rechnet nichts selbst. Gezeigt wird nur das eigene Team (fremde Erwartungsraenge liegen im Scouting-Nebel, nie in der Anzeige).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { DISZIPLIN_LABEL, RUHM_ANTRITT, TRUHEN, TRUHEN_ARTEN } from "@/lib/ausruestung/ausruestung-katalog";
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { punkteJeTeam, platzierungsGutscheine, raengeJeLiga, saisonNummerAusId } from "@/lib/ausruestung/ausruestung-ruhm";
import { truhenChancen, truhenStatus, type AusruestungRegelSicht, type TruhenStatus } from "@/lib/ausruestung/ausruestung-truhen";
import { spieltagNummerFuerId } from "@/lib/ausruestung/ausruestung-verlauf";
import type { RuhmHerkunft, RuhmTag, TruhenArt } from "@/lib/ausruestung/ausruestung-typen";
import { ruhmRegel2Aktiv } from "@/lib/resolve/ruhm-regel";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { berechneErwartungsraenge } from "@/lib/sponsors/sponsor-topf-eingaben";
import { offeneSponsorTermine, truheStattGeldMoeglich } from "@/lib/sponsors/sponsor-topf-termine";

export type RuhmTagZeile = {
  /** `Saison 2 · Spieltag 3`. */
  name: string;
  saison: number | null;
  nr: number | null;
  antritt: number;
  punkte: number;
  favorit: number;
  summe: number;
  tagesbester: boolean;
  chips: Array<{ label: string; kurz: string; art: "s" | "n" | "r"; favorit: boolean }>;
};

export type TruheKarte = {
  art: TruhenArt;
  name: string;
  ruhm: number;
  status: TruhenStatus;
  gutscheine: number;
  /** Anlass des Gutscheins, der als naechster geoeffnet wird (Heldentat, P11); `null` ohne Anlass. */
  anlass: string | null;
  /** Chance je Fund in Prozent. */
  chancen: Array<{ key: "material" | "standard" | "selten" | "episch"; label: string; wert: number }>;
  /** Spieltage bis die Truhe sicher bezahlt ist (nur mit Antritt); `null`, wenn sie schon reicht. */
  spieltageBis: number | null;
};

export type RuhmSicht = {
  regel2: boolean;
  /** Truhen fuer Heldentaten gibt es (nur Spiele mit Saisonkalender). */
  heldentaten: boolean;
  ruhm: number;
  teile: number;
  herkunft: RuhmHerkunft;
  /** Anzahl Spieltage, die in `tage` stehen (seit Regel 2, hoechstens 24). */
  tageAnzahl: number;
  tage: RuhmTagZeile[];
  naechsterSpieltag: number | null;
  karten: TruheKarte[];
  gutscheine: Record<TruhenArt, number>;
  kalender: {
    platz: number | null;
    ligaGroesse: number | null;
    halbzeitIn: number;
    endeIn: number;
    erwartung: number | null;
    plus: number | null;
    ueberfliegerDabei: boolean;
    awardsGebucht: boolean;
    sponsorOffen: number;
    sponsorTruhe: boolean;
  };
};

const CHANCEN_ZEILEN = [
  ["material", "Material"],
  ["standard", "Standard"],
  ["selten", "Selten"],
  ["episch", "Episch"],
] as const;

function chipKurz(e: RuhmTag["seiten"][number]): { kurz: string; art: "s" | "n" | "r" } {
  if (e.ergebnis === "sieg") return { kurz: "S", art: "s" };
  if (e.ergebnis === "remis") return { kurz: "R", art: "r" };
  if (e.ergebnis === "platz") return { kurz: `${e.platz ?? "?"}.`, art: (e.platz ?? 4) <= 1 ? "s" : (e.platz ?? 4) === 2 ? "r" : "n" };
  return { kurz: "N", art: "n" };
}

/** Die Ruhm-Tage eines Teams als Tabellenzeilen. */
export function ruhmTageZeilen(tage: readonly RuhmTag[]): RuhmTagZeile[] {
  return tage.map((t) => ({
    name: `${saisonNummerAusId(t.seasonId) != null ? `Saison ${saisonNummerAusId(t.seasonId)} · ` : ""}${t.nr != null ? `Spieltag ${t.nr}` : "Spieltag"}`,
    saison: saisonNummerAusId(t.seasonId),
    nr: t.nr,
    antritt: t.antritt,
    punkte: t.punkte,
    favorit: t.favorit,
    summe: t.antritt + t.punkte + t.favorit,
    tagesbester: t.tagesbester,
    chips: t.seiten.map((e) => ({ label: DISZIPLIN_LABEL[e.disziplin] ?? e.disziplin, ...chipKurz(e), favorit: e.favorit })),
  }));
}

export function baueRuhmSicht(gameState: GameState, teamId: string, regel: AusruestungRegelSicht, env: Record<string, string | undefined> = process.env): RuhmSicht {
  const team = leseTeam(gameState, teamId);
  const regel2 = ruhmRegel2Aktiv(gameState, null, env);
  const ids = gameState.season.matchdayIds ?? [];
  const gebuchtIds = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId));
  const gebucht = ids.filter((id) => gebuchtIds.has(id)).length;
  const naechster = ids.find((id) => !gebuchtIds.has(id)) ?? null;
  const proTag = RUHM_ANTRITT;
  const karten: TruheKarte[] = TRUHEN_ARTEN.map((art) => {
    const status = truhenStatus(gameState, teamId, art, regel2);
    const c = truhenChancen(art, { ...regel, ruhm2: regel2 });
    return {
      art,
      name: TRUHEN[art].name,
      ruhm: TRUHEN[art].ruhm,
      status,
      gutscheine: team.gutscheine[art],
      anlass: team.gutscheine[art] > 0 ? (team.anlaesse?.find((a) => a.art === art)?.text ?? null) : null,
      chancen: CHANCEN_ZEILEN.map(([key, label]) => ({ key, label, wert: c[key] })),
      spieltageBis: status.ruhmFehlt > 0 && regel2 ? Math.ceil(status.ruhmFehlt / proTag) : null,
    };
  });

  let platz: number | null = null;
  let ligaGroesse: number | null = null;
  let erwartung: number | null = null;
  let plus: number | null = null;
  let dabei = false;
  try {
    const raenge = raengeJeLiga(gameState, punkteJeTeam(gameState));
    const meins = raenge.get(teamId);
    if (meins) {
      platz = meins.rang;
      ligaGroesse = [...raenge.values()].filter((r) => r.liga === meins.liga).length;
      const erw = berechneErwartungsraenge(gameState);
      erwartung = erw[teamId] ?? null;
      plus = erwartung != null ? Math.round((erwartung - meins.rang) * 10) / 10 : null;
      dabei = platzierungsGutscheine(gameState, erw).some((g) => g.teamId === teamId && g.grund === "ueberflieger");
    }
  } catch {
    // Ohne Tabelle oder Erwartung zeigt die Seite keinen Stand, nie einen falschen.
  }
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  return {
    regel2,
    heldentaten: kalenderFuer(gameState) != null,
    ruhm: team.ruhm,
    teile: team.teile,
    herkunft: team.ruhmHerkunft ?? { antritt: 0, punkte: 0, favorit: 0 },
    tageAnzahl: (team.ruhmTage ?? []).length,
    tage: ruhmTageZeilen(team.ruhmTage ?? []),
    naechsterSpieltag: naechster ? spieltagNummerFuerId(ids, naechster) : null,
    karten,
    gutscheine: team.gutscheine,
    kalender: {
      platz,
      ligaGroesse,
      halbzeitIn: Math.max(0, Math.floor(ids.length / 2) - gebucht),
      endeIn: Math.max(0, ids.length - gebucht),
      erwartung,
      plus,
      ueberfliegerDabei: dabei,
      awardsGebucht: gameState.seasonState.awardsVergabe?.seasonId === seasonId,
      sponsorOffen: offeneSponsorTermine(gameState, teamId).length,
      sponsorTruhe: truheStattGeldMoeglich(gameState),
    },
  };
}
