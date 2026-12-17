"use client";

/**
 * Ansicht SAISON (Mockup 24.11.): Leiste der 20 Spieltage, darunter ein Spieltag vollstaendig (Duelle oder Vierergruppen beider
 * Disziplinen), rechts der Spieltag aus Sicht des Blick-Teams. Alles liest das Spielplan-Modell (gezeigt = gebucht).
 * Ergebnis: nur "8 : 5" (E1), der Rohwert steht im Hover (Chris 24.11. Nr. 11).
 */
import { useMemo, type CSSProperties } from "react";

import { BcIcon } from "@/components/foundation/broadcast";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import {
  e1Text,
  rohText,
  ticketFuer,
  topSpieler,
  type SpDuellErgebnis,
  type SpPaarung,
  type SpPod,
  type SpSeite,
  type SpSlot,
  type SpTag,
} from "@/lib/foundation/spielplan-modell";
import { SP_ACHSE_NAME } from "@/lib/foundation/spielplan-modell";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import type { GameState } from "@/lib/data/olyDataTypes";

import { istGrosseDisziplin } from "@/lib/resolve/drei-punkte";
import { DiszIcon, DiszMarke, Ico, grosseDisziplinHinweis, ModusMarke, Wappen, deZahl, platzText, type SpKontext } from "./spielplan-teile";

const GRUPPE = ["A", "B", "C", "D", "E", "F"];

function punkteKlasse(p: number | null | undefined): string {
  return p == null ? "" : p >= 2 ? "g" : p === 1 ? "u" : "n";
}

/* ---------------------------------------------------------------------------------------------- Leiste */

function seiteText(s: SpSeite): string {
  if (!s.gewertet) return "–";
  if (s.podId) return s.platz != null ? `${s.platz}. Pl.` : "–";
  if (s.e1 != null && s.e1Gegner != null) return `${s.e1}:${s.e1Gegner}`;
  return s.punkte != null ? `${s.punkte} P` : "–";
}

