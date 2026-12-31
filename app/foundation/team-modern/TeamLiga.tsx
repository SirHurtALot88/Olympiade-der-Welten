"use client";

/**
 * LIGA-UEBERSICHT „Alle Teams" (29.11., Mockup teams-modern-24-11.html Ansicht `liga`, Bilder 10/11): beide Ligen mit je 16 Teams
 * auf einem Bildschirm, ein Klick auf eine Spalte sortiert beide Ligen, ein Klick auf ein Team oeffnet es. Rang 1 ist der beste:
 * Platz (gruen 1 bis 4, rot 13 bis 16), Kaderstaerke als Rang gegen die eigene Liga und klein daneben gegen alle 32.
 *
 * Nebel (Entscheidungen 5 und 6, 24.11.): Kaderwert fremder Teams im Spannen-Spiel nur als Spanne (wie im Teamprofil), Kasse fremder Teams als Spanne mit wechselnder Breite, Gehaltssumme in 10er-Schritten,
 * Arena, Fans und Sponsor-Name oeffentlich, Betraege nicht. Der FINANZWERT wird nirgends gezeigt (reiner Hintergrundwert).
 * Nicht uebernommen aus dem Mockup: Trend der letzten fuenf Spieltage (keine gepruefte Quelle je Team), S-U-N-Breitansicht,
 * Moral/Vorstand je Team (fremd verdeckt). Stand siehe docs/design/teams-seite-bau-29-11.md.
 */
import { kaderwertAnzeigeFuer } from "@/lib/foundation/kader-wert-anzeige";
import { marktwertAnzeigeMitte, marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { scoutKaderwertSpanneFuer } from "@/lib/scouting/scout-fremd";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { gmTitelDeutsch } from "@/lib/foundation/anzeige-labels";
import { useMemo } from "react";

import { BcPanel } from "@/components/foundation/broadcast";
import { PassendText } from "@/components/foundation/PassendText";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslastungFan, gesamtPlaetze } from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import type { TeamDisciplineRankRowCore } from "@/lib/foundation/team-discipline-rank-engine";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { baueFinanzVergleich } from "@/lib/finance/finanz-vergleich";
import { buildApronProjection } from "@/lib/finance/apron-projection";
import { apronHoverText, apronKurz } from "@/lib/finance/apron-kostet-bringt";
import { getTeamControlSettings, getTeamOwner } from "@/lib/foundation/team-control-settings";
import { formatSpanne, sortiereLiga, zahlTausend, type LigaApron, type LigaSortSchluessel, type LigaZeile } from "@/lib/foundation/team-seiten-ansichten";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

import { de } from "../transfermarkt-modern/tm-format";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Umfang = "beide" | "liga1" | "liga2";

