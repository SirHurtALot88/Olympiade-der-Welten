"use client";

/**
 * BESTENLISTE, Rekorde (Saison und Ewig): oben acht Rekorde als Kopfkacheln, darunter links das Rekordbuch zum Anwählen, in der Mitte
 * die ersten 25 des gewählten Rekords und rechts der Bestwert je Disziplin, ewig auch Legenden und die Erfolge des eigenen Teams.
 * Für diesen Reiter gibt es kein Mockup; er folgt den Reitern Spieler und Teams. Löst die alte Seite „Rekorde & Legenden“ ab.
 */
import { useMemo, type ReactNode } from "react";

import {
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
  Kachel,
  Medaille,
  Spaltenkopf,
  TipInhalt,
  Tz,
  naechsterSort,
  sortiere,
  z,
  type Sort,
  type Spalte,
  type TeamKurz,
  WappenLink,
  PortraitLink,
} from "@/app/foundation/bestenliste/teile";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { buildLeagueAchievements, getLeagueAchievementGroupLabel, type LeagueAchievement } from "@/lib/foundation/league-achievements";
import type { LeagueLeaderCategory } from "@/lib/foundation/league-leaders-service";
import { buildLeagueLegends, LEGEND_MIN_SEASONS, LEGEND_RULE, type LegendCandidate } from "@/lib/foundation/league-legend-criteria";
import { buildLeagueRecordsHallOfFame } from "@/lib/foundation/league-records-hall-of-fame";
import { baueEwigeRekorde, baueSaisonRekorde, type BlRekord, type BlRekordZeile } from "@/lib/foundation/bestenlisten/rekorde-modell";
import type { BlSpielerModell } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlTeamModell } from "@/lib/foundation/bestenlisten/team-modell";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = {
  gameState: GameState;
  spielerModell: BlSpielerModell;
  teamModell: BlTeamModell;
  teams: Map<string, TeamKurz>;
  ownTeamId: string | null;
  zeit: "saison" | "ewig";
  categories: LeagueLeaderCategory[];
  onSpieler?: (spielerId: string) => void;
};

type Rechts = "disziplin" | "legenden" | "erfolge";

const KACHELN = {
  saison: ["best-appearance-points", "best-player-matchday", "best-team-points-matchday", "best-team-discipline", "longest-team-win-streak", "longest-player-top10-streak", "abloese", "kaderwert"],
  ewig: ["saison-pp", "saison-schnitt", "saison-gold", "karriere-awards", "team-punkte", "team-siege", "abloese", "kaderwert"],
} as const;

const KACHEL_TITEL: Record<string, string> = {
  "best-appearance-points": "PP je Einsatz",
  "groesste-ueberraschung": "Größte Überraschung",
  "best-player-matchday": "PP am Spieltag",
  "best-team-points-matchday": "Team-PP am Spieltag",
  "best-team-discipline": "Team-Ergebnis",
  "longest-team-win-streak": "Siegesserie",
  "longest-player-top10-streak": "Top-10-Serie",
  abloese: "Höchste Ablöse",
  kaderwert: "Höchster Kaderwert",
  "saison-pp": "PP in einer Saison",
  "saison-schnitt": "Schnitt je Einsatz",
  "saison-gold": "Gold in einer Saison",
  "karriere-awards": "Auszeichnungen",
  "team-punkte": "Tabellenpunkte",
  "team-siege": "Siege in einer Saison",
};