function Kachel({ ctx, tag }: { ctx: SpKontext; tag: SpTag }) {
  const { modell } = ctx;
  const w = modell.wege.get(ctx.blickId)?.[tag.nr - 1];
  const gegner = w?.gegnerId ? modell.teamVon.get(w.gegnerId) : undefined;
  const matt = ctx.dFilter != null && !tag.slots.some((s) => s.disziplinId === ctx.dFilter);
  const klassen = ["spl-stk", tag.nr === ctx.st ? "an" : "", tag.aktuell && !tag.gewertet ? "heute" : "", tag.gewertet ? "gew" : "", matt ? "matt" : ""].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      className={klassen}
      data-testid={`spielplan-tag-${tag.nr}`}
      aria-pressed={tag.nr === ctx.st}
      onClick={() => ctx.setSt(tag.nr)}
      title={`Spieltag ${tag.nr}: ${tag.slots[0].formatMarke ?? tag.slots[0].name} (${tag.slots[0].modusMarke ?? "Vierergruppe"}) und ${tag.slots[1].formatMarke ?? tag.slots[1].name} (${tag.slots[1].modusMarke ?? "Vierergruppe"})`}
    >
      <span className="ko">
        <span>ST</span>
        <b className="bc-t">{tag.nr}</b>
      </span>
      <span className="dz">
        {tag.slots.map((s) => (
          <DiszMarke key={s.slot} slot={s} />
        ))}
      </span>
      {tag.slots.some((s) => s.formatName) ? (
        <span className="fvz" data-testid={`spielplan-tag-${tag.nr}-format`}>
          {tag.slots.map((s) => (
            <i key={s.slot} className={s.formatVariante ? "v" : ""} title={s.formatTipp ?? undefined}>
              {s.formatKurz ?? ""}
            </i>
          ))}
        </span>
      ) : null}
      <span className="md">
        {tag.slots.map((s) => (
          <ModusMarke key={s.slot} slot={s} kurz />
        ))}
      </span>
      <span className="geg">
        {gegner ? (
          <>
            <Wappen team={gegner} klasse="s" />
            <span className={`ha ${w?.heim ? "h" : "a"}`}>{w?.heim ? "H" : "A"}</span>
            <span className="bc-t">{gegner.kuerzel}</span>
          </>
        ) : w && w.nurGruppen ? (
          <>
            <span className={`ha ${w.heim ? "h" : "a"}`}>{w.heim ? "H" : "A"}</span>
            <span className="bc-t gr">Gruppen</span>
          </>
        ) : (
          <span className="bc-t gr">–</span>
        )}
      </span>
      <span className="er">
        {tag.gewertet && w ? (
          <>
            <span className="fm">
              {w.seiten.map((s, i) => (
                <i key={i} className={punkteKlasse(s.punkte)} title={seiteText(s)} />
              ))}
            </span>
            <b className={`bc-t p${w.punkte ?? 0}`}>{w.punkte ?? 0} P</b>
          </>
        ) : tag.aktuell ? (
          <span className="naechst" data-bc-tip="als Nächstes" aria-label="als Nächstes">
            ●
          </span>
        ) : (
          <span className="offen">offen</span>
        )}
      </span>
      <span className="e1 bc-t">{tag.gewertet && w ? w.seiten.map(seiteText).join(" · ") : " "}</span>
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------- Duelle und Gruppen */

/** Ergebnis bzw. Vorschau EINER Disziplin in einer Paarung: gewertet = E1-Ergebnis (Rohwert im Hover), sonst die beiden Kaderstärke-Ränge. */
function DuellZelle({ ctx, p, slot }: { ctx: SpKontext; p: SpPaarung; slot: SpSlot }) {
  const { modell } = ctx;
  const e: SpDuellErgebnis | null = p.slots[slot.slot as 0 | 1];
  const gewertet = Boolean(e?.gewertet);
  const rh = modell.rangStaerke[slot.disziplinId]?.[p.heim];
  const rg = modell.rangStaerke[slot.disziplinId]?.[p.gast];
  const roh = rohText(e?.roh);
  const tipp = gewertet ? [roh, e?.e1 ? "Ergebnis E1: 0 bis 10 je Seite" : null, e?.quelle ? `Quelle: ${e.quelle === "arena" ? "Arena" : e.quelle === "pps_duell" ? "PPS-Duell" : e.quelle}` : null].filter(Boolean).join(" · ") : undefined;
  return (
    <span className="mi" data-disziplin={slot.disziplinId}>
      {gewertet && e ? (
        <>
          <strong className="bc-t" data-bc-tip={tipp} tabIndex={0}>
            {e.e1 ? e1Text(e.e1) : `${e.punkteHeim ?? 0} : ${e.punkteGast ?? 0}`}
          </strong>
          <small className="bc-t">{e.e1 ? `${e.punkteHeim ?? 0} : ${e.punkteGast ?? 0} Punkte` : "Teampunkte"}</small>
        </>
      ) : (
        <span className="pf bc-t" data-bc-tip={`Kaderstärke-Rang beider Teams in ${slot.name} (Rang 1 ist der beste)`} tabIndex={0}>
          <b className={rh != null && rg != null && rh < rg ? "plus" : ""}>{rh ?? "–"}.</b> gegen <b className={rh != null && rg != null && rg < rh ? "plus" : ""}>{rg ?? "–"}.</b>
        </span>
      )}
    </span>
  );
}

/** Eine Paarung als EINE Zeile: Heim, je Duell-Disziplin eine Spalte, Gast. Das eigene (sonst das Blick-)Spiel steht oben und ist größer. */
function Duell({ ctx, tag, p, slots, gross }: { ctx: SpKontext; tag: SpTag; p: SpPaarung; slots: SpSlot[]; gross?: boolean }) {
  const { modell } = ctx;
  const heim = modell.teamVon.get(p.heim);
  const gast = modell.teamVon.get(p.gast);
  const mein = ctx.ownTeamId != null && (p.heim === ctx.ownTeamId || p.gast === ctx.ownTeamId);
  const blick = p.heim === ctx.blickId || p.gast === ctx.blickId;
  // Sieger der ersten gewerteten Disziplin dimmt den Verlierer nicht mehr nach Disziplin, sondern nach Gesamtpunkten der Paarung.
  const summe = slots.reduce(
    (a, s) => {
      const e = p.slots[s.slot as 0 | 1];
      return e?.gewertet && e.punkteHeim != null && e.punkteGast != null ? { h: a.h + e.punkteHeim, g: a.g + e.punkteGast, n: a.n + 1 } : a;
    },
    { h: 0, g: 0, n: 0 },
  );
  const sieg = summe.n === slots.length && summe.n > 0 ? Math.sign(summe.h - summe.g) : 0;
  return (
    <div
      className={`spl-du${mein ? " ich" : ""}${blick && !mein ? " blick" : ""}${gross ? " gross" : ""}`}
      style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(${slots.length}, var(--zw)) minmax(0, 1fr)` }}
      data-testid="spielplan-duell"
    >
      <span className={`tm2${sieg < 0 ? " verl" : ""}`}>
        <Wappen team={heim} />
        <b>{heim?.name ?? p.heim}</b>
        <span className="hr" data-bc-tip="Heimrecht" tabIndex={0}>
          <Ico name="haus" />
        </span>
      </span>
      {slots.map((s) => (
        <DuellZelle key={s.slot} ctx={ctx} p={p} slot={s} />
      ))}
      <span className={`tm2 g${sieg > 0 ? " verl" : ""}`}>
        <Wappen team={gast} />
        <b>{gast?.name ?? p.gast}</b>
      </span>
      {p.istRueckspiel && tag.nr > 0 ? <i className="rueck" title={`Rückspiel, Hinspiel: Spieltag ${p.hinspielNr}`} /> : null}
    </div>
  );
}

/** Die Paarungen des Spieltags in einer Liste: das eigene (sonst das Blick-)Spiel zuerst und größer. */
function DuellListe({ ctx, tag, paarungen, slots }: { ctx: SpKontext; tag: SpTag; paarungen: SpPaarung[]; slots: SpSlot[] }) {
  const wichtig = (p: SpPaarung) => (ctx.ownTeamId != null && (p.heim === ctx.ownTeamId || p.gast === ctx.ownTeamId) ? 2 : p.heim === ctx.blickId || p.gast === ctx.blickId ? 1 : 0);
  const erster = paarungen.reduce<SpPaarung | null>((best, p) => (wichtig(p) > (best ? wichtig(best) : 0) ? p : best), null);
  const reihe = erster ? [erster, ...paarungen.filter((p) => p !== erster)] : paarungen;
  return (
    <div
      className="spl-dsp"
      data-testid="spielplan-paarungen"
      style={erster && reihe.length > 1 ? { gridTemplateRows: `minmax(0, 1.45fr) repeat(${reihe.length - 1}, minmax(0, 1fr))` } : undefined}
    >
      {reihe.map((p) => (
        <Duell key={p.id} ctx={ctx} tag={tag} p={p} slots={slots} gross={p === erster} />
      ))}
    </div>
  );
}

function Gruppe({ ctx, pod, index, slot }: { ctx: SpKontext; pod: SpPod; index: number; slot: SpSlot }) {
  const { modell } = ctx;
  const mein = ctx.ownTeamId != null && pod.mitglieder.some((m) => m.teamId === ctx.ownTeamId);
  const blick = pod.mitglieder.some((m) => m.teamId === ctx.blickId);
  const reihe = pod.gewertet ? [...pod.mitglieder].sort((a, b) => (a.platz ?? 99) - (b.platz ?? 99)) : pod.mitglieder;
  return (
    <div className={`spl-pd${mein ? " ich" : ""}${blick && !mein ? " blick" : ""}`} data-testid="spielplan-gruppe">
      <div className="pko">
        <span>Gruppe {GRUPPE[index] ?? index + 1}</span>
        <span>{pod.gewertet ? "Platz · Wert · Punkte" : "Kaderstärke-Rang"}</span>
      </div>
      {reihe.map((m) => {
        const t = modell.teamVon.get(m.teamId);
        const rang = modell.rangStaerke[slot.disziplinId]?.[m.teamId];
        return (
          <div key={m.teamId} className={`pz${m.teamId === ctx.ownTeamId ? " ich" : ""}${m.teamId === ctx.blickId && m.teamId !== ctx.ownTeamId ? " blick" : ""}`}>
            <span className={`pl bc-t${pod.gewertet && m.platz === 1 ? " e" : ""}`}>{pod.gewertet && m.platz != null ? `${m.platz}.` : ""}</span>
            <Wappen team={t} />
            <b className="n">{t?.name ?? m.teamId}</b>
            {pod.gewertet ? (
              <>
                <small className="bc-t" data-bc-tip="Wert 0 bis 10 (eigener Wert der Gruppe)">
                  Wert {m.wert != null ? deZahl(m.wert, 1) : "–"}
                </small>
                <strong className={`bc-t p${(m.punkte ?? 0) * 2}`}>{m.punkte ?? 0} P</strong>
              </>
            ) : (
              <>
                <small />
                <strong className="bc-t" data-bc-tip="Kaderstärke-Rang in der Disziplin (Rang 1 ist der beste)">
                  {rang ?? "–"}.
                </strong>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- Spieltag */

function SlotKopf({ slot, tag, kompakt }: { slot: SpSlot; tag: SpTag; kompakt?: boolean }) {
  const bild = einsatzlisteKulisseBild(slot.disziplinId, slot.kulisseId);
  const hover = [slot.modusTipp, slot.kulisseLabel ? `Kulisse: ${slot.kulisseLabel}` : null].filter(Boolean).join(" · ");
  if (kompakt) {
    // Spalten-Kopf der gemeinsamen Paarungsliste: wenig Text, alles Weitere im Hover.
    const mut = tag.slots[slot.slot].mutatoren.some(Boolean);
    const tipp = [
      `${slot.formatMarke ?? slot.name} · ${SP_ACHSE_NAME[slot.achse]} · Disziplin ${slot.slot + 1} des Spieltags`,
      slot.durchgang ? `${slot.durchgang}. Durchgang der Saison` : null,
      `${slot.spieler ?? "–"} Plätze je Team${grosseDisziplinHinweis(slot)}`,
      hover || null,
      slot.formatName ? (slot.formatTipp ?? (slot.formatVariante ? "Variante dieses Spiels" : "Standardformat")) : null,
      mut ? `Mutatoren des Spieltags: ${slot.mutatoren.filter(Boolean).join(" und ")}${slot.mutatorTreffer[0] != null ? ` · Treffer: ${slot.mutatorTreffer[0]} und ${slot.mutatorTreffer[1]}` : ""}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <div className="spl-dk kompakt" style={{ "--ac": `var(--spl-${slot.achse})` } as CSSProperties} data-testid="spielplan-slot-kopf" data-bc-tip={tipp} tabIndex={0}>
        {bild ? <i className="bg" style={{ backgroundImage: `url(${bild})` }} /> : null}
        <DiszIcon id={slot.disziplinId} name={slot.name} />
        <span className="txt">
          <b data-testid="spielplan-slot-name">{slot.formatMarke ?? slot.name}</b>
          <small>
            <ModusMarke slot={slot} kurz />
            <span className={istGrosseDisziplin(slot.spieler) ? "gross" : undefined} data-testid="spielplan-slot-plaetze">
              {slot.spieler ?? "–"} Plätze
            </span>
            {slot.formatVariante ? <span className="spl-tag fv v">Var.</span> : null}
            {mut ? <span className="spl-tag">Mut.</span> : null}
          </small>
        </span>
      </div>
    );
  }
  return (
    <div className="spl-dk" style={{ "--ac": `var(--spl-${slot.achse})` } as CSSProperties} data-testid="spielplan-slot-kopf">
      {bild ? <i className="bg" style={{ backgroundImage: `url(${bild})` }} /> : null}
      <DiszIcon id={slot.disziplinId} name={slot.name} />
      <span className="txt">
        <b data-testid="spielplan-slot-name">{slot.formatMarke ?? slot.name}</b>
        <small>
          <span className="ach">{SP_ACHSE_NAME[slot.achse]}</span> · <span className={istGrosseDisziplin(slot.spieler) ? "gross" : undefined} data-testid="spielplan-slot-plaetze" data-bc-tip={grosseDisziplinHinweis(slot).replace(/^ · /, "") || undefined}>{slot.spieler ?? "–"} Plätze je Team{istGrosseDisziplin(slot.spieler) ? ` · Sieg ${slot.siegPunkte === 3 ? "= 3 Punkte" : "3 P ab nächster Saison"}` : ""}</span>{slot.durchgang ? ` · ${slot.durchgang}. Durchgang der Saison` : ""}
        </small>
      </span>
      <span className="sp" />
      {slot.formatName ? (
        <span className={`spl-tag fv${slot.formatVariante ? " v" : ""}`} data-bc-tip={slot.formatTipp ?? undefined} data-testid="spielplan-slot-format">
          {slot.formatVariante ? "Variante" : "Standard"}
        </span>
      ) : null}
      <span data-bc-tip={hover || undefined}>
        <ModusMarke slot={slot} />
      </span>
      <span className="spl-tag">D{slot.slot + 1}</span>
      {tag.slots[slot.slot].mutatoren.some(Boolean) ? (
        <span
          className="spl-tag"
          data-bc-tip={`Mutatoren des Spieltags: ${slot.mutatoren.filter(Boolean).join(" und ")}${slot.mutatorTreffer[0] != null ? ` · Treffer: ${slot.mutatorTreffer[0]} und ${slot.mutatorTreffer[1]}` : ""}`}
        >
          Mut.
        </span>
      ) : null}
    </div>
  );
}

