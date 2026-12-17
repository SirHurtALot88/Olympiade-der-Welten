"use client";

/**
 * DIE LAGE (Mockup 17.12.), unten rechts. Vor dem Spiel „Was auf dem Spiel steht“: je moeglicher Punktzahl des Blick-Teams der beste bis schlechteste
 * Tabellenplatz danach (gerechnet, `stakeFuerTag`), darunter die Tabelle um das Team mit Abstand und erwarteten Punkten am Saisonende („Ende“).
 * Nach dem Spiel „Gruppen und Tabelle“: die Vierergruppen des Tages und die Tabelle nach dem Spieltag mit Platzbewegung.
 */
import { erwartungTag, type SpStakeZeile, type SpTabellenZeile } from "@/lib/foundation/spielplan-prognose";
import type { SpTag } from "@/lib/foundation/spielplan-modell";

import { DiszMarke, Wappen, type SpKontext } from "./spielplan-teile";

const FENSTER = 8;

export default function SpielplanLage({
  ctx,
  tag,
  stake,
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
  const blickPunkte = fenster.find((z) => z.team.teamId === blickId)?.punkte ?? 0;
  const erwPunkte = tag.gewertet ? null : (erwartungTag(modell, blickId, tag.nr)?.punkte ?? null);
  const podSlot = tag.slots.find((s) => s.pod) ?? null;
  const liga = modell.teams.filter((t) => t.liga === ctx.liga).length;

  const tabelle = fenster.map((z) => {
    const ich = z.team.teamId === blickId;
    const abst = z.punkte - blickPunkte;
    return (
      <div key={z.team.teamId} className={`tz${ich ? " ich" : ""}`}>
        <span className="r bc-t">{z.rang}.</span>
        <Wappen team={z.team} klasse="s" />
        <span className="n">{z.team.name}</span>
        <span className="p bc-t">{z.punkte}</span>
        {tag.gewertet ? (
          <span className={`ab bc-t ${z.bew > 0 ? "auf" : z.bew < 0 ? "ru" : ""}`} data-bc-tip="Veränderung gegenüber dem Spieltag davor" tabIndex={0}>
            {z.bew > 0 ? `▲ ${z.bew}` : z.bew < 0 ? `▼ ${-z.bew}` : "–"}
          </span>
        ) : (
          <>
            <span className="ab bc-t" data-bc-tip="Abstand zu dir in Punkten" tabIndex={0}>
              {ich ? "" : abst > 0 ? `+${abst}` : abst < 0 ? `−${-abst}` : "±0"}
            </span>
            <span className="erw bc-t" data-bc-tip="Erwartete Punkte am Saisonende, wenn überall der Favorit gewinnt und knappe Spiele unentschieden enden" tabIndex={0}>
              {ende.get(z.team.teamId) ?? "–"}
            </span>
          </>
        )}
      </div>
    );
  });

  if (!tag.gewertet) {
    const von = stake.length ? Math.min(...stake.map((z) => z.von)) : 1;
        // Das Fenster beginnt beim besten moeglichen Platz aller Zeilen (so bleibt der Streifen fuer alle Zeilen gleich).
    const start = Math.max(1, Math.min(von, liga - FENSTER + 1));
    return (
      <section className="spl-pan spl-lage prog" data-testid="spielplan-lage">
        <div className="spl-pk">
          <h2>Was auf dem Spiel steht</h2>
          <span className="sp" />
          <span className="spl-info" data-bc-tip="Für jede mögliche Punktzahl dieses Spieltags (0 bis zum Maximum): dein Punktestand danach und der beste bis schlechteste Tabellenplatz, je nachdem wie die anderen spielen." tabIndex={0} aria-label="Erklärung">
            i
          </span>
        </div>
        <div className="in">
          {stake.map((z) => (
            <div key={z.punkte} className={`lz${z.punkte === erwPunkte ? " erwz" : ""}`} data-bc-tip={z.punkte === erwPunkte ? `Gestrichelt: die Prognose rechnet für diesen Spieltag mit ${z.punkte} Punkten.` : undefined}>
              <span className={`pp f${Math.min(z.punkte, 4)}`}>{z.punkte} P</span>
              <span className="ges bc-t">{z.gesamt}</span>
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
  return (
    <section className="spl-pan spl-lage" data-testid="spielplan-lage">
      <div className="spl-pk">
        <h2>{podSlot ? "Gruppen und Tabelle" : "Tabelle"}</h2>
        <span className="sp" />
        {podSlot ? <DiszMarke slot={podSlot} extra="4ER" /> : null}
      </div>
      <div className="in">
        {pods.length > 0 ? (
          <div className="gr3">
            {pods.map((pd) => {
              const reihe = [...pd.mitglieder].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9));
              return (
                <div key={pd.id} className={`grp${pd.mitglieder.some((m) => m.teamId === blickId) ? " ich" : ""}`}>
                  {reihe.map((m, i) => {
                    const t = modell.teamVon.get(m.teamId);
                    return (
                      <div key={m.teamId} className={m.teamId === blickId ? "ich" : ""}>
                        <b className="bc-t">{m.platz ?? i + 1}.</b>
                        <Wappen team={t} klasse="s" />
                        <span data-bc-tip={t?.name} tabIndex={0}>
                          {t?.kuerzel}
                        </span>
                        <strong className={`bc-t spl-pkt p${(m.punkte ?? 0) * 2}`}>{m.punkte ?? 0}</strong>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : null}
        <div className="tr">Tabelle nach Spieltag {tag.nr}</div>
        {tabelle}
      </div>
    </section>
  );
}
