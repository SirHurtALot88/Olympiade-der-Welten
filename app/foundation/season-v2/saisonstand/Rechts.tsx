"use client";

/**
 * SAISONSTAND, rechte Spalte: der nächste Spieltag mit allen Paarungen der Liga und das gewählte Team mit Lage und Restprogramm
 * (darüber „Deine Konkurrenten“, `Konkurrenten.tsx`). Vorlage: Mockup 22.12. Fremde Kader erscheinen nur als Rang (Scouting-Nebel).
 */
import type { ReactNode } from "react";

import { TipInhalt, Tz } from "@/app/foundation/bestenliste/teile";
import { formkartenStrafeSatz, type FormkartenStrafe } from "@/lib/season/form-card-penalty-service";
import { DIkon, mitVorzeichen, RangKaestchen, TeamWappen, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { SpielTip } from "@/app/foundation/season-v2/saisonstand/SpielTip";
import { restprogramme } from "@/lib/season/saisonstand-konkurrenten";
import { ordnePaarungen, type Paarung } from "@/lib/season/saisonstand-liga-modell";

/* ------------------------------------------------------------------ Nächster Spieltag ------------------------------------------------------------------ */

export function Spieltag({ ctx, paarungen, wahlId }: { ctx: SaisonKontext; paarungen: readonly Paarung[]; wahlId: string | null }) {
  const { naechster, modell } = ctx;
  if (!naechster || paarungen.length === 0) {
    return (
      <section className="bl-tafel ssn-spieltag" data-testid="ssm-naechster-gegner">
        <header><h2>{naechster ? `Spieltag ${naechster.nr}` : "Saison beendet"}</h2></header>
        <div className="ssn-wartet">{naechster ? "Für diesen Spieltag gibt es noch keine Paarungen." : "Alle Spieltage sind gewertet."}</div>
      </section>
    );
  }
  const n = modell.groesse;
  const { reihe, nah, ersterRest } = ordnePaarungen(paarungen, modell.nachId, wahlId);
  const [d1, d2] = naechster.disziplinen;
  return (
    <section className="bl-tafel ssn-spieltag" data-testid="ssm-naechster-gegner">
      <header>
        <h2>Spieltag {naechster.nr}</h2>
        <small>{naechster.disziplinen.map((d, i) => <span key={d.id}>{i > 0 ? " und " : ""}<DIkon d={d} />{d.name}</span>)}</small>
        <Tz
          className="ssn-schild"
          ausrichtung="rechts"
          inhalt={<TipInhalt titel="Balken in der Mitte" zeilen={[...(d1 ? [{ l: "Oben", w: d1.name }] : []), ...(d2 ? [{ l: "Unten", w: d2.name }] : []), { l: "Richtung", w: "zum stärkeren Kader" }, { l: "Länge", w: "Vorsprung im Stärke-Rang" }, { l: "Grün und rot", w: "Vorteil und Nachteil des gewählten Teams" }, { l: "Goldener Punkt", w: "höchstens 3 Punkte Abstand" }]} fuss="Oben steht das Spiel des gewählten Teams, darunter die seiner direkten Konkurrenten." />}
        >
          Kaderstärke
        </Tz>
      </header>
      <div className="ssn-paare">
        {reihe.map(([h, g], i) => {
          const a = modell.nachId.get(h);
          const b = modell.nachId.get(g);
          if (!a || !b) return null;
          const haupt = h === wahlId || g === wahlId;
          const tip = <SpielTip ctx={ctx} a={a} b={b} nr={naechster.nr} />;
          const zelle = (klasse: string, kind: ReactNode, waehlt?: string) => (
            <Tz className={klasse} inhalt={tip} onClick={waehlt ? () => ctx.waehle(waehlt) : undefined} ausrichtung="rechts">{kind}</Tz>
          );
          const balken = (d: (typeof naechster.disziplinen)[number]) => {
            const ra = a.disziplinRang[d.id];
            const rb = b.disziplinRang[d.id];
            // Positiv = der Gastgeber ist stärker (kleinerer Rang).
            const diff = ra && rb ? rb - ra : 0;
            const breite = `${Math.min(100, (Math.abs(diff) / Math.max(n - 1, 1)) * 100).toFixed(0)}%`;
            const ton = (links: boolean) => (!haupt ? "" : (h === wahlId) === links ? "gut" : "schlecht");
            return (
              <>
                <span className="li">{diff > 0 ? <b className={ton(true)} style={{ width: breite }} /> : null}</span>
                <DIkon d={d} />
                <span>{diff < 0 ? <b className={ton(false)} style={{ width: breite }} /> : null}</span>
              </>
            );
          };
          const name = (t: Team, klasse: string) => `${klasse}${nah(t.id) ? " kon" : ""}${t.zeile.isSelected ? " ich" : ""}`;
          return (
            <div key={`${h}-${g}`} className={`ssn-paar${haupt ? " haupt" : ""}${i === ersterRest ? " luft" : ""}`} data-testid="ssm-showdown-paarung">
              {zelle("rl", <RangKaestchen rang={a.platz} groesse={n} />)}
              {zelle(name(a, "nl"), <b>{a.zeile.teamName}</b>, h)}
              {zelle("mi", <TeamWappen team={a} />, h)}
              {zelle("mi", <span className="ssn-tor">{naechster.disziplinen.map((d) => <span className="ssn-torzeile" key={d.id}>{balken(d)}</span>)}</span>)}
              {zelle("mi", <TeamWappen team={b} />, g)}
              {zelle(name(b, "nr"), <b>{b.zeile.teamName}</b>, g)}
              {zelle("ssn-rechts", <RangKaestchen rang={b.platz} groesse={n} />)}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Gewähltes Team ------------------------------------------------------------------ */

/** So viele offene Spieltage zeigt das Restprogramm als Karten; der Rest steht im Hover. */
const KARTEN = 10;

export function TeamTafel({ ctx, team, duellSatz, strafe = null }: { ctx: SaisonKontext; team: Team; duellSatz: string | null; strafe?: FormkartenStrafe | null }) {
  const { modell, liga, linie, gespielt } = ctx;
  const teams = modell.teams;
  const n = modell.groesse;
  const hat = team.punkte != null && gespielt > 0;
  const erster = teams.at(0);
  const zweiter = teams.at(1);
  // Kästen wie im Mockup: Titel bzw. Aufstieg, die Linie darunter, und Tabelle gegen Kaderstärke.
  const linienTeam = teams[team.platz <= linie ? linie : linie - 1] ?? null;
  const k1: [string, ReactNode, string] | null = !hat
    ? null
    : liga === 1
      ? team.platz === 1
        ? ["Tabellenführer", mitVorzeichen(team.punkte! - (zweiter?.punkte ?? team.punkte!)), "vor Platz 2"]
        : ["Zum Titel", `−${zahl(team.abstand)}`, `hinter ${erster?.zeile.teamName ?? "Platz 1"}`]
      : team.platz <= linie
        ? ["Aufstiegsplatz", mitVorzeichen(team.punkte! - (teams[linie]?.punkte ?? team.punkte!)), `vor Platz ${linie + 1}`]
        : ["Zum Aufstieg", mitVorzeichen(team.punkte! - (teams[linie - 1]?.punkte ?? team.punkte!)), `zu Platz ${linie}`];
  const chance = ctx.grenzen.aufstiegChanceBis;
  const k2: [string, ReactNode, string] | null = !hat
    ? null
    : liga === 1
      ? linienTeam?.punkte == null
        ? null
        : team.platz <= linie
          ? [ctx.mitPlayoff ? "Vor der Relegation" : "Vor dem Abstieg", mitVorzeichen(team.punkte! - linienTeam.punkte), `vor Platz ${linie + 1}`]
          : ["Zum rettenden Platz", mitVorzeichen(team.punkte! - linienTeam.punkte), `zu Platz ${linie}`]
      : !ctx.mitPlayoff || teams[chance]?.punkte == null
        ? null
        : team.platz <= chance
          ? ["Aufstiegsspiele", mitVorzeichen(team.punkte! - teams[chance]!.punkte!), `vor Platz ${chance + 1}`]
          : ["Zu den Aufstiegsspielen", mitVorzeichen(team.punkte! - (teams[chance - 1]?.punkte ?? team.punkte!)), `zu Platz ${chance}`];
  const d = team.kaderRang == null || !hat ? null : team.kaderRang - team.platz;

  // Restprogramm: Stärke des Gegners als Tabellenplatz, vor dem ersten Spieltag als Rang der Kaderstärke.
  const { gegnerRang, schnitte, raenge: restRaenge } = restprogramme(modell, hat);
  const schnitt = schnitte.get(team.id) ?? null;
  const wort = hat ? "Platz" : "Stärke-Rang";

  return (
    <section className="bl-tafel ssn-team" data-testid="ssm-teamkarte">
      <div className="ssn-tkopf">
        <TeamWappen team={team} className="ssn-tlogo" />
        <div>
          <h2>{team.zeile.teamName}</h2>
          <small>
            {hat ? `Platz ${team.platz} · ${zahl(team.punkte)} Punkte` : "noch keine Wertung"}
            {team.zeile.isSelected ? " · dein Team" : ctx.manager(team.id) ? ` · Manager ${ctx.manager(team.id)}` : " · KI"}
            {duellSatz ? ` · ${duellSatz}` : ""}
          </small>
        </div>
        <button type="button" className="ssn-schild" onClick={() => ctx.onOpenTeam(team.id)}>Teamprofil ›</button>
      </div>
      <div className="ssn-bm" data-testid="ssm-steht-auf-dem-spiel">
        {[k1, k2].map((k, i) => (
          <div key={i}>
            <small>{k?.[0] ?? (i === 0 ? (liga === 1 ? "Zum Titel" : "Zum Aufstieg") : liga === 1 ? "Vor der Relegation" : "Aufstiegsspiele")}</small>
            <b>{k ? <>{k[1]} <small>{k[2]}</small></> : "–"}</b>
          </div>
        ))}
        <div>
          <small>Tabelle gegen Kader</small>
          <b className={d != null && d > 0 ? "hoch" : d != null && d < 0 ? "runter" : ""}>
            {d == null ? "–" : d > 0 ? `▲ +${d}` : d < 0 ? `▼ −${Math.abs(d)}` : "±0"}
            {team.kaderRang ? <small> Kader auf Rang {team.kaderRang}</small> : null}
          </b>
        </div>
      </div>
      {strafe && team.zeile.isSelected ? <p className="ssn-abzugsatz" data-testid="ssm-abzug-satz">{formkartenStrafeSatz(strafe)}</p> : null}
      <div className="ssn-rkopf">
        <span className="bl-ul">Restprogramm · {team.rest.length} {team.rest.length === 1 ? "Spieltag" : "Spieltage"}</span>
        {schnitt != null ? (
          <Tz
            className="ssn-rschnitt"
            ausrichtung="rechts"
            inhalt={<TipInhalt titel={`Restprogramm · ${team.zeile.teamName}`} zeilen={[...team.rest.map((r) => ({ l: `Spieltag ${r.st} · ${modell.nachId.get(r.gegnerId)?.zeile.teamName ?? r.gegnerId}`, w: `${wort} ${gegnerRang(r.gegnerId) ?? "–"}` })), { l: `Gegner im Schnitt (${wort})`, w: zahl(schnitt), summe: true }]} fuss={`Rang ${restRaenge.get(team.id) ?? "–"} von ${n}: Rang 1 hat das leichteste Restprogramm der Liga.`} />}
          >
            Gegner im Schnitt {hat ? "auf Platz" : "mit Stärke-Rang"} <b>{zahl(schnitt)}</b>
            <RangKaestchen rang={restRaenge.get(team.id)} groesse={n} />
          </Tz>
        ) : null}
      </div>
      <div className="ssn-rp">
        {team.rest.slice(0, KARTEN).map((r) => {
          const g = modell.nachId.get(r.gegnerId);
          if (!g) return null;
          const disziplinen = ctx.plan.get(r.st)?.disziplinen ?? [];
          return (
            <Tz key={r.st} className={`ssn-rpk${r.st === ctx.naechster?.nr ? " als" : ""}`} inhalt={<SpielTip ctx={ctx} a={team} b={g} nr={r.st} />} onClick={() => ctx.waehle(g.id)} ausrichtung="rechts">
              <span className="ssn-stnr">Spieltag {r.st}</span>
              <TeamWappen team={g} />
              <RangKaestchen rang={gegnerRang(g.id)} groesse={n} />
              <span className="ssn-dz">
                {disziplinen.map((x) => {
                  const mein = team.disziplinRang[x.id];
                  const sein = g.disziplinRang[x.id];
                  const vorn = mein && sein ? mein <= sein : null;
                  return (
                    <span key={x.id}>
                      <DIkon d={x} />
                      {vorn == null ? "–" : <b className={vorn ? "hoch" : "runter"}>{vorn ? "▲" : "▼"}</b>}
                    </span>
                  );
                })}
              </span>
            </Tz>
          );
        })}
        {team.rest.length === 0 ? <span className="ssn-wartet">Keine Spiele mehr offen.</span> : null}
      </div>
    </section>
  );
}
