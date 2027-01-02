"use client";

/**
 * REITER „GEGNER“ der modernen Einsatzliste (Optik-Runde 18.11., Mockup `einsatzliste-modern-17-11.html`,
 * Reiter „Gegner“): Gegnerkarte mit Scouting, Platz gegen Platz mit ±, Gruppe am Spieltag (bei
 * Vierergruppen alle drei Gegner) und Saison-Rivalen.
 *
 * Alles aus dem Spielstand: Spannen kommen aus `schaetzeGegnerAufstellung` (rohe Disziplin-Eignung,
 * nach Scouting-Stufe gestreut), die Ränge aus `buildTeamDisciplineRankRowsFromGameState`. Wo der Gegner
 * seine Aufstellung noch nicht gesetzt hat, ist es eine PROGNOSE (beste Aufstellung) und steht auch so
 * da. Keine erfundenen Zahlen; reine Anzeige.
 */
import { GEGNER_ECHT_HINWEIS } from "@/lib/lineups/gegner-schaetzung-text";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { SpielerKreis } from "./SpielerKreis";
import { getPlayerPortraitBrowserUrl, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { buildSeasonFormCardBonusByTeamId } from "@/lib/foundation/season-form-card-bonus";
import { berechneDisziRang } from "@/lib/lineups/einsatzliste-diszi-rang";
import { baueGruppenStand, duellStand, spannenMitte, type GruppenEingang } from "@/lib/lineups/einsatzliste-gegner-vergleich";
import { PassendText } from "@/components/foundation/PassendText";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { minMaxText, schaetzeGegnerAufstellung, type GegnerSchaetzung, type GegnerSeite } from "@/lib/lineups/gegner-schaetzung";
import { TeamBildLink, SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const vz = (wert: number) => `${wert > 0.05 ? "+" : wert < -0.05 ? "−" : "±"}${ZAHL.format(Math.abs(wert))}`;

export type GegnerTabPlatz = {
  key: string;
  slotIndex: number;
  rolle: string;
  eigenName: string | null;
  eigenPortrait: string | null;
  eigenSpielerId?: string | null;
  eigenWert: number | null;
};

export type GegnerTabProps = {
  gameState: GameState | null | undefined;
  eigenesTeamId: string;
  eigenerTeamName: string;
  seasonId: string;
  matchdayId: string;
  seite: GegnerSeite;
  disziplinId: string | null;
  disziplinName: string;
  plaetze: GegnerTabPlatz[];
  gegner: GegnerSchaetzung;
  /** Die Paare stehen nach Stärke (Bester gegen Besten), nicht nach Platz. */
  bestenPaarung?: boolean;
  gruppe: { art: "pod" | "duell"; gegnerNamen: string[]; gegnerTeamIds?: string[] } | null;
  rivalen: Array<{ teamId: string; teamName: string; rank: number }>;
  /** Namen als Links (22.12.): Spieler- und Teamprofil; ohne Rückruf bleibt der Name Text. */
  onOpenPlayer?: (playerId: string, activePlayerId?: string | null) => void;
  onOpenTeam?: (teamId: string) => void;
};

function TeamLogo({ teamId, name }: { teamId: string; name: string }) {
  const [fehler, setFehler] = useState(false);
  const url = getStaticTeamLogoUrl(teamId);
  return (
    <TeamBildLink id={teamId}>
      <span className="gg-logo" aria-hidden="true">
        {name.slice(0, 2)}
        {url && !fehler ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFehler(true)} />
        ) : null}
      </span>
    </TeamBildLink>
  );
}

const QUELLE_TEXT: Record<string, string> = {
  verdeckt: "Auf dieser Scouting-Stufe ist die Aufstellung nicht erkennbar.",
  "ki-muster": "Aufstellung aus dem erkannten Einsatzmuster der KI. Immer noch eine Schätzung.",
  prognose: "Prognose: die wahrscheinlich beste Aufstellung des Gegners. Er kann abweichen.",
};

