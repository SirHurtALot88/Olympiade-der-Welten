"use client";

/**
 * DIE ANDEREN SPIELE (Mockup 17.12.): die uebrigen Paarungen des Spieltags in der Liga, je Disziplin eine Spalte. Das Spiel des Blick-Teams steht
 * nicht noch einmal hier, es steht oben. Vor dem Spiel der Kaderstaerke-Rang beider Teams, danach Ergebnis (E1, Rohwert im Hover) oder Platz der
 * Gruppe mit den Punkten. Gold: Teams aus der Tabellennaehe des Blick-Teams.
 */
import { rohText, type SpPaarung, type SpSlot, type SpTag } from "@/lib/foundation/spielplan-modell";

import { DiszMarke, podArt, Wappen, type SpKontext } from "./spielplan-teile";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { TeamLink } from "@/components/foundation/broadcast";

function Zelle({ ctx, tag, p, slot }: { ctx: SpKontext; tag: SpTag; p: SpPaarung; slot: SpSlot }) {
  const { modell } = ctx;
  const sh = modell.wege.get(p.heim)?.[tag.nr - 1]?.seiten[slot.slot];
  const sg = modell.wege.get(p.gast)?.[tag.nr - 1]?.seiten[slot.slot];
  /* Halb gewerteter Tag: die offene Disziplin zeigt weiter den Rang statt „– · 0 : 0 Punkte“. */
  if (!tag.slotGewertet[slot.slot]) {
    const r = modell.rangStaerke[slot.disziplinId] ?? {};
    const a = r[p.heim];
    const b = r[p.gast];
    const art = podArt(slot);
    return (
      <span className={`zw bc-t${art ? ` pz ${art}` : ""}`} data-bc-tip={`${slot.name}: Kaderstärke-Rang\n1 = bester${art === "alle" ? `\nalle ${slot.podGroesse} Teams gemeinsam` : art === "vier" ? "\nVierergruppe: Platz 1 bis 4" : ""}`} tabIndex={0}>
        <b className={a != null && b != null && a < b ? "vorn" : ""}>{a ?? "–"}.</b>
        <i>{art ? "und" : "gegen"}</i>
        <b className={a != null && b != null && b < a ? "vorn" : ""}>{b ?? "–"}.</b>
      </span>
    );
  }
  const e = p.slots[slot.slot];
  const punkte = `${formatPunkte(sh?.punkte ?? 0)} : ${formatPunkte(sg?.punkte ?? 0)} Punkte`;
  const art = podArt(slot);
  return (
    <span className={`zw bc-t${art ? ` pz ${art}` : ""}`}>
      <span className="e" data-bc-tip={art === "alle" ? `Platz im ganzen Feld von ${slot.podGroesse} Teams` : slot.pod ? "Platz in der Vierergruppe" : (rohText(e?.roh) ?? "Ergebnis 0 bis 10 je Seite")} tabIndex={0}>
        {slot.pod ? `${sh?.platz ?? "–"}. / ${sg?.platz ?? "–"}.` : e?.e1 ? `${e.e1[0]} : ${e.e1[1]}` : "–"}
      </span>
      <small>{punkte}</small>
    </span>
  );
}

export default function SpielplanAndere({ ctx, tag, nahIds }: { ctx: SpKontext; tag: SpTag; nahIds: Set<string> }) {
  const { modell } = ctx;
  const paarungen = tag.paarungen.filter((p) => p.liga === ctx.liga && p.heim !== ctx.blickId && p.gast !== ctx.blickId);
  const team = (id: string, gast: boolean, verl: boolean) => {
    const t = modell.teamVon.get(id);
    const nah = nahIds.has(id);
    return (
      <span className={`tm2${gast ? " g" : ""}${verl ? " verl" : ""}`}>
        <span className={`tp bc-t${nah ? " nah" : ""}`} data-bc-tip={`Tabellenplatz heute${nah ? ". Gold: Team aus der Tabellennähe." : ""}`}>
          {t?.tabellenRang != null ? `${t.tabellenRang}.` : ""}
        </span>
        <TeamLink id={id} als="span" className="spl-bildlink">
          <Wappen team={t} />
        </TeamLink>
        <b>
          <TeamLink id={id} als="span">
            {t?.name ?? id}
          </TeamLink>
        </b>
      </span>
    );
  };
  return (
    <section className={`spl-pan spl-andere${tag.gewertet ? " gew" : ""}`} data-testid="spielplan-paarungen">
      <div className="kop">
        <h2>Die anderen Spiele</h2>
        <DiszMarke slot={tag.slots[0]} zusatz={String(tag.slots[0].spieler ?? "")} />
        {tag.gewertet ? <span className="gk">Punkte</span> : null}
        <DiszMarke slot={tag.slots[1]} zusatz={String(tag.slots[1].spieler ?? "")} />
        <span className="gk r" data-bc-tip={tag.gewertet ? "Ergebnis 0 bis 10\nGruppen und Staffel: Platz\ndarunter: Punkte" : "Kaderstärke-Rang je Disziplin\n1 = bester\nlinks spielt zu Hause"} tabIndex={0}>
          {tag.slotGewertet.every(Boolean) ? "Ergebnis je Disziplin" : tag.gewertet ? "Ergebnis oder Rang · links Heim" : "Kaderstärke-Rang · links Heim"}
        </span>
      </div>
      <div className="lst">
        {paarungen.map((p) => {
          const wh = modell.wege.get(p.heim)?.[tag.nr - 1]?.punkte ?? 0;
          const wg = modell.wege.get(p.gast)?.[tag.nr - 1]?.punkte ?? 0;
          return (
            <div key={p.id} className="du" data-testid="spielplan-duell">
              {team(p.heim, false, tag.gewertet && wh < wg)}
              <Zelle ctx={ctx} tag={tag} p={p} slot={tag.slots[0]} />
              {tag.gewertet ? (
                <span className="su bc-t">
                  {formatPunkte(wh)}
                  <i>:</i>
                  {formatPunkte(wg)}
                </span>
              ) : null}
              <Zelle ctx={ctx} tag={tag} p={p} slot={tag.slots[1]} />
              {team(p.gast, true, tag.gewertet && wg < wh)}
            </div>
          );
        })}
      </div>
    </section>
  );
}