export function baueLigaZeilen(input: {
  gameState: GameState;
  standRows: readonly TeamManagementSnapshotRow[];
  rangLiga: Map<string, TeamDisciplineRankRowCore>;
  rangAlle: Map<string, TeamDisciplineRankRowCore>;
  /** Das Team des Betrachters (`activeManagerTeamId`) und ob er es steuern darf: nur dort steht die Kasse exakt. */
  eigenesTeamId: string | null;
  darfEigenes: boolean;
  /** Der angemeldete Besitzer (`effectiveActiveOwnerId`): bestimmt, welche Kassen exakt stehen. Fehlt er, gilt der Besitzer des eigenen Teams. */
  viewerOwnerId?: string | null;
  sponsorNamen: ReadonlyMap<string, string | null>;
}): LigaZeile[] {
  const { gameState, standRows, eigenesTeamId, darfEigenes } = input;
  const split = isLeagueSplitActive(gameState);
  const arenaAn = arenaAktiv(gameState);
  const ligaVon = (id: string) => (split ? getLeagueOf(gameState, id) : null);
  // Fremde Kassen und Gehaelter nur ueber den Slice (Nebel-Kasse Schritt 1): Stufe statt Wert, Rang und Sortierung aus der Stufe.
  const besitzer =
    input.viewerOwnerId !== undefined
      ? input.viewerOwnerId
      : eigenesTeamId && darfEigenes
        ? getTeamOwner(getTeamControlSettings(gameState, eigenesTeamId))
        : null;
  const standVon = new Map(standRows.map((r) => [r.teamId, r] as const));
  const vergleich = baueFinanzVergleich(gameState, besitzer, {
    kasse: (id) => standVon.get(id)?.cash,
    gehalt: (id) => standVon.get(id)?.salaryTotal,
  });
  // Apron (19.12.): dieselbe Hochrechnung wie auf der Finanzen-Seite, ein Aufruf fuer die ganze Liga. Rang aus der Tabelle.
  const apronProjektion = (() => {
    try {
      return buildApronProjection({ gameState, rankByTeamId: new Map(standRows.map((r) => [r.teamId, r.rank ?? null] as const)) });
    } catch {
      return null;
    }
  })();
  return gameState.teams.map((t) => {
    const apronZeile = apronProjektion?.byTeamId.get(t.teamId) ?? null;
    const apron: LigaApron | null =
      apronProjektion && apronZeile
        ? {
            gehaltsbasis: apronZeile.salary,
            line1: apronProjektion.lines.line1,
            line2: apronProjektion.lines.line2,
            abstandLinie1: apronZeile.salary - apronProjektion.lines.line1,
            abstandLinie2: apronZeile.salary - apronProjektion.lines.line2,
            abgabe: apronZeile.abgabe,
            ausgleich: apronZeile.ausgleich,
            netto: apronZeile.nettoDelta,
            empfaenger: apronZeile.empfaenger,
            gedeckelt: apronZeile.gedeckelt,
          }
        : null;
    const stand = standRows.find((r) => r.teamId === t.teamId) ?? null;
    const eigen = t.teamId === eigenesTeamId && darfEigenes;
    const arena = arenaAn ? holeArenaStand(gameState, t.teamId) : null;
    const spiele = arena ? (arena.heimspiele.length > 0 ? arena.heimspiele : arena.letzte) : [];
    const ausl = spiele.length > 0 ? spiele.reduce((s, h) => s + auslastungFan(h.plaetze, h.auslastung), 0) / spiele.length : null;
    const gm = getTeamGeneralManager(gameState, t.teamId);
    const sicht = vergleich.byTeamId.get(t.teamId);
    const kasse = sicht?.kasse ?? null;
    const gehalt = sicht?.gehalt ?? null;
    // Fremder Kader im Spannen-Spiel: dieselbe Spanne wie im Teamprofil, nie die Saisonstand-Summe (die ist genau).
    const kaderSpanne = scoutKaderwertSpanneFuer(gameState, t.teamId);
    return {
      teamId: t.teamId,
      name: t.name,
      liga: ligaVon(t.teamId),
      platz: stand?.rank ?? null,
      punkte: stand?.points ?? null,
      kaderRangLiga: input.rangLiga.get(t.teamId)?.totalRank ?? null,
      kaderRangAlle: input.rangAlle.get(t.teamId)?.totalRank ?? null,
      kasseExakt: kasse?.exakt ? kasse.wert : null,
      kasseSpanne: kasse && !kasse.exakt ? kasse.spanne : null,
      kasseSort: sicht?.kasseRang ?? 99,
      kaderMw: kaderSpanne
        ? marktwertAnzeigeMitte(kaderSpanne)
        : (kaderwertAnzeigeFuer(gameState, t.teamId) ?? (typeof stand?.marketValueTotal === "number" && Number.isFinite(stand.marketValueTotal) ? stand.marketValueTotal : null)),
      kaderMwText: kaderSpanne ? marktwertAnzeigeText(kaderSpanne, 0) : null,
      gehaltSort: gehalt ? gehalt.sortWert : null,
      gehalt10: gehalt ? (gehalt.exakt ? de(gehalt.wert as number) : (gehalt.spanneText as string)) : null,
      fans: arena ? Math.round(arena.fanbasis) : null,
      stimmung: arena ? Math.round(arena.stimmung) : null,
      plaetze: arena ? gesamtPlaetze(arena.plaetze) : null,
      auslastung: ausl,
      sponsor: input.sponsorNamen.get(t.teamId) ?? null,
      manager: t.humanControlled ? "Mensch" : (gm ? gmTitelDeutsch(gm.profile) : "KI"),
      mensch: Boolean(t.humanControlled),
      eigen,
      apron,
    };
  });
}

