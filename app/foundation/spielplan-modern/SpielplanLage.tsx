"use client";

/**
 * DIE LAGE (Mockup 17.12.), unten rechts. Vor dem Spiel „Was auf dem Spiel steht“: je moeglicher Punktzahl des Blick-Teams der beste bis schlechteste
 * Tabellenplatz danach (gerechnet, `stakeFuerTag`), darunter die Tabelle um das Team mit Abstand und erwarteten Punkten am Saisonende („Ende“).
 * Nach dem Spiel „Gruppen und Tabelle“: die Vierergruppen des Tages und die Tabelle nach dem Spieltag mit Platzbewegung.
 */
import { erwartungTag, type SpStakeZeile, type SpTabellenZeile } from "@/lib/foundation/spielplan-prognose";
import type { SpTag } from "@/lib/foundation/spielplan-modell";

import { NamenLink, TeamLink } from "@/components/foundation/broadcast";
import { deZahl, DiszMarke, podArt, Wappen, type SpKontext } from "./spielplan-teile";
import { formatPunkte } from "@/lib/standings/punkte-format";

const FENSTER = 8;
/** Mehr Zeilen passen nicht in die Tafel. Die grosse Staffel gibt halbe Punkte bis 4,5 und macht aus fuenf Zeilen ueber zwanzig; dann bleiben die um die Prognose. */
const MAX_STAKE = 7;