export default function Rekorde({ gameState, spielerModell, teamModell, teams, ownTeamId, zeit, categories, onSpieler }: Props) {
  const [wahl, setWahl] = useSeitenStand<string | null>("bl:rekorde:wahl", null);
  const [sort, setSort] = useSeitenStand<Sort>("bl:rekorde:sort", { k: "rang", d: 1 });
  const [rechtsWahl, setRechts] = useSeitenStand<Rechts>("bl:rekorde:rechts", "disziplin");
  const [art, setArt] = useSeitenStand<"spieler" | "teams">("bl:rekorde:art", "spieler");
  const rechts: Rechts = zeit === "ewig" ? rechtsWahl : "disziplin";

  const daten = useMemo(
    () => (zeit === "ewig" ? baueEwigeRekorde(gameState, spielerModell, teamModell, ownTeamId) : baueSaisonRekorde(gameState, spielerModell.disziplinen)),
    [gameState, spielerModell, teamModell, zeit, ownTeamId],
  );
  const jeId = useMemo(() => new Map(daten.rekorde.map((r) => [r.id, r] as const)), [daten]);
  const gewaehlt: BlRekord | null = (wahl ? jeId.get(wahl) : null) ?? daten.rekorde.find((r) => r.zeilen.length > 0) ?? null;
  const waehle = (id: string) => {
    setWahl(id);
    setSort({ k: "rang", d: 1 });
  };

  const portraits = useMemo(() => {
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    const bekannt = new Map(spielerModell.spieler.map((s) => [s.playerId, s] as const));
    return (playerId: string, name: string) => {
      const b = bekannt.get(playerId);
      if (b) return b;
      const p = spieler.get(playerId);
      return { portraitSrc: p ? getPlayerPortraitMediaModel(p).thumbSrc : null, initials: getPlayerPortraitInitials(name) };
    };
  }, [gameState.players, spielerModell.spieler]);

  const bild = (x: BlRekordZeile) => (x.playerId ? <PortraitLink s={portraits(x.playerId, x.name)} playerId={x.playerId} /> : <WappenLink team={x.teamId ? teams.get(x.teamId) : undefined} teamId={x.teamId} />);
  /** Name eines Rekordhalters: Spieler öffnet das Profil, sonst das Team die Teamseite. */
  const wer = (x: BlRekordZeile) => (x.playerId ? <SpielerLink id={x.playerId}>{x.name}</SpielerLink> : <TeamLink id={x.teamId}>{x.name}</TeamLink>);
  const oeffne = (x: BlRekordZeile) => (x.playerId && onSpieler ? () => onSpieler(x.playerId!) : undefined);
  /** Wie viele sich den Wert mit diesem Eintrag teilen. */
  const andere = (x: BlRekordZeile | undefined) => Math.max(0, (x?.gleiche ?? 1) - 1);
  const oben = (r: { titel: string; erklaerung?: string; zeilen: BlRekordZeile[] }, anzahl = 5) => (
    <TipInhalt
      titel={r.titel}
      zeilen={r.zeilen.slice(0, anzahl).map((x, i) => ({ l: <>{x.rang ?? i + 1}. {x.name} · <small>{x.zusatz}</small></>, w: x.anzeige }))}
      fuss={[andere(r.zeilen[0]) ? `Platz 1 ist geteilt mit ${andere(r.zeilen[0])}.` : "", r.erklaerung ?? ""].filter(Boolean).join(" ")}
    />
  );

  /* ---------- Kopfkacheln ---------- */
  const kacheln = (
    <div className="bl-kacheln">
      {KACHELN[zeit].map((vorgabe) => {
        const id: string = vorgabe === "best-appearance-points" && zeigtDieBesten(gameState) ? "groesste-ueberraschung" : vorgabe;
        const r = jeId.get(id);
        const x = r?.zeilen[0];
        return (
          <Kachel
            key={id}
            titel={KACHEL_TITEL[id] ?? r?.kurz ?? id}
            bild={x ? bild(x) : <span className="bl-pt bl-ph">–</span>}
            wert={x ? x.anzeige : "–"}
            unter={x ? <><em>{wer(x)}</em>{andere(x) ? <i className="bl-gleich">+{andere(x)} gleich</i> : null}</> : "noch kein Wert"}
            inhalt={r && x ? oben(r) : null}
            mein={Boolean(x && x.teamId === ownTeamId)}
            onClick={r && x ? () => waehle(id) : undefined}
          />
        );
      })}
    </div>
  );

  /* ---------- Rekordbuch ---------- */
  const gruppen = [...new Set(daten.rekorde.map((r) => r.gruppe))];
  const buch = (
    <section className="bl-tafel" data-testid="bl-rekordbuch">
      <header>
        <h2>Rekordbuch</h2>
        <small>{zeit === "ewig" ? "Über alle Saisons" : `Saison ${spielerModell.saisons.aktuelleNr} nach ${spielerModell.saisons.gespielt} Spieltagen`} · anwählen für die Liste</small>
      </header>
      <div className="bl-rbuch">
        {gruppen.map((g) => (
          <div key={g} className="bl-rbgr">
            <h5>{g}</h5>
            {daten.rekorde
              .filter((r) => r.gruppe === g)
              .map((r) => {
                const x = r.zeilen[0];
                return (
                  <Tz
                    key={r.id}
                    className={`bl-rb${gewaehlt?.id === r.id ? " an" : ""}${x && x.teamId === ownTeamId ? " mein" : ""}`}
                    onClick={() => waehle(r.id)}
                    ausrichtung="links"
                    inhalt={oben(r, 3)}
                  >
                    <span className="bl-rb-titel">{r.titel}</span>
                    <span className="bl-rb-wer">{x ? <>{bild(x)}<span>{wer(x)}</span>{andere(x) ? <i className="bl-gleich">+{andere(x)}</i> : null}</> : <span className="bl-m0">noch offen</span>}</span>
                    <b>{x ? x.anzeige : "–"}</b>
                  </Tz>
                );
              })}
          </div>
        ))}
        {daten.rekorde.length === 0 ? <div className="bl-leer">Die ersten Rekorde entstehen mit dem ersten Spieltag.</div> : null}
      </div>
    </section>
  );

  /* ---------- Die ersten 25 ---------- */
  const rang = new Map((gewaehlt?.zeilen ?? []).map((x, i) => [x.key, x.rang ?? i + 1] as const));
  const platz = new Map((gewaehlt?.zeilen ?? []).map((x, i) => [x.key, i] as const));
  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "2.2em", art: "mi", titel: "Rang" },
    { k: "name", kopf: gewaehlt?.art === "team" ? "Team" : "Spieler", breite: "minmax(8em, 1fr)", art: "li", titel: gewaehlt?.art === "team" ? "Team" : "Spieler" },
    { k: "zusatz", kopf: "Wann und wo", breite: "minmax(8em, 1.35fr)", art: "li", titel: "Wann und wo" },
    { k: "wert", kopf: "Wert", breite: "5.6em", titel: gewaehlt?.titel ?? "Wert", erklaerung: gewaehlt?.erklaerung },
  ];
  const WERT: Record<string, (x: BlRekordZeile) => string | number> = {
    rang: (x) => rang.get(x.key)!,
    name: (x) => x.name,
    zusatz: (x) => x.zusatz,
    wert: (x) => x.wert,
  };
  const zeilen = sortiere(gewaehlt?.zeilen ?? [], WERT[sort.k] ?? WERT.rang!, sort.d, (a, b) => platz.get(a.key)! - platz.get(b.key)!);
  const liste = (
    <section className="bl-tafel" data-testid="bl-rekordliste" style={{ ["--sp" as string]: spalten.map((s) => s.breite).join(" ") }}>
      <header>
        <h2>{gewaehlt?.titel ?? "Rekordliste"}</h2>
        <small>{gewaehlt ? gewaehlt.erklaerung : ""}</small>
      </header>
      <div className="bl-roll">
        <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((a) => naechsterSort(a, k, k === "rang" || k === "name" || k === "zusatz"))} />
        <div className="bl-lr bl-lr--fuellt bl-lr--25">
          {zeilen.map((x) => (
            <div key={x.key} className={`bl-lz${x.teamId === ownTeamId ? " mein" : ""}`} data-testid="bl-rekord-zeile">
              <Tz className="mi" inhalt={andere(x) ? <TipInhalt titel={`Rang ${rang.get(x.key)}`} zeilen={[{ l: `Geteilt mit ${andere(x)}`, w: x.anzeige }]} /> : null}>
                <span className={`bl-rg r${rang.get(x.key)}`}>{rang.get(x.key)}</span>
              </Tz>
              <span className={`li${x.playerId && onSpieler ? " klick" : ""}`} onClick={oeffne(x)}>{bild(x)}<span className="bl-nm">{wer(x)}</span></span>
              <Tz className="li" inhalt={<TipInhalt titel={x.name} zeilen={[{ l: x.zusatz || "–", w: x.anzeige }]} />}>
                <span className="bl-nm bl-leise">{x.zusatz}</span>
              </Tz>
              <span className="punkte">{x.anzeige}</span>
            </div>
          ))}
          {zeilen.length === 0 ? <div className="bl-leer">Für diesen Rekord gibt es noch keinen Eintrag.</div> : null}
        </div>
      </div>
    </section>
  );

  /* ---------- rechts: Disziplinen, Legenden, Erfolge ---------- */
  const disziplinen = (
    <div className="bl-dzr">
      {daten.disziplinen.map(({ disziplin: d, spieler, teams: teamZeilen }) => {
        const l = art === "spieler" ? spieler : teamZeilen;
        const x = l[0];
        return (
          <Tz
            key={d.id}
            className={`bl-dzz${x && x.teamId === ownTeamId ? " mein" : ""}`}
            style={{ ["--bf" as string]: ACHSE_FARBE[d.achse] }}
            onClick={x ? oeffne(x) : undefined}
            inhalt={oben({ titel: `${d.name} · ${art === "spieler" ? "Spieler" : "Teams"}`, erklaerung: zeit === "ewig" ? "Die besten Saisons in dieser Disziplin (PP)." : art === "spieler" ? "Die besten Einsätze dieser Saison (PP)." : "Die besten Spieltage eines Teams in dieser Saison (PP).", zeilen: l }, 3)}
          >
            <DisziplinBild id={d.id} name={d.name} />
            <span className="bl-dzz-d">{d.name}</span>
            <span className="bl-dzz-wer">{x ? <>{bild(x)}<span>{wer(x)}</span>{andere(x) ? <i className="bl-gleich">+{andere(x)}</i> : null}</> : <span className="bl-m0">noch nicht gespielt</span>}</span>
            {/* Dieselbe Rundung wie Liste und Hover (02.01.): die Anzeige aus dem Modell, nicht eine eigene. */}
            <b>{x ? x.anzeige.replace(/ PP$/, "") : "–"}</b>
          </Tz>
        );
      })}
    </div>
  );

  return (
    <>
      {kacheln}
      <div className="bl-haupt bl-haupt--rekorde">
        {buch}
        {liste}
        <section className="bl-tafel" data-testid="bl-rekorde-rechts">
          <header>
            <h2>{rechts === "disziplin" ? "Je Disziplin" : rechts === "legenden" ? "Legenden" : "Erfolge"}</h2>
            <small>{rechts === "disziplin" ? (zeit === "ewig" ? "beste Saison, PP" : art === "spieler" ? "bester Einsatz, PP" : "bester Spieltag, PP") : ""}</small>
            {zeit === "ewig" ? (
              <Chips wahl={rechts} setze={setRechts} optionen={[{ id: "disziplin", text: "Disziplinen" }, { id: "legenden", text: "Legenden" }, { id: "erfolge", text: "Erfolge" }]} />
            ) : null}
            {rechts === "disziplin" ? <Chips wahl={art} setze={setArt} optionen={[{ id: "spieler", text: "Spieler" }, { id: "teams", text: "Teams" }]} /> : null}
          </header>
          {rechts === "disziplin" ? (
            disziplinen
          ) : rechts === "legenden" ? (
            <Legenden gameState={gameState} spielerModell={spielerModell} portraits={portraits} onSpieler={onSpieler} />
          ) : (
            <Erfolge gameState={gameState} categories={categories} ownTeamId={ownTeamId} onSpieler={onSpieler} />
          )}
        </section>
      </div>
    </>
  );
}

