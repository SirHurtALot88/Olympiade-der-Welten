"use client";

/**
 * BESTENLISTE, Awards der Saison: Saison-Wahl mit Meister und MVP, darunter entweder die Auszeichnungen (je Award die ersten drei,
 * All-Star-Team, Team-Awards, „Wer hat wie viele geholt“) oder die Disziplin-Medaillen mit Preisgeld (AwardsMedaillen).
 * Vorlage: public/mockups/bestenlisten-22-12/saison-awards.html (PR 3062); Award-Namen nach dem Katalog des Spiels.
 */
import { useMemo, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import AwardsMedaillen from "@/app/foundation/bestenliste/AwardsMedaillen";
import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  Medaille,
  Pokal,
  Portrait,
  S,
  TipInhalt,
  Tz,
  oderStrich,
  z,
  type TeamKurz,
  type TipZeile,
  WappenLink,
  PortraitLink,
} from "@/app/foundation/bestenliste/teile";
import { awardDef, awardEmblemSrc, SPIELER_AWARDS } from "@/lib/awards/awards-katalog";
import type { AwardsZeile } from "@/lib/awards/awards-typen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { AWARD_PUNKTE, PODEST_PUNKTE_TEXT, podestPunkte } from "@/lib/foundation/medaillen-punkte";
import { awardSaisonKoepfe, baueAbgeschlosseneAwardSaison, baueLaufendeAwardSaison, mitSaisonPp, type BlAwardSaison } from "@/lib/foundation/bestenlisten/awards-modell";
import { BL_ACHSEN, BL_ACHSE_LABEL, type BlAchse } from "@/lib/foundation/bestenlisten/saisons";
import type { BlSpieler, BlSpielerModell } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlTeamModell, BlTeamSaison } from "@/lib/foundation/bestenlisten/team-modell";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type AwardsAnsicht = "awards" | "medaillen";

type Props = {
  gameState: GameState;
  modell: BlSpielerModell;
  teamModell: BlTeamModell;
  teams: Map<string, TeamKurz>;
  ownTeamId: string | null;
  ansicht: AwardsAnsicht;
  onSpieler?: (spielerId: string) => void;
};

type Person = Pick<BlSpieler, "portraitSrc" | "initials"> & { name: string; klasse: string };
type TeamStand = { teamId: string; s: BlTeamSaison };

const MED = ["gold", "silber", "bronze"] as const;
const AWARD_WERT = new Map(AWARD_PUNKTE.map((a) => [a.awardId, a.punkte] as const));
const KARTEN = SPIELER_AWARDS.filter((a) => a.vergeben && a.id !== "allstar");

/** Wert eines Awards mit Einheit, wie ihn die Vergabe gerechnet hat. */
function awardWertText(zeile: AwardsZeile): { wert: string; einheit: string } {
  switch (zeile.awardId) {
    case "mip":
      return { wert: `+${z(zeile.wert)}`, einheit: "Attr." };
    case "spieltag":
      return { wert: String(zeile.wert), einheit: zeile.wert === 1 ? "Tag" : "Tage" };
    case "schnaeppchen":
      return { wert: z(zeile.wert, 2), einheit: "PP je C" };
    case "comeback":
      return { wert: z(zeile.wert, 2), einheit: "PP je Eins." };
    case "fanliebling":
      return { wert: z(zeile.wert, 2), einheit: "C" };
    case "eisern":
      return { wert: String(zeile.wert), einheit: "Einsätze" };
    default:
      return { wert: z(zeile.wert), einheit: "PP" };
  }
}

const nachStufeUndWert = (a: AwardsZeile, b: AwardsZeile) => a.stufe - b.stufe || b.wert - a.wert;