function SpieltagTafel({ ctx, tag }: { ctx: SpKontext; tag: SpTag }) {
  const duellen = useMemo(() => tag.paarungen.filter((p) => p.liga === ctx.liga), [tag, ctx.liga]);
  // Zwei Duell-Disziplinen teilen sich EINE Paarungsliste (je Disziplin eine Spalte); Vierergruppen behalten ihre eigene Spalte.
  const gemeinsam = tag.slots.every((s) => !s.pod);
  const erklaerung = tag.gewertet
    ? "Ergebnis 0 bis 10 je Seite (E1) · Sieg 2, Remis 1 Punkt je Disziplin · Rohwert im Hover der Zahl"
    : "Vor dem Spiel steht in jeder Disziplin der Kaderstärke-Rang beider Teams (1 ist der beste). Das Haus-Zeichen neben dem Namen ist das Heimrecht.";
  return (
    <section className="spl-pan spl-tag-pan" data-testid="spielplan-spieltag">
      <div className="spl-pk">
        <h2>Spieltag {tag.nr}</h2>
        <span className={`spl-tag ${tag.gewertet ? "g" : tag.aktuell ? "go" : ""}`}>{tag.gewertet ? "gewertet" : tag.aktuell ? "in Planung" : "offen"}</span>
        <span className="spl-tag">Liga {ctx.liga}</span>
        <span className="spl-info" data-bc-tip={erklaerung} tabIndex={0} aria-label="Erklärung">
          i
        </span>
        <span className="sp" />
        <button type="button" className="nav" aria-label="Vorheriger Spieltag" disabled={tag.nr <= 1} onClick={() => ctx.setSt(Math.max(1, tag.nr - 1))}>
          <BcIcon name="links" />
        </button>
        <button type="button" className="nav" aria-label="Nächster Spieltag" disabled={tag.nr >= ctx.modell.anzahlTage} onClick={() => ctx.setSt(Math.min(ctx.modell.anzahlTage, tag.nr + 1))}>
          <BcIcon name="rechts" />
        </button>
      </div>
      {gemeinsam ? (
        <>
          <div className="spl-dkopf kombi">
            <span className="gk">Heim</span>
            {tag.slots.map((s) => (
              <SlotKopf key={s.slot} slot={s} tag={tag} kompakt />
            ))}
            <span className="gk r">Gast</span>
          </div>
          <div className="spl-dliste kombi">
            <DuellListe ctx={ctx} tag={tag} paarungen={duellen} slots={tag.slots} />
          </div>
        </>
      ) : (
        <>
          <div className="spl-dkopf">
            {tag.slots.map((s) => (
              <SlotKopf key={s.slot} slot={s} tag={tag} />
            ))}
          </div>
          <div className="spl-dliste">
            {tag.slots.map((s) =>
              s.pod ? (
                <div key={s.slot} className="spl-dsp pods">
                  {tag.pods
                    .filter((pd) => pd.liga === ctx.liga && pd.slot === s.slot)
                    .map((pd, k) => (
                      <Gruppe key={pd.id} ctx={ctx} pod={pd} index={k} slot={s} />
                    ))}
                </div>
              ) : (
                <DuellListe key={s.slot} ctx={ctx} tag={tag} paarungen={duellen} slots={[s]} />
              ),
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------- Blick-Tafel */

function beziehungsMarke(a: string, b: string) {
  const v = getTeamRelationship(a, b)?.value ?? 0;
  if (v <= -4) return <span className="spl-tag w">Rivale {v}</span>;
  if (v >= 4) return <span className="spl-tag g">verbündet +{v}</span>;
  return <span className="spl-tag">neutral</span>;
}

function BlickTafel({ ctx, tag, gameState }: { ctx: SpKontext; tag: SpTag; gameState: GameState }) {
  const { modell } = ctx;
  const blick = modell.teamVon.get(ctx.blickId);
  const eigen = ctx.blickId === ctx.ownTeamId;
  const wege = modell.wege.get(ctx.blickId) ?? [];
  const w = wege[tag.nr - 1];
  const gegner = w?.gegnerId ? modell.teamVon.get(w.gegnerId) : undefined;
  const bild = einsatzlisteKulisseBild(tag.slots[0].disziplinId, tag.slots[0].kulisseId);
  const heimN = wege.filter((x) => x.heim).length;
  const heimRest = wege.filter((x) => x.heim && x.nr >= modell.aktuellerTag && !modell.tage[x.nr - 1]?.gewertet).length;
  const heimRecht = Boolean(w?.heim);
  const ticket = useMemo(() => (heimRecht ? ticketFuer(gameState, ctx.blickId, tag.matchdayId, eigen) : null), [gameState, ctx.blickId, tag.matchdayId, eigen, heimRecht]);
  const letzterGewerteter = modell.tage.filter((x) => x.gewertet).length;
  const danach = wege.filter((x) => x.nr > Math.max(tag.nr, modell.aktuellerTag - 1)).slice(0, 8);
  const aktTag = tag.aktuell && !tag.gewertet;
  const eigenLinie = eigen ? "dein Team" : (blick?.name ?? "");

  return (
    <section className="spl-pan spl-blick" data-testid="spielplan-blick">
      <div className="spl-nk">
        {bild ? <i className="bg" style={{ backgroundImage: `url(${bild})` }} /> : null}
        {gegner ? <Wappen team={gegner} klasse="gross" /> : <Wappen team={blick} klasse="gross" />}
        <span className="txt">
          <em>
            {tag.gewertet ? "Ergebnis" : aktTag ? "Als Nächstes" : "Vorschau"} · {eigenLinie}
          </em>
          <h3>
            {gegner ? (aktTag ? (w?.heim ? "Heimspiel" : "Auswärtsspiel") : `${w?.heim ? "Heim gegen " : "Auswärts bei "}${gegner.name}`) : w?.nurGruppen ? "Zwei Vierergruppen" : "Kein Gegner"}
          </h3>
          <small>
            {gegner ? (
              <>
                {gegner.tabellenRang != null ? `${gegner.tabellenRang}. der Liga ${gegner.liga}` : `Liga ${gegner.liga}`} · Kaderstärke {modell.rangGesamt[gegner.teamId] ?? "–"}. · {beziehungsMarke(ctx.blickId, gegner.teamId)}
              </>
            ) : (
              <>{w?.heim ? "Heimrecht dieses Spieltags" : "Auswärts in der Paarung"} · die Gruppen stehen links</>
            )}
          </small>
        </span>
      </div>
      <div className="spl-pb">
        {tag.slots.map((s) => {
          const rb = modell.rangStaerke[s.disziplinId]?.[ctx.blickId];
          const rg = gegner ? modell.rangStaerke[s.disziplinId]?.[gegner.teamId] : undefined;
          const seite = w?.seiten[s.slot];
          const top = topSpieler(modell, ctx.blickId, s.disziplinId, tag.nr, tag.gewertet, Math.min(s.spieler ?? 5, 6));
          const pod = s.pod ? tag.pods.find((pd) => pd.id === seite?.podId) : null;
          const andere = pod ? pod.mitglieder.filter((m) => m.teamId !== ctx.blickId) : [];
          return (
            <div key={s.slot} className="spl-pform-wrap">
              <div className="spl-pform">
                <span className="l">
                  <b className={`bc-t ${rb != null && rg != null ? (rb < rg ? "vorn" : rb > rg ? "hint" : "") : ""}`}>{rb ?? "–"}.</b>
                  <small>{eigen ? "du" : blick?.kuerzel} · Kaderstärke</small>
                </span>
                <span className="m">
                  <DiszMarke slot={s} zusatz={undefined} />
                  <small>
                    {s.spieler ?? "–"} Plätze{s.pod ? " · Gruppe" : ""}
                  </small>
                  {seite?.gewertet ? (
                    <b className="bc-t erg" data-bc-tip={rohText(seite.roh) ?? undefined}>
                      {s.pod ? platzText(seite.platz) : seite.e1 != null ? `${seite.e1} : ${seite.e1Gegner}` : "–"} · {seite.punkte ?? 0} P
                    </b>
                  ) : null}
                </span>
                {s.pod ? (
                  <span className="r gr">
                    <span className="koepfe">
                      {andere.map((m) => (
                        <Wappen key={m.teamId} team={modell.teamVon.get(m.teamId)} klasse="s" />
                      ))}
                    </span>
                    <small>Gruppe</small>
                  </span>
                ) : (
                  <span className="r">
                    <b className={`bc-t ${rb != null && rg != null ? (rg < rb ? "vorn" : rg > rb ? "hint" : "") : ""}`}>{rg ?? "–"}.</b>
                    <small>{gegner?.kuerzel ?? "–"} · Kaderstärke</small>
                  </span>
                )}
              </div>
              {top.length > 0 ? (
                <div className="spl-top">
                  <span className="gk">{tag.gewertet ? "Beste Spieler" : eigen || !modell.nebel ? `Beste ${top.length}` : `Beste ${top.length} (Stufen)`}</span>
                  <span className="koepfe">
                    {top.map((p) => (
                      <span key={p.playerId} className="kopf" data-bc-tip={`${p.name} · ${p.text}`}>
                        {p.portraitSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.portraitSrc} alt="" loading="lazy" />
                        ) : (
                          <i>{p.initials}</i>
                        )}
                        {tag.gewertet && p.pp != null ? <b className="bc-t">{deZahl(p.pp, 1)}</b> : null}
                      </span>
                    ))}
                  </span>
                </div>
              ) : null}
            </div>
          );
        })}
        {w?.heim ? (
          <div className="spl-z2">
            <span>
              <Ico name="ticket" /> Heimspiel: Ticket-Einnahme
            </span>
            <b className={`bc-t ${ticket?.art === "einnahme" ? "plus" : "null"}`} data-bc-tip={ticket?.art === "einnahme" ? (ticket.gebucht ? "gebuchte Tageskasse" : "erwartete Tageskasse (Stand heute, ohne Ereignis)") : ticket?.art === "auslastung" ? "Auslastung des Hauses (öffentlich), die Einnahme sieht nur der Besitzer" : undefined}>
              {ticket?.art === "einnahme" ? `+${deZahl(ticket.wert, 2)} C` : ticket?.art === "auslastung" ? `${ticket.prozent} % voll` : "Arena-Regel aus"}
            </b>
          </div>
        ) : null}
        <div className="spl-z2">
          <span>Heimspiele der Saison</span>
          <b className="bc-t">
            {heimN} von {modell.anzahlTage} · noch {heimRest}
          </b>
        </div>
        <div className="spl-z2">
          <span>{w?.istRueckspiel ? "Hinspiel" : "Erste Begegnung der Saison"}</span>
          <b className="bc-t">
            {w?.istRueckspiel && w.hinspielNr ? (
              <>
                Spieltag {w.hinspielNr} · {wege[w.hinspielNr - 1]?.heim ? "Heim" : "Auswärts"}
                {wege[w.hinspielNr - 1]?.punkte != null ? ` · ${wege[w.hinspielNr - 1]!.punkte} von 4 P` : ""}
              </>
            ) : (
              "kein früheres Spiel"
            )}
          </b>
        </div>
        <div className="spl-z2">
          <span>{tag.gewertet ? "Punkte nach dem Spieltag" : "Tabellenplatz heute"}</span>
          <b className="bc-t">
            {tag.gewertet
              ? `${w?.punkteNach ?? 0} Punkte${tag.nr === letzterGewerteter && blick?.tabellenRang != null ? ` · ${blick.tabellenRang}.` : ""}`
              : blick?.tabellenRang != null
                ? `${blick.tabellenRang}. · ${blick.tabellenPunkte ?? 0} Punkte`
                : "–"}
          </b>
        </div>
        <h4 className="spl-wk">
          Was danach kommt <small>{eigen ? "dein Weg" : `Weg von ${blick?.name ?? ""}`}</small>
        </h4>
        <div className="spl-wzl">
        {danach.map((x) => {
          const t = modell.tage[x.nr - 1]!;
          const g = x.gegnerId ? modell.teamVon.get(x.gegnerId) : undefined;
          return (
            <button key={x.nr} type="button" className="spl-wz" onClick={() => ctx.setSt(x.nr)}>
              <b className="bc-t">ST {x.nr}</b>
              <span className={`ha ${x.heim ? "h" : "a"}`}>{x.heim ? "H" : "A"}</span>
              <Wappen team={g} klasse="s" />
              <span className="nn">{g?.name ?? "Vierergruppen"}</span>
              <span className="dd">
                {t.slots.map((s) => (
                  <DiszMarke key={s.slot} slot={s} zusatz={s.spieler != null ? String(s.spieler) : undefined} />
                ))}
              </span>
            </button>
          );
        })}
        </div>
        <div className="spl-akt">
          {/* Die eine Haupt-Schaltfläche (Taktik/Einsatzliste) sitzt oben in der Seitenleiste, hier nur Nebenwege. */}
          {tag.gewertet ? (
            <button type="button" className="spl-knopf" onClick={() => ctx.onNavigate?.("seasonV2")} data-testid="spielplan-spieltag-ansehen">
              Spieltag ansehen
            </button>
          ) : null}
          {gegner ? (
            <button type="button" className="spl-knopf" onClick={() => ctx.onOpenTeam?.(gegner.teamId)} data-testid="spielplan-gegner">
              Gegner ansehen
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------- Ansicht */

export default function SpielplanSaison({ ctx, gameState }: { ctx: SpKontext; gameState: GameState }) {
  const tag = ctx.modell.tage[ctx.st - 1] ?? ctx.modell.tage[0];
  if (!tag) return null;
  return (
    <div className="spl-saison" data-testid="spielplan-saison">
      <section className="spl-pan spl-leiste" aria-label="Spieltage der Saison">
        {ctx.modell.tage.map((t) => (
          <Kachel key={t.nr} ctx={ctx} tag={t} />
        ))}
      </section>
      <SpieltagTafel ctx={ctx} tag={tag} />
      <BlickTafel ctx={ctx} tag={tag} gameState={gameState} />
    </div>
  );
}