function Spalte({ id, text, titel, aktiv, richtung, onKlick, links }: { id: LigaSortSchluessel; text: string; titel: string; aktiv: boolean; richtung: "auf" | "ab"; onKlick: (id: LigaSortSchluessel) => void; links?: boolean }) {
  return (
    <button type="button" className={`tsl-th${links ? " l" : ""}${aktiv ? " an" : ""}`} title={titel} onClick={() => onKlick(id)}>
      {text}
      {aktiv ? (richtung === "auf" ? " ▲" : " ▼") : ""}
    </button>
  );
}

const apronVorzeichen = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${de(Math.abs(n), 1)}`;

function ApronZelle({ z }: { z: LigaZeile }) {
  const a = z.apron;
  if (!a) return <span className="tsl-ap bc-t">—</span>;
  const kurz = apronKurz({ distanceLine1: a.abstandLinie1, distanceLine2: a.abstandLinie2, abgabe: a.abgabe, empfaenger: a.empfaenger });
  const ton = kurz.rolle === "zahler" ? "bc-delta bc-minus" : kurz.rolle === "empfaenger" && a.netto > 0 ? "bc-delta bc-plus" : undefined;
  const titel = apronHoverText({ name: z.name, eigen: z.eigen, gehaltsbasis: a.gehaltsbasis, line1: a.line1, line2: a.line2, abgabe: a.abgabe, ausgleich: a.ausgleich, empfaenger: a.empfaenger, gedeckelt: a.gedeckelt });
  return (
    <span className="tsl-ap bc-t" title={titel} data-testid="team-liga-apron" data-rolle={kurz.rolle}>
      <b className={ton}>{a.netto === 0 ? "—" : apronVorzeichen(a.netto)}</b>
      <small>{kurz.zone}</small>
    </span>
  );
}

export default function TeamLiga({
  gameState,
  zeilen,
  teamLogo,
  onOpenTeam,
  ligaName,
  startSort,
}: {
  /** Sprung von einer Kopfkachel: Kaderwert (hoechster zuerst) oder Gehaelter (hoechster zuerst). */
  startSort?: { key: LigaSortSchluessel; richtung: "auf" | "ab" } | null;
  gameState: GameState;
  zeilen: LigaZeile[];
  teamLogo: (teamId: string) => { src: string | null; initials: string };
  onOpenTeam: (teamId: string) => void;
  ligaName: (liga: string | null) => string;
}) {
  const [umfang, setUmfang] = useSeitenStand<Umfang>("team:ligaUmfang", "beide");
  const [sort, setSort] = useSeitenStand<{ key: LigaSortSchluessel; richtung: "auf" | "ab" }>("team:ligaSort", startSort ?? { key: "platz", richtung: "auf" });
  const geteilt = isLeagueSplitActive(gameState);
  const ligen = useMemo(() => {
    if (!geteilt) return [{ id: "alle", name: "Alle Teams", zeilen }];
    const ids = [...new Set(zeilen.map((z) => z.liga ?? "ohne"))].sort();
    return ids.map((id) => ({ id, name: ligaName(id === "ohne" ? null : id), zeilen: zeilen.filter((z) => (z.liga ?? "ohne") === id) }));
  }, [geteilt, zeilen, ligaName]);
  const sichtbar = umfang === "beide" ? ligen : ligen.filter((l) => l.id === (umfang === "liga1" ? "liga1" : "liga2"));
  const klick = (key: LigaSortSchluessel) =>
    setSort((s) => (s.key === key ? { key, richtung: s.richtung === "auf" ? "ab" : "auf" } : { key, richtung: key === "name" || key === "platz" || key === "kader" || key === "kasse" || key === "gehalt" ? "auf" : "ab" }));
  const kopf = (l: LigaSortSchluessel, text: string, titel: string, links?: boolean) => (
    <Spalte key={l} id={l} text={text} titel={titel} aktiv={sort.key === l} richtung={sort.richtung} onKlick={klick} links={links} />
  );

  return (
    <div className="tsl" data-testid="team-liga" data-umfang={umfang}>
      <div className="tsl-leiste">
        <span className="tsm-u">Ansicht</span>
        <span className="tsm-chips" role="group" aria-label="Liga wählen">
          {(
            [
              ["beide", "Beide Ligen"],
              ["liga1", "Liga 1"],
              ["liga2", "Liga 2"],
            ] as const
          ).map(([id, text]) => (
            <button key={id} type="button" className={umfang === id ? "an" : undefined} aria-pressed={umfang === id} onClick={() => setUmfang(id)} data-testid={`team-liga-${id}`}>
              {text}
            </button>
          ))}
        </span>
        <span className="tsl-hinweis">Klick auf eine Spalte sortiert beide Ligen · Klick auf ein Team öffnet es · Rang 1 ist der beste</span>
      </div>
      <div className={`tsl-ligen n${sichtbar.length}`}>
        {sichtbar.map((liga) => {
          const geordnet = sortiereLiga(liga.zeilen, sort.key, sort.richtung);
          return (
            <BcPanel
              key={liga.id}
              className="tsl-pan"
              titel={liga.name}
              kopfInhalt={<span className="tsm-tag">{liga.zeilen.length} Teams</span>}
            >
              <div className="tsl-tab" role="table" aria-label={liga.name}>
                <div className="tsl-z kopf" role="row">
                  {kopf("platz", "#", "Tabellenplatz in der Liga (Rang 1 ist der beste)", true)}
                  {kopf("name", "Team · Manager", "Name", true)}
                  {kopf("punkte", "Pkt", "Punkte der Saison")}
                  {kopf("kader", "Kaderstärke", "Rang der Kaderstärke (Mittel der besten 6 je Disziplin) in der eigenen Liga, klein gegen alle Teams")}
                  {kopf("kaderwert", "Kaderwert", "Summe der Marktwerte des Kaders, höchster zuerst. Fremde Teams ggf. als Spanne aus deinem Scouting, sortiert nach deren Mitte")}
                  {kopf("kasse", "Kasse", "Eigenes Team exakt, fremde Teams als Spanne")}
                  {kopf("gehalt", "Gehälter", "Summe der Jahresgehälter: fremde Teams in 10er-Schritten, sortiert nach der sichtbaren Stufe")}
                  {kopf("apron", "Apron", "Luxussteuer-Linien, hochgerechnet auf den heutigen Rang: minus = zahlt, plus = bekommt aus dem Topf. Höchster Wert zuerst. Gebucht wird am Saisonende.")}
                  {kopf("fans", "Fans", "Fanbasis, klein die Stimmung 0 bis 100")}
                  {kopf("arena", "Arena", "Plätze gesamt, klein die Auslastung der letzten Heimspiele")}
                  <span className="tsl-th l">Sponsor</span>
                </div>
                <div className="tsl-zeilen">
                  {geordnet.map((z) => {
                    const logo = teamLogo(z.teamId);
                    const tabelle = liga.zeilen.length;
                    const ton = z.platz != null ? (z.platz <= 4 ? "oben" : z.platz > tabelle - 4 ? "unten" : "") : "";
                    return (
                      <button key={z.teamId} type="button" role="row" className={`tsl-z${z.eigen ? " eigen" : ""}`} onClick={() => onOpenTeam(z.teamId)} data-testid="team-liga-zeile" data-team-id={z.teamId} title={`${z.name} öffnen`}>
                        <span className={`tsl-pl bc-t ${ton}`}>{z.platz ?? "—"}</span>
                        <span className="tsl-tm">
                          <span className="tsl-w">
                            {logo.src ? <OptimizedMediaImage src={logo.src} alt="" className="" loading="eager" fallback={<></>} /> : null}
                            <i>{logo.initials}</i>
                          </span>
                          <span className="tsl-nm">
                            <PassendText as="b" mindest={0.6}>{z.name}</PassendText>
                            <PassendText as="small" mindest={0.7} title={z.manager ?? undefined}>
                              {z.eigen ? <em className="tsl-du">du</em> : null}
                              {z.mensch && !z.eigen ? <em className="tsl-mensch">Mensch</em> : null}
                              {z.manager}
                            </PassendText>
                          </span>
                        </span>
                        <span className="bc-t tsl-pk">{z.punkte != null ? de(z.punkte, z.punkte % 1 === 0 ? 0 : 1) : "—"}</span>
                        <span className="tsl-ks bc-t" title={`Kaderstärke: Rang ${z.kaderRangLiga ?? "—"} in der Liga, ${z.kaderRangAlle ?? "—"} von ${zeilen.length} insgesamt`}>
                          <b>{z.kaderRangLiga != null ? `${z.kaderRangLiga}.` : "—"}</b>
                          <small>{z.kaderRangAlle != null ? `${z.kaderRangAlle}/${zeilen.length}` : ""}</small>
                        </span>
                        <span className="tsl-ka bc-t" title={z.kaderMwText ? "Kaderwert: Summe der Marktwert-Spannen aus deinem Scouting" : "Kaderwert: Summe der Marktwerte"}>
                          {z.kaderMwText ? <span className="tsl-sp">{z.kaderMwText}</span> : <b>{z.kaderMw != null ? de(z.kaderMw) : "—"}</b>}
                        </span>
                        <span className="tsl-ka bc-t">
                          {z.kasseExakt != null ? (
                            <b className={z.kasseExakt < 0 ? "bc-delta bc-minus" : undefined}>{de(z.kasseExakt)}</b>
                          ) : z.kasseSpanne ? (
                            <span className="tsl-sp" title="Fremde Kasse nur als Spanne">
                              {formatSpanne(z.kasseSpanne)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </span>
                        <span className="tsl-ge bc-t">{z.gehalt10 ?? "—"}</span>
                        <ApronZelle z={z} />
                        <span className="tsl-fn bc-t">
                          <b>{z.fans != null ? zahlTausend(z.fans) : "—"}</b>
                          <small>{z.stimmung != null ? `Stimmung ${z.stimmung}` : ""}</small>
                        </span>
                        <span className="tsl-ar bc-t">
                          <b>{z.plaetze != null ? zahlTausend(z.plaetze) : "—"}</b>
                          <small>{z.auslastung != null ? `${Math.round(z.auslastung * 100)} % voll` : z.plaetze != null ? "noch kein Heimspiel" : ""}</small>
                        </span>
                        <PassendText as="span" className="tsl-sn" mindest={0.7}>{z.sponsor ?? "—"}</PassendText>
                      </button>
                    );
                  })}
                </div>
              </div>
              <footer className="tsl-fuss">Grün = Plätze 1 bis 4, rot = die letzten vier · Fremde Teams: {liga.zeilen.some((z) => z.kaderMwText) ? "Kaderwert und Kasse" : "Kasse"} als Spanne, Gehälter in 10er-Schritten</footer>
            </BcPanel>
          );
        })}
      </div>
    </div>
  );
}