/* ---------- Legenden ---------- */
function Legenden({
  gameState,
  spielerModell,
  portraits,
  onSpieler,
}: {
  gameState: GameState;
  spielerModell: BlSpielerModell;
  portraits: (playerId: string, name: string) => { portraitSrc: string | null; initials: string };
  onSpieler?: (spielerId: string) => void;
}) {
  // Karriere-PP aus derselben Quelle wie die Spieler-Liste, sonst stehen für einen Spieler zwei Zahlen da.
  const bild = useMemo(() => {
    const pp = new Map<string, number>();
    for (const s of spielerModell.spieler) pp.set(s.playerId, (pp.get(s.playerId) ?? 0) + s.pp);
    const zeilen = buildLeagueRecordsHallOfFame(gameState).legendaryPlayers.map((r) => ({ ...r, totalPps: pp.get(r.playerId) ?? r.totalPps }));
    return buildLeagueLegends(gameState, zeilen.sort((a, b) => b.totalPps - a.totalPps));
  }, [gameState, spielerModell.spieler]);
  const zeile = (k: LegendCandidate) => (
    <div key={k.playerId} className={`bl-leg-z${k.istLegende ? " ist" : ""}`} onClick={onSpieler ? () => onSpieler(k.playerId) : undefined}>
      <Tz
        className="bl-leg-kopf"
        inhalt={
          <TipInhalt
            titel={`${k.playerName} · ${k.istLegende ? "Legende" : "Anwärter"}`}
            zeilen={k.criteria.map((c) => ({ l: <>{c.erfuellt ? "✓" : "✗"} {c.label} · <small>{c.erklaerung}</small></>, w: c.stand }))}
            fuss={`${k.appearances} Einsätze, ${z(k.totalPps)} PP in ${k.seasonsPlayed} ${k.seasonsPlayed === 1 ? "Saison" : "Saisons"}.`}
          />
        }
      >
        <PortraitLink s={portraits(k.playerId, k.playerName)} playerId={k.playerId} />
        <span className="bl-leg-wer">
          <b>{k.playerName}</b>
          <span>{k.teamName ?? "ohne Team"} · {z(k.totalPps)} PP</span>
        </span>
      </Tz>
      <span className="bl-punkte">
        {k.criteria.map((c) => (
          <Tz key={c.id} inhalt={<TipInhalt titel={`${c.label} · ${c.erfuellt ? "erfüllt" : "offen"}`} zeilen={[{ l: c.erklaerung, w: c.stand }]} />}>
            <i className={c.erfuellt ? "an" : ""} />
          </Tz>
        ))}
      </span>
    </div>
  );
  return (
    <div className="bl-leg-liste">
      <Tz
        className="bl-leg-regel"
        inhalt={
          <TipInhalt
            titel="Wer wird Legende?"
            zeilen={[]}
            fuss={`Legende wird, wer in ${LEGEND_MIN_SEASONS} Saisons gespielt hat und dazu ${LEGEND_RULE.zusaetzlichMindestens} weitere der fünf Punkte erfüllt.${bild.aktuelleSaison < bild.moeglichAbSaison ? ` Frühestens in Saison ${bild.moeglichAbSaison}.` : ""}`}
          />
        }
      >
        Kreise: Dauer · Volumen · Dominanz · Auszeichnung · Einzigartigkeit
      </Tz>
      {bild.legends.length ? <h5>Legenden</h5> : null}
      {bild.legends.slice(0, 10).map(zeile)}
      {bild.anwaerter.length ? <h5>Anwärter</h5> : null}
      {bild.anwaerter.map(zeile)}
      {bild.legends.length + bild.anwaerter.length === 0 ? <div className="bl-leer">Noch hat niemand gepunktet.</div> : null}
    </div>
  );
}