export function EinsatzlisteGegnerTab(p: GegnerTabProps) {
  const { gameState, gegner, gruppe, seite, disziplinId, plaetze } = p;

  // Rang je Team in dieser Disziplin, wie im Kopf der Einsatzliste: Liga-Rang zuerst (Rang 1 = bester),
  // dazu der Rang unter allen. Quelle: Saisonwertung, vor der ersten Wertung die Kaderstärke.
  const disziplinRang = useMemo(() => {
    const karte = new Map<string, { liga: number | null; ligaName: string | null; gesamt: number }>();
    if (!gameState || !disziplinId) return karte;
    const ids = new Set<string>([...(gruppe?.gegnerTeamIds ?? []), ...(gegner.status === "geschaetzt" ? [gegner.gegnerTeamId] : [])]);
    for (const id of ids) {
      try {
        const r = berechneDisziRang(gameState, id, disziplinId);
        if (r) karte.set(id, { liga: r.liga, ligaName: r.ligaName, gesamt: r.gesamt });
      } catch {
        // ohne Rang bleibt die Zeile ohne Zahl
      }
    }
    return karte;
  }, [gameState, disziplinId, gruppe, gegner]);
  const rangText = (teamId: string): string => {
    const r = disziplinRang.get(teamId);
    if (!r) return "ohne Rang";
    return `Rang ${r.liga ?? r.gesamt}${r.liga != null && r.ligaName ? ` · ${r.ligaName}` : ""}`;
  };

  const spielerVon = useMemo(() => new Map((gameState?.players ?? []).map((pl) => [pl.id, pl] as const)), [gameState]);
  const portraitVon = (id: string | null | undefined) => {
    if (!id) return null;
    const pl = spielerVon.get(id);
    return getPlayerPortraitBrowserUrl(id, pl?.portraitUrl ?? null, null);
  };

  const teamLink = (teamId: string, name: string) =>
    p.onOpenTeam ? (
      <NamenLink als="span" onOpen={() => p.onOpenTeam?.(teamId)} titel={`${name} · Teamprofil öffnen`} testId="elm-gegner-teamname">{name}</NamenLink>
    ) : (
      name
    );
  const spielerLink = (spielerId: string | null | undefined, name: string) =>
    p.onOpenPlayer && spielerId ? (
      <NamenLink als="span" onOpen={() => p.onOpenPlayer?.(spielerId)} titel={`${name} · Spielerprofil öffnen`} testId="elm-gegner-spielername">{name}</NamenLink>
    ) : (
      name
    );

  const gegnerSeite = gegner.status === "geschaetzt" ? gegner.seiten[seite] ?? null : null;
  const slotZahl = plaetze.length;

  // Vierergruppe: jeden der drei Mitspieler einzeln schätzen (dieselbe Rechnung wie das Duell).
  const gruppenGegner = useMemo(() => {
    if (!gruppe || gruppe.art !== "pod" || !gruppe.gegnerTeamIds || !gameState || !disziplinId) return [];
    return gruppe.gegnerTeamIds.map((teamId, i) => {
      let schaetzung: GegnerSchaetzung = { status: "unbekannt", grund: "nicht bekannt" };
      try {
        schaetzung = schaetzeGegnerAufstellung({
          gameState,
          eigenesTeamId: p.eigenesTeamId,
          seasonId: p.seasonId,
          matchdayId: p.matchdayId,
          seiten: [{ seite, disciplineId: disziplinId, slotCount: slotZahl }],
          gegnerTeamId: teamId,
        });
      } catch {
        // bleibt unbekannt
      }
      return { teamId, name: gruppe.gegnerNamen[i] ?? teamId, schaetzung };
    });
  }, [gruppe, gameState, disziplinId, p.eigenesTeamId, p.seasonId, p.matchdayId, seite, slotZahl]);

  const eigenSchnitt = useMemo(() => {
    const werte = plaetze.flatMap((pl) => (pl.eigenWert != null ? [pl.eigenWert] : []));
    return werte.length > 0 ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
  }, [plaetze]);

  const gruppenStand = useMemo(() => {
    if (gruppenGegner.length === 0) return [];
    const eingang: GruppenEingang[] = [
      { teamId: p.eigenesTeamId, name: p.eigenerTeamName, wir: true, wert: eigenSchnitt, spanne: null, prognose: false },
      ...gruppenGegner.map((g): GruppenEingang => {
        const s = g.schaetzung.status === "geschaetzt" ? g.schaetzung : null;
        return {
          teamId: g.teamId,
          name: g.name,
          wir: false,
          wert: null,
          spanne: s?.seiten[seite]?.schnitt ?? null,
          prognose: !s || s.quelle !== "ki-muster",
        };
      }),
    ];
    return baueGruppenStand(eingang);
  }, [gruppenGegner, p.eigenesTeamId, p.eigenerTeamName, eigenSchnitt, seite]);

  // Formpunkte (Karten-Tank der Saison): noch nicht eingesetzte Pluskarten / alle Pluskarten. Gleiche Quelle wie der Saisonstand.
  const formPunkte = useMemo(() => {
    if (!gameState?.seasonState) return new Map<string, { rest: number; pool: number; minus: number }>();
    try {
      const m = buildSeasonFormCardBonusByTeamId(gameState, p.seasonId);
      return new Map([...m].filter(([, e]) => e.poolCards > 0).map(([id, e]) => [id, { rest: e.remainingPositive, pool: e.poolPositive, minus: e.remainingNegative }] as const));
    } catch {
      return new Map<string, { rest: number; pool: number; minus: number }>();
    }
  }, [gameState, p.seasonId]);

  const geschaetzt = gegner.status === "geschaetzt" ? gegner : null;
  const stufe = geschaetzt?.stufe ?? 0;
  const istPod = gruppe?.art === "pod";
  // Große Staffel: ein Rennen mit allen Teams der Liga. Die 15 oder 19 Namen stehen unten in der Liste, nicht im Satz.
  const teamZahl = (gruppe?.gegnerNamen.length ?? 0) + 1;
  const istGrossesFeld = istPod && teamZahl > 4;

  return (
    <div className="gg" data-testid="elm-gegner">
      <SeitenInfo seite="einsatzliste.gegner" />
      {istPod ? (
        <p className="gg-quelle" data-testid="elm-gegner-podkopf">
          <span className="bc-marke is-gelb">{istGrossesFeld ? `${teamZahl} TEAMS · EIN RENNEN` : "4 TEAMS · POD"}</span>
          {istGrossesFeld
            ? `Alle ${teamZahl} Teams starten im selben Rennen. Gewertet wird die Platzierung unter allen.`
            : `Vierergruppe: ${gruppe?.gegnerNamen.join(" · ") ?? ""}. Gewertet wird die Platzierung unter allen vier Teams.`}
        </p>
      ) : geschaetzt ? (
        <div className="gg-karte">
          <TeamLogo teamId={geschaetzt.gegnerTeamId} name={geschaetzt.gegnerName} />
          <div className="gg-karte__text">
            <span className="bc-gk">{istPod ? "Gegner im Duell-Plan" : "Gegner"} · {geschaetzt.steuerung === "ki" ? "KI" : "Mensch"}</span>
            <PassendText as="b" mindest={0.7} title={geschaetzt.gegnerName}>{teamLink(geschaetzt.gegnerTeamId, geschaetzt.gegnerName)}</PassendText>
            <span>
              {p.disziplinName} · {rangText(geschaetzt.gegnerTeamId)}
            </span>
          </div>
          <div className="gg-karte__scout" title="Scouting-Stufe der Kader-Spieler, gemittelt">
            <span className="bc-gk">Scouting</span>
            <span className="gg-punkte" aria-label={`Stufe ${stufe} von 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} className={n <= stufe ? "an" : ""} />
              ))}
            </span>
            <small>Treffsicherheit ca. {geschaetzt.treffsicherheitPct} %</small>
          </div>
        </div>
      ) : istPod ? null : (
        <p className="elm-leer">{gegner.status === "unbekannt" ? `${gegner.grund}.` : "Gegner noch nicht bekannt."}</p>
      )}
      {geschaetzt && !istPod ? (
        <p className="gg-quelle" title={GEGNER_ECHT_HINWEIS}>
          <span className={`bc-marke${geschaetzt.quelle === "prognose" ? " is-gelb" : ""}`}>{geschaetzt.quelle === "prognose" ? "PROGNOSE" : geschaetzt.quelle === "ki-muster" ? "MUSTER" : "VERDECKT"}</span>
          {geschaetzt.stufe <= 0 && geschaetzt.quelle === "prognose" ? "Kaum gescoutet: die Namen sind eine Vermutung aus dem, was du sehen kannst." : QUELLE_TEXT[geschaetzt.quelle]}
          {geschaetzt.quelle !== "verdeckt" ? " Namen, Plätze und Stärke sind geschätzt." : ""}
        </p>
      ) : null}

      {geschaetzt && (formPunkte.get(p.eigenesTeamId) || formPunkte.get(geschaetzt.gegnerTeamId)) ? (
        <section className="gg-block" data-testid="elm-gegner-formpunkte">
          <span className="bc-gk"><span>Formpunkte</span><span>noch nicht eingesetzt</span></span>
          {[
            { id: p.eigenesTeamId, name: p.eigenerTeamName, wir: true },
            { id: geschaetzt.gegnerTeamId, name: geschaetzt.gegnerName, wir: false },
            ...gruppenGegner.filter((g) => g.teamId !== geschaetzt.gegnerTeamId).map((g) => ({ id: g.teamId, name: g.name, wir: false })),
          ].map((z) => {
            const f = formPunkte.get(z.id);
            return (
              <div key={z.id} className={`gg-grp${z.wir ? " is-wir" : ""}`}>
                <span className="gg-grp__n" aria-hidden="true" />
                <TeamLogo teamId={z.id} name={z.name} />
                <span className="gg-grp__nm"><PassendText as="b" title={z.name}>{teamLink(z.id, z.name)}</PassendText><small>{z.wir ? "Dein Team" : "Gegner"}</small></span>
                <span
                  className="gg-grp__w bc-t"
                  title={f ? `${ZAHL.format(f.rest)} von ${ZAHL.format(f.pool)} Pluspunkten der Saison noch ungespielt${f.minus < 0 ? `; offene Minuskarten ${ZAHL.format(f.minus)} kosten am Saisonende Punkte` : ""}` : "Keine Formkarten in dieser Saison"}
                >
                  <strong>{f ? ZAHL.format(f.rest) : "–"}</strong>
                  {f ? <small>/ {ZAHL.format(f.pool)}</small> : null}
                </span>
              </div>
            );
          })}
        </section>
      ) : null}

      {gegnerSeite && !istPod ? (
        <section className="gg-block">
          <span className="bc-gk"><span>{p.bestenPaarung ? "Bester gegen Besten" : "Platz gegen Platz"}</span><span>{geschaetzt?.spannen ? "aus deinem Scouting" : `geschätzt ± ${ZAHL.format(geschaetzt?.unschaerfe ?? 0)}`}</span></span>
          <div className="gg-schnitt" data-testid="elm-gegner-schnitt">
            <span>Seite im Schnitt (Ø Stärke)</span>
            <b className="bc-t">Wir {eigenSchnitt != null ? Math.round(eigenSchnitt) : "–"}</b>
            <b className="bc-t is-g">Gegner {gegnerSeite.schnitt ? minMaxText(gegnerSeite.schnitt) : "?"}</b>
          </div>
          {plaetze.map((pl) => {
            const g = gegnerSeite.slots.find((s) => s.slotIndex === pl.slotIndex);
            const { stand, abstand } = duellStand(pl.eigenWert, g?.spanne ?? null);
            const ton = stand === "vorn" ? "bc-plus" : stand === "hinten" ? "bc-minus" : "bc-null";
            return (
              <div key={pl.key} className="gg-duell" data-stand={stand}>
                <span className="gg-duell__l">
                  {pl.eigenName ? <SpielerBildLink id={pl.eigenSpielerId}><SpielerKreis klasse="gg-por" spielerId={pl.eigenSpielerId} url={pl.eigenPortrait} name={pl.eigenName} /></SpielerBildLink> : <span className="gg-por is-leer" />}
                  <span className="gg-duell__nm">
                    <PassendText as="b" mindest={0.72} title={pl.eigenName ?? undefined}>{pl.eigenName ? spielerLink(pl.eigenSpielerId, pl.eigenName) : "frei"}</PassendText>
                    <small>{pl.rolle}</small>
                  </span>
                  <strong className="bc-t">{pl.eigenWert != null ? Math.round(pl.eigenWert) : "–"}</strong>
                </span>
                <span className={`gg-duell__m bc-t ${ton}`} title={stand === "gleich" ? "Innerhalb der Unsicherheit" : stand === "offen" ? "Kein Vergleich möglich" : undefined}>
                  {abstand != null ? vz(abstand) : "–"}
                </span>
                <span className="gg-duell__r">
                  <strong className="bc-t">{g?.spanne ? minMaxText(g.spanne) : "?"}</strong>
                  <span className="gg-duell__nm">
                    <PassendText as="b" mindest={0.72} title={g?.spielerName ?? undefined}>{g?.spielerName ? spielerLink(g.spielerId, g.spielerName) : "unbekannt"}</PassendText>
                    <small title={p.bestenPaarung ? "Gegner im Duell: nach Stärke zugeordnet (Scouting-Mitte), nicht nach Platz" : "Derselbe Platz wie links: gleiche Rolle auf beiden Seiten"}>
                      {p.bestenPaarung ? "" : pl.rolle}
                      {g?.spanne ? `${p.bestenPaarung ? "" : " · "}Mitte ${ZAHL.format(spannenMitte(g.spanne) ?? 0)}` : `${p.bestenPaarung ? "" : " · "}nicht erkennbar`}
                    </small>
                  </span>
                  {g?.spielerName ? <SpielerBildLink id={g.spielerId}><SpielerKreis klasse="gg-por" spielerId={g.spielerId} url={portraitVon(g.spielerId)} name={g.spielerName} blick="west" /></SpielerBildLink> : <span className="gg-por is-leer" />}
                </span>
              </div>
            );
          })}
        </section>
      ) : null}

      {istPod ? (
        <section className="gg-block">
          <span className="bc-gk"><span>{istGrossesFeld ? "Alle Teams im Rennen" : "Gruppe an diesem Spieltag"}</span><span>Ø Stärke, erwartet</span></span>
          {gruppenStand.length > 0 ? (
            gruppenStand.map((z) => (
              <div key={z.teamId} className={`gg-grp${z.wir ? " is-wir" : ""}`}>
                <span className="gg-grp__n bc-t">{z.platz}.</span>
                <TeamLogo teamId={z.teamId} name={z.name} />
                <span className="gg-grp__nm">
                  <PassendText as="b" title={z.name}>{teamLink(z.teamId, z.name)}</PassendText>
                  <small>
                    {z.wir ? "Deine Besetzung" : rangText(z.teamId)}
                  </small>
                </span>
                {!z.wir && z.prognose ? <span className="bc-marke is-gelb">PROGNOSE</span> : null}
                <span className="gg-grp__w bc-t">
                  <strong>{z.mitte != null ? Math.round(z.mitte) : "–"}</strong>
                  {z.unschaerfe != null ? <small>± {Math.round(z.unschaerfe)}</small> : null}
                </span>
              </div>
            ))
          ) : (
            <p className="elm-leer">{gruppe?.gegnerNamen.length ? gruppe.gegnerNamen.join(" · ") : "Gruppe noch nicht bekannt."}</p>
          )}
        </section>
      ) : null}

      {p.rivalen.length > 0 ? (
        <section className="gg-block">
          <span className="bc-gk"><span>Zu schlagen</span><span>Saison-Rivalen</span></span>
          {p.rivalen.slice(0, 3).map((r) => (
            <div key={r.teamId} className="gg-grp">
              <span className="gg-grp__n bc-t">{r.rank}.</span>
              <TeamLogo teamId={r.teamId} name={r.teamName} />
              <span className="gg-grp__nm"><PassendText as="b" title={r.teamName}>{teamLink(r.teamId, r.teamName)}</PassendText><small>{p.disziplinName}-Rang {r.rank}</small></span>
              <span className="bc-marke is-gelb">RIVALE</span>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