export default function Awards({ gameState, modell, teamModell, teams, ownTeamId, ansicht, onSpieler }: Props) {
  const [wahl, setWahl] = useState<number | null>(null);
  const [alle, setAlle] = useState(false);

  const koepfe = useMemo(() => awardSaisonKoepfe(gameState, modell.saisons), [gameState, modell.saisons]);
  const jeSaison = useMemo(
    () => new Map<number, BlAwardSaison>(koepfe.map((k) => [k.nr, mitSaisonPp(k.schnappschuss ? baueAbgeschlosseneAwardSaison(k) : baueLaufendeAwardSaison(gameState, k.nr), modell)])),
    [gameState, koepfe, modell],
  );
  // Vorgabe: die laufende Saison (Zwischenstand), vor dem ersten Spieltag die letzte abgeschlossene.
  const vorgabe = modell.saisons.gespielt > 0 || koepfe.length < 2 ? koepfe[koepfe.length - 1]!.nr : koepfe[koepfe.length - 2]!.nr;
  const nr = wahl != null && jeSaison.has(wahl) ? wahl : vorgabe;
  const saison = jeSaison.get(nr)!;

  const personen = useMemo(() => {
    const m = new Map<string, Person>();
    for (const s of modell.spieler) {
      for (const x of s.saisons) m.set(`${s.playerId}:${x.nr}`, s);
      if (!m.has(s.playerId)) m.set(s.playerId, s);
    }
    return { m, spielerById: new Map(gameState.players.map((p) => [p.id, p] as const)) };
  }, [modell.spieler, gameState.players]);
  const person = (playerId: string, saisonNr: number): Person => {
    const bekannt = personen.m.get(`${playerId}:${saisonNr}`) ?? personen.m.get(playerId);
    if (bekannt) return bekannt;
    const p = personen.spielerById.get(playerId);
    const name = p?.name ?? "Unbekannt";
    return { name, klasse: p?.className ?? "", portraitSrc: p ? getPlayerPortraitMediaModel(p).thumbSrc : null, initials: getPlayerPortraitInitials(name) };
  };
  const teamName = (id: string | null | undefined) => (id ? (teams.get(id)?.name ?? id) : "ohne Team");

  /** Tabelle je Liga und Saison (1. zuerst). Ohne Ligen steht alles unter Liga 1. */
  const tabellen = useMemo(() => {
    const m = new Map<number, Record<1 | 2, TeamStand[]>>();
    for (const t of teamModell.teams) {
      for (const s of t.saisons) {
        let e = m.get(s.nr);
        if (!e) m.set(s.nr, (e = { 1: [], 2: [] }));
        e[s.liga === 2 ? 2 : 1].push({ teamId: t.teamId, s });
      }
    }
    for (const e of m.values()) for (const l of [1, 2] as const) e[l].sort((a, b) => (a.s.rang ?? 999) - (b.s.rang ?? 999) || b.s.punkte - a.s.punkte);
    return m;
  }, [teamModell.teams]);

  const mvpVon = (s: BlAwardSaison) => s.spieler?.find((x) => x.awardId === "mvp" && x.stufe === 1) ?? null;

  const saisonWahl = (
    <section className="bl-swahl" data-testid="bl-saisonwahl">
      {koepfe.map((k) => {
        const s = jeSaison.get(k.nr)!;
        const t = tabellen.get(k.nr);
        const erster = t?.[1][0];
        const zweite = teamModell.zweiLigen ? t?.[2][0] : undefined;
        const mvp = mvpVon(s);
        const lauf = k.laufend;
        const hatPunkte = !lauf || modell.saisons.gespielt > 0;
        return (
          <Tz
            key={k.nr}
            className={`bl-sw${k.nr === nr ? " an" : ""}`}
            onClick={() => setWahl(k.nr)}
            inhalt={
              <TipInhalt
                titel={lauf ? `Saison ${k.nr} · läuft` : `Saison ${k.nr}`}
                zeilen={[
                  ...(erster && hatPunkte ? [{ l: lauf ? "Tabellenspitze Liga 1" : "Meister", w: `${teamName(erster.teamId)} · ${erster.s.punkte} Punkte` }] : []),
                  ...(zweite && hatPunkte ? [{ l: lauf ? "Tabellenspitze Liga 2" : "Meister der Liga 2", w: `${teamName(zweite.teamId)} · ${zweite.s.punkte} Punkte` }] : []),
                  { l: lauf ? "Führt im Rennen um den MVP" : "MVP der Saison", w: mvp ? `${person(mvp.playerId, k.nr).name} · ${z(mvp.wert)} PP` : "–" },
                ]}
                fuss={lauf ? `Zwischenstand nach ${modell.saisons.gespielt} von ${modell.saisons.spieltageJeSaison} Spieltagen.` : "Anklicken zeigt die Awards dieser Saison."}
              />
            }
          >
            <b>S{k.nr}</b>
            <span className="bl-sw-text">
              <span className="bl-sw-m">
                {erster && hatPunkte ? <><WappenLink team={teams.get(erster.teamId)} teamId={erster.teamId} /><em><TeamLink id={erster.teamId}>{teamName(erster.teamId)}</TeamLink></em></> : <em>noch ohne Spieltag</em>}
              </span>
              <span className="bl-sw-v">
                {mvp ? <><PortraitLink s={person(mvp.playerId, k.nr)} playerId={mvp.playerId} /><em>{lauf ? "führt: " : "MVP "}<SpielerLink id={mvp.playerId}>{person(mvp.playerId, k.nr).name}</SpielerLink></em></> : <em>{lauf ? "Zwischenstand" : "kein MVP vergeben"}</em>}
              </span>
            </span>
          </Tz>
        );
      })}
    </section>
  );

  if (ansicht === "medaillen") {
    return (
      <>
        {saisonWahl}
        <AwardsMedaillen
          key={nr}
          saison={saison}
          disziplinen={modell.disziplinen}
          teams={teams}
          ligaVonTeam={new Map((teamModell.zweiLigen ? teamModell.teams : []).flatMap((t) => t.saisons.filter((s) => s.nr === nr && s.liga).map((s) => [t.teamId, s.liga!] as const)))}
          zweiLigen={teamModell.zweiLigen}
          ownTeamId={ownTeamId}
          spieltag={modell.saisons.gespielt}
        />
      </>
    );
  }

  const lauf = saison.laufend;
  const zeilenVon = (s: BlAwardSaison, awardId: string) => (s.spieler ?? []).filter((x) => x.awardId === awardId).sort(nachStufeUndWert);

  const leerText = (awardId: string): string => {
    const def = awardDef(awardId);
    if (!saison.spieler) return lauf ? "Dieser Spielstand vergibt keine Awards." : "In dieser Saison nicht vergeben.";
    if (def?.abSaison && saison.nr < def.abSaison) return `Wird ab Saison ${def.abSaison} vergeben.`;
    if (lauf && modell.saisons.gespielt === 0) return "Noch kein Spieltag gewertet.";
    if (awardId === "mip") return "Niemand hat sich bisher verbessert.";
    if (awardId === "comeback") return "Niemand mit langer Verletzung und 5 Einsätzen danach.";
    if (awardId === "fanliebling") return "Ohne Werbegeld in diesem Spielstand.";
    return lauf ? "Noch niemand im Rennen." : "In dieser Saison nicht vergeben.";
  };

  /** Alle Sieger eines Awards über die Saisons (Hover auf dem Titel). */
  const siegerZeilen = (awardId: string): TipZeile[] =>
    koepfe.map((k) => {
      const q = zeilenVon(jeSaison.get(k.nr)!, awardId)[0];
      if (!q) return { l: `${S(k.nr)} · nicht vergeben`, w: "–" };
      const w = awardWertText(q);
      return { l: `${S(k.nr)}${k.laufend ? " (läuft)" : ""} · ${person(q.playerId, k.nr).name} · ${teamName(q.teamId)}`, w: `${w.wert} ${w.einheit}` };
    });

  const spielerSaisonTip = (zeile: AwardsZeile, label: string) => {
    const p = person(zeile.playerId, saison.nr);
    const bl = modell.spieler.find((s) => s.playerId === zeile.playerId && s.saisons.some((x) => x.nr === saison.nr));
    const x = bl?.saisons.find((y) => y.nr === saison.nr);
    const w = awardWertText(zeile);
    return (
      <TipInhalt
        titel={`${p.name} · ${S(saison.nr)}`}
        zeilen={[
          { l: label, w: `${w.wert} ${w.einheit}`, summe: true },
          { l: "Team", w: teamName(zeile.teamId) },
          ...(p.klasse ? [{ l: "Klasse", w: p.klasse }] : []),
          ...(x
            ? [
                { l: "Einsätze", w: x.e },
                { l: "Player Points", w: z(x.pp) },
                { l: "Ø je Einsatz", w: x.e ? z(x.pp / x.e, 2) : "–" },
                { l: "Gold, Silber, Bronze", w: <><Medaille farbe="gold" /> {x.plaetze.gold ?? "–"} <Medaille farbe="silber" /> {x.plaetze.silber ?? "–"} <Medaille farbe="bronze" /> {x.plaetze.bronze ?? "–"}</> },
                { l: "Medaillenpunkte", w: z(x.mp) },
              ]
            : []),
        ]}
        fuss={awardDef(zeile.awardId)?.kriterium}
      />
    );
  };

  const oeffne = (playerId: string) => (onSpieler ? () => onSpieler(playerId) : undefined);

  const karte = (def: (typeof KARTEN)[number]) => {
    const liste = zeilenVon(saison, def.id);
    const punkte = AWARD_WERT.get(def.id);
    const [q, ...rest] = liste;
    const mein = liste.some((x) => x.teamId === ownTeamId);
    const kopf = (
      <Tz
        className="bl-aw-kopf"
        ausrichtung="links"
        inhalt={<TipInhalt titel={`${def.label} · alle Sieger`} zeilen={siegerZeilen(def.id)} fuss={def.kriterium} />}
      >
        <OptimizedMediaImage src={awardEmblemSrc(def.emblem, 1)} alt="" className="bl-aw-emblem" loading="eager" fallback={<span className="bl-aw-emblem" />} />
        <span className="bl-ul">{def.label}</span>
        {punkte ? <em>{punkte} P</em> : null}
      </Tz>
    );
    if (!q) {
      return (
        <div className="bl-aw" key={def.id}>
          {kopf}
          <div className="bl-aw-keins">{leerText(def.id)}</div>
        </div>
      );
    }
    const p = person(q.playerId, saison.nr);
    const w = awardWertText(q);
    return (
      <div className={`bl-aw${mein ? " mein" : ""}`} key={def.id}>
        {kopf}
        <Tz
          className="bl-a1"
          onClick={oeffne(q.playerId)}
          inhalt={
            <TipInhalt
              titel={`${def.label} · ${lauf ? `Zwischenstand nach ${modell.saisons.gespielt} Spieltagen` : S(saison.nr)}`}
              zeilen={[
                ...liste.slice(0, 3).map((x, i) => ({ l: <><Medaille farbe={MED[i]!} />{i + 1}. {person(x.playerId, saison.nr).name} · {teamName(x.teamId)}</>, w: `${awardWertText(x).wert} ${awardWertText(x).einheit}` })),
                ...(rest.length ? [{ l: "Vorsprung auf Platz 2", w: z(q.wert - rest[0]!.wert, def.id === "schnaeppchen" || def.id === "comeback" || def.id === "fanliebling" ? 2 : 1), summe: true }] : []),
                ...(def.moral ? [{ l: "Sieger: Moral und Werbewert", w: `+${def.moral[0]} / +${def.werbewert?.[0] ?? 0}` }] : []),
              ]}
              fuss={`${def.kriterium}${punkte ? ` Der Sieger bekommt ${punkte} Punkte in der ewigen Rangliste.` : ""}${lauf ? " Vergeben wird am Saisonende." : ""}`}
            />
          }
        >
          <Portrait s={p} />
          <span className="bl-a1-wer">
            <b>{p.name}</b>
            <span><WappenLink team={teams.get(q.teamId ?? "")} teamId={q.teamId} /><TeamLink id={q.teamId}>{teamName(q.teamId)}</TeamLink></span>
          </span>
          <span className="bl-a1-w">
            <b>{w.wert}</b>
            <small>{w.einheit}</small>
          </span>
        </Tz>
        {rest.slice(0, 2).map((x, i) => (
          <Tz key={x.playerId} className="bl-a2" onClick={oeffne(x.playerId)} inhalt={spielerSaisonTip(x, def.label)}>
            <Medaille farbe={MED[i + 1]!} />
            <span>{person(x.playerId, saison.nr).name}</span>
            <b>{awardWertText(x).wert}</b>
          </Tz>
        ))}
      </div>
    );
  };

  /* ---------- Meiste Auszeichnungen ---------- */
  const meiste = (() => {
    const m = new Map<string, { playerId: string; teamId: string | null; n: number; liste: TipZeile[] }>();
    for (const x of saison.spieler ?? []) {
      const gewonnen = x.stufe === 1 || x.awardId === "allstar";
      if (!gewonnen) continue;
      const e = m.get(x.playerId) ?? { playerId: x.playerId, teamId: x.teamId, n: 0, liste: [] };
      e.n += 1;
      e.liste.push({ l: awardDef(x.awardId)?.label ?? x.awardId, w: x.awardId === "allstar" ? `${x.stufe}. Team` : "1." });
      m.set(x.playerId, e);
    }
    const l = [...m.values()].sort((a, b) => b.n - a.n || person(a.playerId, saison.nr).name.localeCompare(person(b.playerId, saison.nr).name, "de")).slice(0, 3);
    const tip = (e: (typeof l)[number]) => <TipInhalt titel={`${person(e.playerId, saison.nr).name} · ${S(saison.nr)}`} zeilen={[...e.liste, { l: "Auszeichnungen", w: e.n, summe: true }]} fuss="Gezählt werden erste Plätze und jede All-Star-Wahl." />;
    const [q, ...rest] = l;
    return (
      <div className="bl-aw">
        <span className="bl-aw-kopf"><Pokal /><span className="bl-ul">Meiste Auszeichnungen</span></span>
        {q ? (
          <>
            <Tz className="bl-a1" onClick={oeffne(q.playerId)} inhalt={tip(q)}>
              <Portrait s={person(q.playerId, saison.nr)} />
              <span className="bl-a1-wer">
                <b>{person(q.playerId, saison.nr).name}</b>
                <span><WappenLink team={teams.get(q.teamId ?? "")} teamId={q.teamId} /><TeamLink id={q.teamId}>{teamName(q.teamId)}</TeamLink></span>
              </span>
              <span className="bl-a1-w"><b>{q.n}</b><small>Awards</small></span>
            </Tz>
            {rest.map((e, i) => (
              <Tz key={e.playerId} className="bl-a2" onClick={oeffne(e.playerId)} inhalt={tip(e)}>
                <Medaille farbe={MED[i + 1]!} />
                <span>{person(e.playerId, saison.nr).name}</span>
                <b>{e.n}</b>
              </Tz>
            ))}
          </>
        ) : (
          <div className="bl-aw-keins">{leerText("mvp")}</div>
        )}
      </div>
    );
  })();

  /* ---------- All-Star-Team ---------- */
  const allstar = (
    <section className="bl-tafel" data-testid="bl-allstar">
      <header>
        <h2>All-Star-Team</h2>
        <small>je Farbe First, Second, Third · je {AWARD_WERT.get("allstar")} Punkte</small>
      </header>
      {zeilenVon(saison, "allstar").length ? (
        <div className="bl-stars">
          {BL_ACHSEN.map((a: BlAchse) => (
            <div key={a} style={{ ["--bf" as string]: ACHSE_FARBE[a] }}>
              <h5>{BL_ACHSE_LABEL[a]}</h5>
              {zeilenVon(saison, "allstar").some((x) => x.farbe === a) ? null : <span className="bl-stars-leer">noch kein Spiel in {BL_ACHSE_LABEL[a]}</span>}
              {zeilenVon(saison, "allstar")
                .filter((x) => x.farbe === a)
                .map((x) => {
                  const p = person(x.playerId, saison.nr);
                  return (
                    <Tz key={x.playerId} className={`bl-star${x.teamId === ownTeamId ? " mein" : ""}`} onClick={oeffne(x.playerId)} inhalt={spielerSaisonTip(x, `${x.stufe === 1 ? "First" : x.stufe === 2 ? "Second" : "Third"} Team ${BL_ACHSE_LABEL[a]}`)}>
                      <Medaille farbe={MED[x.stufe - 1]!} />
                      <Portrait s={p} />
                      <span className="bl-star-wer">
                        <b>{p.name}</b>
                        <span><WappenLink team={teams.get(x.teamId ?? "")} teamId={x.teamId} />{z(x.wert)} PP</span>
                      </span>
                    </Tz>
                  );
                })}
            </div>
          ))}
        </div>
      ) : (
        <div className="bl-leer">{leerText("allstar")}</div>
      )}
    </section>
  );

  /* ---------- Team-Awards ---------- */
  type TeamEintrag = { teamId: string; wert: string; kurz?: string };
  type TeamAward = { id: string; name: string; einheit: string; erklaerung: string; achse?: BlAchse; plaetze: TeamEintrag[] };
  const teamAwardsVon = (s: BlAwardSaison): TeamAward[] => {
    const t = tabellen.get(s.nr);
    const gespielt = !s.laufend || modell.saisons.gespielt > 0;
    const tabelle = (l: 1 | 2): TeamEintrag[] => (gespielt ? (t?.[l] ?? []).slice(0, 3).map((x) => ({ teamId: x.teamId, wert: `${x.s.punkte}` })) : []);
    const spiegel = (l: 1 | 2): TeamEintrag[] => {
      const n = new Map<string, [number, number, number]>();
      for (const m of s.medaillen?.medaillen ?? []) {
        if (m.liga !== l) continue;
        const e = n.get(m.teamId) ?? [0, 0, 0];
        e[m.platz - 1] += 1;
        n.set(m.teamId, e);
      }
      return [...n.entries()]
        .sort((a, b) => podestPunkte(...b[1]) - podestPunkte(...a[1]) || b[1][0] - a[1][0] || b[1][1] - a[1][1] || teamName(a[0]).localeCompare(teamName(b[0]), "de"))
        .slice(0, 3)
        .map(([teamId, [g, si, b]]) => ({ teamId, wert: `${g}·${si}·${b}` }));
    };
    const farbe = (a: BlAchse): TeamEintrag[] =>
      (s.medaillen?.farbMeister ?? []).filter((f) => f.farbe === a).sort((x, y) => x.liga - y.liga).slice(0, 3).map((f) => ({ teamId: f.teamId, wert: z(f.punkte), kurz: `L${f.liga}` }));
    const zwei = teamModell.zweiLigen;
    return [
      { id: "meister", name: s.laufend ? "Tabellenspitze" + (zwei ? " Liga 1" : "") : "Meisterschale", einheit: "Punkte", erklaerung: "Die ersten drei der Abschlusstabelle.", plaetze: tabelle(1) },
      ...(zwei ? [{ id: "meister2", name: s.laufend ? "Tabellenspitze Liga 2" : "Meister der Liga 2", einheit: "Punkte", erklaerung: "Die ersten drei der Abschlusstabelle der Liga 2.", plaetze: tabelle(2) }] : []),
      { id: "spiegel1", name: "Medaillenspiegel" + (zwei ? " Liga 1" : ""), einheit: "G·S·B", erklaerung: `Disziplin-Medaillen der Saison nach Punkten: ${PODEST_PUNKTE_TEXT}.`, plaetze: spiegel(1) },
      ...(zwei ? [{ id: "spiegel2", name: "Medaillenspiegel Liga 2", einheit: "G·S·B", erklaerung: "Disziplin-Medaillen der Liga 2.", plaetze: spiegel(2) }] : []),
      ...BL_ACHSEN.filter((a) => farbe(a).length > 0).map((a) => ({ id: `farbe-${a}`, name: `Farb-Meister ${BL_ACHSE_LABEL[a]}`, einheit: "Punkte", achse: a, erklaerung: "Die meisten Ergebnispunkte in den Disziplinen der Farbe, je Liga.", plaetze: farbe(a) })),
    ];
  };
  const teamAwards = teamAwardsVon(saison);
  const teamAwardsTafel = (
    <section className="bl-tafel" data-testid="bl-teamawards">
      <header>
        <h2>Awards der Teams</h2>
        <small>{lauf ? "Stand heute" : `Saison ${saison.nr}`}</small>
      </header>
      <div className="bl-tm">
        <div className="bl-tm-kopf">
          <span>Award</span>
          {MED.map((f, i) => <span key={f}><Medaille farbe={f} />{i + 1}. Platz</span>)}
        </div>
        {teamAwards.map((aw) => (
          <div className="bl-tm-zeile" key={aw.id}>
            <Tz
              className="bl-tm-name"
              ausrichtung="links"
              inhalt={
                <TipInhalt
                  titel={`${aw.name} · alle Saisons`}
                  zeilen={koepfe.map((k) => {
                    const q = teamAwardsVon(jeSaison.get(k.nr)!).find((x) => x.id === aw.id)?.plaetze[0];
                    return { l: `${S(k.nr)}${k.laufend ? " (läuft)" : ""} · ${q ? teamName(q.teamId) : "nicht vergeben"}`, w: q ? `${q.wert} ${aw.einheit}` : "–" };
                  })}
                  fuss={aw.erklaerung}
                />
              }
            >
              {aw.achse ? <AchsenStrich achse={aw.achse} /> : null}
              <span>{aw.name}</span>
              <small>{aw.einheit}</small>
            </Tz>
            {[0, 1, 2].map((i) => {
              const q = aw.plaetze[i];
              if (!q) return <span key={i} className="bl-m0">–</span>;
              return (
                <Tz key={i} className={`bl-tm-z${q.teamId === ownTeamId ? " mein" : ""}`} inhalt={<TipInhalt titel={`${aw.name} · ${S(saison.nr)}`} zeilen={[{ l: teamName(q.teamId), w: `${q.wert} ${aw.einheit}` }]} fuss={aw.erklaerung} />}>
                  <WappenLink team={teams.get(q.teamId)} teamId={q.teamId} />
                  <span><TeamLink id={q.teamId}>{teamName(q.teamId)}</TeamLink></span>
                  <b>{q.kurz ? <small>{q.kurz} </small> : null}{q.wert}</b>
                </Tz>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );

  /* ---------- Wer hat wie viele geholt ---------- */
  type Eintrag = { s: number; a: string; w: ReactNode; platz: 1 | 2 | 3; art: "Spieler" | "All-Star" | "Team" };
  type Zahl = { teamId: string; g: number; si: number; br: number; liste: Eintrag[] };
  const spiegel = (() => {
    const m = new Map<string, Zahl>();
    const buche = (teamId: string, e: Eintrag) => {
      const z = m.get(teamId) ?? m.set(teamId, { teamId, g: 0, si: 0, br: 0, liste: [] }).get(teamId)!;
      if (e.platz === 1) z.g += 1;
      else if (e.platz === 2) z.si += 1;
      else z.br += 1;
      z.liste.push(e);
    };
    const saisonsZaehlen = alle ? koepfe.filter((k) => !k.laufend).map((k) => jeSaison.get(k.nr)!) : [saison];
    for (const s of saisonsZaehlen) {
      for (const x of s.spieler ?? []) {
        if (!x.teamId) continue;
        // All-Star: First, Second und Third Team zählen wie Gold, Silber und Bronze.
        buche(x.teamId, { s: s.nr, a: awardDef(x.awardId)?.label ?? x.awardId, w: person(x.playerId, s.nr).name, platz: x.stufe, art: x.awardId === "allstar" ? "All-Star" : "Spieler" });
      }
      for (const aw of teamAwardsVon(s)) {
        aw.plaetze.forEach((q, i) => {
          // Farb-Meister: jeder Eintrag ist ein Titel (je Liga einer), sonst zählt der Platz.
          if (i < 3) buche(q.teamId, { s: s.nr, a: aw.name, w: "Team", platz: aw.achse ? 1 : ((i + 1) as 1 | 2 | 3), art: "Team" });
        });
      }
    }
    return [...m.values()]
      .map((x) => ({ ...x, n: podestPunkte(x.g, x.si, x.br) }))
      .sort((a, b) => b.n - a.n || b.g - a.g || b.si - a.si || teamName(a.teamId).localeCompare(teamName(b.teamId), "de"));
  })();
  const spiegelTip = (x: (typeof spiegel)[number]) => {
    const platzName = ["gold", "silber", "bronze"] as const;
    const nachPlatz = [...x.liste].sort((a, b) => a.platz - b.platz);
    const zeilen: TipZeile[] = alle
      ? [...nachPlatz.reduce((m, e) => m.set(`${e.platz}|${e.a}`, [(m.get(`${e.platz}|${e.a}`)?.[0] ?? 0) + 1, e] as [number, Eintrag]), new Map<string, [number, Eintrag]>()).values()]
          .slice(0, 12)
          .map(([c, e]) => ({ l: <><Medaille farbe={platzName[e.platz - 1]!} />{e.a}</>, w: `${c} ×` }))
      : nachPlatz.slice(0, 14).map((e) => ({ l: <><Medaille farbe={platzName[e.platz - 1]!} />{e.a}</>, w: e.w }));
    const gezeigt = alle ? 12 : 14;
    const rest = (alle ? new Set(nachPlatz.map((e) => `${e.platz}|${e.a}`)).size : nachPlatz.length) - gezeigt;
    if (rest > 0) zeilen.push({ l: `${rest} weitere`, w: "" });
    const je = (art: Eintrag["art"]) => x.liste.filter((e) => e.art === art).length;
    return (
      <TipInhalt
        titel={`Awards · ${teamName(x.teamId)}`}
        zeilen={[...zeilen, { l: "Punkte", w: x.n, summe: true }]}
        fuss={`${PODEST_PUNKTE_TEXT}. Spieler-Awards ${je("Spieler")}, All-Star-Plätze ${je("All-Star")}, Team-Awards ${je("Team")}${alle ? " in allen abgeschlossenen Saisons" : ""}.`}
      />
    );
  };
  const SP_KOEPFE: Array<[ReactNode, string, string]> = [
    ["#", "Rang", "Nach Punkten, bei Gleichstand nach Gold, dann Silber."],
    ["Team", "Team", "Wappen und Name."],
    [<Medaille key="g" farbe="gold" />, "Erste Plätze", "Erste Plätze bei Spieler-Awards, First All-Star Team und Team-Awards. Je 3 Punkte."],
    [<Medaille key="s" farbe="silber" />, "Zweite Plätze", "Zweite Plätze, Second All-Star Team. Je 2 Punkte."],
    [<Medaille key="b" farbe="bronze" />, "Dritte Plätze", "Dritte Plätze, Third All-Star Team. Je 1 Punkt."],
    ["Punkte", "Punkte", `${PODEST_PUNKTE_TEXT}.`],
  ];
  const werTafel = (
    <section className="bl-tafel" data-testid="bl-wer" style={{ ["--sp" as string]: "1.7em minmax(7em, 1fr) 2.4em 2.4em 2.4em 3.6em" }}>
      <header>
        <h2>Wer hat wie viele</h2>
        <small>{PODEST_PUNKTE_TEXT}</small>
        <Chips label="" wahl={alle ? "alle" : "saison"} setze={(w) => setAlle(w === "alle")} optionen={[{ id: "saison", text: lauf ? "Stand heute" : `Saison ${saison.nr}` }, { id: "alle", text: "Alle Saisons" }]} />
      </header>
      <div className="bl-roll">
        <div className="bl-lk bl-kp">
          {SP_KOEPFE.map(([k, titel, fuss], i) => (
            <Tz key={i} className={`starr${i === 1 ? " li" : ""}${i === 0 ? " mi" : ""}`} inhalt={<TipInhalt titel={titel} zeilen={[]} fuss={fuss} />}>{k}</Tz>
          ))}
        </div>
        <div className="bl-lr">
          {spiegel.map((x, i) => (
            <Tz key={x.teamId} className={`bl-lz${x.teamId === ownTeamId ? " mein" : ""}`} inhalt={spiegelTip(x)}>
              <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
              <span className="li"><WappenLink team={teams.get(x.teamId)} teamId={x.teamId} /><span className="bl-nm"><TeamLink id={x.teamId}>{teamName(x.teamId)}</TeamLink></span></span>
              <span>{oderStrich(x.g)}</span>
              <span>{oderStrich(x.si)}</span>
              <span>{oderStrich(x.br)}</span>
              <span className="sortsp">{x.n}</span>
            </Tz>
          ))}
          {spiegel.length === 0 ? <div className="bl-leer">{alle ? "Noch keine abgeschlossene Saison." : "Noch keine Awards in dieser Saison."}</div> : null}
        </div>
      </div>
    </section>
  );

  return (
    <>
      {saisonWahl}
      <div className="bl-awards">
        <section className="bl-tafel" data-testid="bl-spielerawards">
          <header>
            <h2>Awards der Spieler</h2>
            <small>{lauf ? `Zwischenstand nach ${modell.saisons.gespielt} von ${modell.saisons.spieltageJeSaison} Spieltagen` : `Saison ${saison.nr}`} · je Award die ersten drei</small>
            <span className={`bl-schild${lauf ? " lauf" : ""}`}>{lauf ? "Im Rennen · vergeben wird am Saisonende" : "Abgeschlossen"}</span>
          </header>
          <div className="bl-karten">
            {KARTEN.map(karte)}
            {meiste}
          </div>
        </section>
        <div className="bl-unten">
          {allstar}
          {teamAwardsTafel}
          {werTafel}
        </div>
      </div>
    </>
  );
}