/* ---------- Erfolge des eigenen Teams ---------- */
function Erfolge({
  gameState,
  categories,
  ownTeamId,
  onSpieler,
}: {
  gameState: GameState;
  categories: LeagueLeaderCategory[];
  ownTeamId: string | null;
  onSpieler?: (spielerId: string) => void;
}) {
  const bild = useMemo(() => buildLeagueAchievements({ gameState, categories, selectedTeamId: ownTeamId }), [gameState, categories, ownTeamId]);
  if (!bild.hasTeam || bild.achievements.length === 0) return <div className="bl-leer">Erfolge gibt es für das eigene Team.</div>;
  const gruppen = [...new Set(bild.achievements.map((a) => a.group))];
  const zeile = (a: LeagueAchievement) => {
    const da = a.state === "reached";
    const tip: ReactNode[] = [a.description, a.contextLabel].filter(Boolean);
    return (
      <Tz
        key={a.id}
        className={`bl-erf${da ? " da" : ""}`}
        onClick={a.playerId && onSpieler ? () => onSpieler(a.playerId!) : undefined}
        inhalt={
          <TipInhalt
            titel={a.label}
            zeilen={[
              ...(a.detail ? [{ l: "Erreicht mit", w: a.detail }] : []),
              ...(a.progressLabel ? [{ l: "Stand", w: a.progressLabel }] : []),
              ...(a.targetLabel ? [{ l: "Ziel", w: a.targetLabel.replace(/^Ziel: /, "") }] : []),
            ]}
            fuss={tip.join(" · ")}
          />
        }
      >
        <Medaille farbe={da ? "gold" : "silber"} />
        <span>{a.label}</span>
        <small>{da ? "erreicht" : (a.progressLabel ?? "offen")}</small>
      </Tz>
    );
  };
  return (
    <div className="bl-leg-liste">
      <p>{bild.teamName}: {bild.reachedCount} von {bild.totalCount} erreicht.</p>
      {gruppen.map((g) => (
        <div key={g} className="bl-erf-gr">
          <h5>{getLeagueAchievementGroupLabel(g)}</h5>
          {bild.achievements.filter((a) => a.group === g).map(zeile)}
        </div>
      ))}
    </div>
  );
}