export default function SpielplanLage({
  ctx,
  tag,
  stake: stakeRoh,
  fenster,
  ende,
}: {
  ctx: SpKontext;
  tag: SpTag;
  stake: SpStakeZeile[];
  fenster: SpTabellenZeile[];
  ende: Map<string, number>;
}) {
  const { modell, blickId } = ctx;
  let stake = stakeRoh;
  const blickPunkte = fenster.find((z) => z.team.teamId === blickId)?.punkte ?? 0;
  const erwRoh = tag.gewertet ? null : (erwartungTag(modell, blickId, tag.nr)?.punkte ?? null);
  // Die Erwartung ist eine Kommazahl: markiert wird die naechstliegende erreichbare Punktzahl.
  const erwPunkte = erwRoh == null || !stakeRoh.length ? null : stakeRoh.reduce((beste, z) => (Math.abs(z.punkte - erwRoh) < Math.abs(beste - erwRoh) ? z.punkte : beste), stakeRoh[0]!.punkte);
  // Vierergruppen werden als Gruppen gezeigt; die grosse Staffel (alle Teams in einem Pod) als Feld mit Spitze und Blick-Team.
  const podSlot = tag.slots.find((s) => podArt(s) === "vier") ?? null;
  const feldSlot = tag.slots.find((s) => podArt(s) === "alle") ?? null;
  const liga = modell.teams.filter((t) => t.liga === ctx.liga).length;

  const tabelle = fenster.map((z) => {
    const ich = z.team.teamId === blickId;
    const abst = z.punkte - blickPunkte;
    return (
      <div key={z.team.teamId} className={`tz${ich ? " ich" : ""}`}>
        <span className="r bc-t">{z.rang}.</span>
        <TeamLink id={z.team.teamId} als="span" className="spl-bildlink">
          <Wappen team={z.team} klasse="s" />
        </TeamLink>
        <span className="n">
          {ctx.onOpenTeam ? (
            <NamenLink als="span" onOpen={() => ctx.onOpenTeam?.(z.team.teamId)} titel={`${z.team.name} · Teamseite öffnen`} testId="spielplan-tabelle-team-name">
              {z.team.name}
            </NamenLink>
          ) : (
            z.team.name
          )}
        </span>
        <span className="p bc-t">{formatPunkte(z.punkte)}</span>
        {tag.gewertet ? (
          <span className={`ab bc-t ${z.bew > 0 ? "auf" : z.bew < 0 ? "ru" : ""}`} data-bc-tip="Veränderung gegenüber dem Spieltag davor" tabIndex={0}>
            {z.bew > 0 ? `▲ ${z.bew}` : z.bew < 0 ? `▼ ${-z.bew}` : "–"}
          </span>
        ) : (
          <>
            <span className="ab bc-t" data-bc-tip="Abstand zu dir in Punkten" tabIndex={0}>
              {ich ? "" : abst > 0 ? `+${formatPunkte(abst)}` : abst < 0 ? `−${formatPunkte(-abst)}` : "±0"}
            </span>
            <span className="erw bc-t" data-bc-tip="Erwartete Punkte am Saisonende, wenn überall der Favorit gewinnt und knappe Spiele unentschieden enden" tabIndex={0}>
              {ende.has(z.team.teamId) ? formatPunkte(ende.get(z.team.teamId)!) : "–"}
            </span>
          </>
        )}
      </div>
    );
  });

  if (!tag.gewertet) {
    const gekappt = stake.length > MAX_STAKE;
    if (gekappt) {
      const mitte = erwPunkte ?? stake[Math.floor(stake.length / 2)]!.punkte;
      const nah = [...stake].sort((a, b) => Math.abs(a.punkte - mitte) - Math.abs(b.punkte - mitte) || b.punkte - a.punkte).slice(0, MAX_STAKE);
      stake = nah.sort((a, b) => b.punkte - a.punkte);
    }
    const von = stake.length ? Math.min(...stake.map((z) => z.von)) : 1;
        // Das Fenster beginnt beim besten moeglichen Platz aller Zeilen (so bleibt der Streifen fuer alle Zeilen gleich).
    const start = Math.max(1, Math.min(von, liga - FENSTER + 1));
    return (
      <section className="spl-pan spl-lage prog" data-testid="spielplan-lage">
        <div className="spl-pk">
          <h2>Was auf dem Spiel steht</h2>
          <span className="sp" />
          <span className="spl-info" data-bc-tip={`Je Punktzahl heute:\ndein Stand danach\nbester bis schlechtester Platz${gekappt ? "\n(die sieben um die Prognose)" : ""}`} tabIndex={0} aria-label="Erklärung">
            i
          </span>
        </div>
        <div className="in">
          {stake.map((z) => (
            <div key={z.punkte} className={`lz${z.punkte === erwPunkte ? " erwz" : ""}`} data-bc-tip={z.punkte === erwPunkte ? `Gestrichelt = Prognose\n${formatPunkte(z.punkte)} Punkte` : undefined}>
              <span className={`pp f${Math.min(Math.floor(z.punkte), 4)}`}>{deZahl(z.punkte, Number.isInteger(z.punkte) ? 0 : 1)} P</span>
              <span className="ges bc-t">{formatPunkte(z.gesamt)}</span>
              <span className="sk" style={{ gridTemplateColumns: `repeat(${FENSTER}, 1fr)` }}>
                {Array.from({ length: FENSTER }).map((_, i) => {
                  const r = start + i;
                  return (
                    <i key={r} className={r >= z.von && r <= z.bis ? "v" : ""}>
                      {r}
                    </i>
                  );
                })}
              </span>
              <span className="pl bc-t">{z.von === z.bis ? `Platz ${z.von}` : `Platz ${z.von} bis ${z.bis}`}</span>
            </div>
          ))}
          <div className="tz kz">
            <span className="ti">Tabelle</span>
            <span>heute</span>
            <span>Abst.</span>
            <span data-bc-tip="Erwartete Punkte am Saisonende (Prognose)" tabIndex={0}>
              Ende
            </span>
          </div>
          {tabelle}
        </div>
      </section>
    );
  }

  const pods = podSlot ? tag.pods.filter((pd) => pd.liga === ctx.liga && pd.slot === podSlot.slot) : [];
  const feld = feldSlot ? (tag.pods.find((pd) => pd.liga === ctx.liga && pd.slot === feldSlot.slot) ?? null) : null;
  const feldReihe = feld ? [...feld.mitglieder].sort((a, b) => (a.platz ?? 99) - (b.platz ?? 99)) : [];
  const feldZeigen = feldReihe.filter((m, i) => i < 3 || m.teamId === blickId);
  return (
    <section className="spl-pan spl-lage" data-testid="spielplan-lage">
      <div className="spl-pk">
        <h2>{podSlot ? "Gruppen und Tabelle" : feldSlot ? "Feld und Tabelle" : "Tabelle"}</h2>
        <span className="sp" />
        {podSlot ? <DiszMarke slot={podSlot} /> : feldSlot ? <DiszMarke slot={feldSlot} /> : null}
      </div>
      <div className="in">
        {pods.length > 0 || feld ? (
          // Mit der grossen Staffel am selben Tag: nur die eigene Gruppe links, das Feld rechts (so bleibt Platz fuer die Tabelle); sonst alle Gruppen.
          <div className={`gr3${feld ? " mit-feld" : ""}`}>
            {(feld ? pods.filter((pd) => pd.mitglieder.some((m) => m.teamId === blickId)) : pods).map((pd) => {
              const reihe = [...pd.mitglieder].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9));
              return (
                <div key={pd.id} className={`grp${pd.mitglieder.some((m) => m.teamId === blickId) ? " ich" : ""}`}>
                  {reihe.map((m, i) => {
                    const t = modell.teamVon.get(m.teamId);
                    return (
                      <div key={m.teamId} className={m.teamId === blickId ? "ich" : ""}>
                        <b className="bc-t">{m.platz ?? i + 1}.</b>
                        <TeamLink id={m.teamId} als="span" className="spl-bildlink">
                          <Wappen team={t} klasse="s" />
                        </TeamLink>
                        <span data-bc-tip={t?.name} tabIndex={0}>
                          <TeamLink id={m.teamId} als="span">
                            {t?.kuerzel}
                          </TeamLink>
                        </span>
                        <strong className={`bc-t spl-pkt p${(m.punkte ?? 0) * 2}`}>{m.punkte ?? 0}</strong>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {feld ? (
              <div className="fe" data-testid="spielplan-feld" data-bc-tip={`${feldSlot?.name}: alle ${feld.mitglieder.length} Teams der Liga starten gemeinsam. Gezeigt: die ersten drei und dein Platz im ganzen Feld.`} tabIndex={0}>
                <span className="ko">
                  {feldSlot?.name} · alle {feld.mitglieder.length}
                </span>
                {feldZeigen.map((m) => {
                  const t = modell.teamVon.get(m.teamId);
                  return (
                    <span key={m.teamId} className={`fz${m.teamId === blickId ? " ich" : ""}`}>
                      <b className="bc-t">{m.platz ?? "–"}.</b>
                      <TeamLink id={m.teamId} als="span" className="spl-bildlink">
                        <Wappen team={t} klasse="s" />
                      </TeamLink>
                      <span>
                        <TeamLink id={m.teamId} als="span">
                          {t?.kuerzel}
                        </TeamLink>
                      </span>
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="tr">Tabelle nach Spieltag {tag.nr}</div>
        {tabelle}
      </div>
    </section>
  );
}
