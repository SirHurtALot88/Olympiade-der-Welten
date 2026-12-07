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
  type SpTicket,
} from "@/lib/foundation/spielplan-modell";
import { SP_ACHSE_NAME } from "@/lib/foundation/spielplan-modell";
import { punkteText } from "@/lib/standings/punkte-tafel";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import type { GameState } from "@/lib/data/olyDataTypes";

import { DiszIcon, DiszMarke, Ico, ModusMarke, Wappen, deZahl, kuerzelVon, platzText, type SpKontext } from "./spielplan-teile";

const GRUPPE = ["A", "B", "C", "D", "E", "F"];

/** Farbe eines Einsatzes nach dem Ausgang (Gruppe: Platz 1 = Sieg, Platz 2 = Remis), nicht nach der nackten Punktzahl. */
function punkteKlasse(s: SpSeite): string {
  return s.ausgang == null ? "" : s.ausgang === "sieg" ? "g" : s.ausgang === "remis" ? "u" : "n";
}

/* ---------------------------------------------------------------------------------------------- Leiste */

function seiteText(s: SpSeite): string {
  if (!s.gewertet) return "–";
  if (s.podId) return s.platz != null ? `${s.platz}. Pl.` : "–";
  if (s.e1 != null && s.e1Gegner != null) return `${s.e1}:${s.e1Gegner}`;
  return s.punkte != null ? `${punkteText(s.punkte)} P` : "–";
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
                <i key={i} className={punkteKlasse(s)} title={seiteText(s)} />
              ))}
            </span>
            <b className={`bc-t p${w.stufe ?? 0}`} data-bc-tip={`${punkteText(w.punkte ?? 0)} von ${w.moeglich} Punkten`}>{punkteText(w.punkte ?? 0)} P</b>
          </>
        ) : tag.aktuell ? (
          <span className="naechst">als Nächstes</span>
        ) : (
          <span className="offen">offen</span>
        )}
      </span>
      <span className="e1 bc-t">{tag.gewertet && w ? w.seiten.map(seiteText).join(" · ") : " "}</span>
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------- Duelle und Gruppen */

function Duell({ ctx, tag, p, slot, i }: { ctx: SpKontext; tag: SpTag; p: SpPaarung; slot: SpSlot; i: 0 | 1 }) {
  const { modell } = ctx;
  const heim = modell.teamVon.get(p.heim);
  const gast = modell.teamVon.get(p.gast);
  const e: SpDuellErgebnis | null = p.slots[i];
  const mein = ctx.ownTeamId != null && (p.heim === ctx.ownTeamId || p.gast === ctx.ownTeamId);
  const blick = p.heim === ctx.blickId || p.gast === ctx.blickId;
  const gewertet = Boolean(e?.gewertet);
  const sieg = gewertet && e?.punkteHeim != null && e.punkteGast != null ? Math.sign(e.punkteHeim - e.punkteGast) : 0;
  const rh = modell.rangStaerke[slot.disziplinId]?.[p.heim];
  const rg = modell.rangStaerke[slot.disziplinId]?.[p.gast];
  const roh = rohText(e?.roh);
  const tipp = gewertet ? [roh, e?.e1 ? "Ergebnis E1: 0 bis 10 je Seite" : null, e?.quelle ? `Quelle: ${e.quelle === "arena" ? "Arena" : e.quelle === "pps_duell" ? "PPS-Duell" : e.quelle}` : null].filter(Boolean).join(" · ") : undefined;
  return (
    <div className={`spl-du${mein ? " ich" : ""}${blick && !mein ? " blick" : ""}`} data-testid="spielplan-duell">
      <span className={`tm2${sieg < 0 ? " verl" : ""}`}>
        <Wappen team={heim} />
        <b>{heim?.name ?? p.heim}</b>
        <Ico name="haus" />
      </span>
      <span className="mi">
        {gewertet && e ? (
          <>
            <strong className="bc-t" data-bc-tip={tipp} tabIndex={0}>
              {e.e1 ? e1Text(e.e1) : `${punkteText(e.punkteHeim ?? 0)} : ${punkteText(e.punkteGast ?? 0)}`}
            </strong>
            <small className="bc-t">{e.e1 ? `${punkteText(e.punkteHeim ?? 0)} : ${punkteText(e.punkteGast ?? 0)} Punkte` : "Teampunkte"}</small>
          </>
        ) : (
          <>
            <span className="pf bc-t">
              <b className={rh != null && rg != null && rh < rg ? "plus" : ""}>{rh ?? "–"}.</b> gegen <b className={rh != null && rg != null && rg < rh ? "plus" : ""}>{rg ?? "–"}.</b>
            </span>
            <small>Kaderstärke-Rang {kuerzelVon(slot.disziplinId, slot.name)}</small>
          </>
        )}
      </span>
      <span className={`tm2 g${sieg > 0 ? " verl" : ""}`}>
        <Wappen team={gast} />
        <b>{gast?.name ?? p.gast}</b>
      </span>
      {p.istRueckspiel && tag.nr > 0 ? <i className="rueck" title={`Rückspiel, Hinspiel: Spieltag ${p.hinspielNr}`} /> : null}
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
                <strong className={`bc-t p${m.platz === 1 ? 4 : m.platz === 2 ? 2 : 0}`}>{punkteText(m.punkte ?? 0)} P</strong>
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

/** Tooltip der Tageskasse, mit dem Faktor des Spieltagsprogramms (07.12., lib/arena/arena-programm.ts), wenn er gilt. */
function ticketTipp(ticket: SpTicket | null): string | undefined {
  if (!ticket || ticket.art === "aus") return undefined;
  const programm = ticket.programm != null ? ` · Spieltagsprogramm ×${deZahl(ticket.programm, 2)} (große Disziplinen und Vierer-Kämpfe ziehen mehr Publikum)` : "";
  if (ticket.art === "einnahme") return `${ticket.gebucht ? "gebuchte Tageskasse" : "erwartete Tageskasse (Stand heute, ohne weitere Ereignisse)"}${programm}`;
  return `Auslastung des Hauses (öffentlich), die Einnahme sieht nur der Besitzer${programm}`;
}

/** PUNKTE NACH GRÖSSE (07.12.): kleine Marke „3 Punkte“ an Großdisziplinen (5–6 Starter je Team). */
function GrossMarke({ slot }: { slot: SpSlot }) {
  const tipp = slot.pod
    ? `Großdisziplin: ${slot.spieler ?? "5–6"} Starter je Team · Vierergruppe 3-2-1-0 statt 2-1-0-0`
    : `Großdisziplin: ${slot.spieler ?? "5–6"} Starter je Team · Sieg 3 Punkte, Remis 1,5, Niederlage 0`;
  return (
    <span className="spl-tag gross" data-bc-tip={tipp} data-testid="spielplan-slot-gross">
      3 Punkte
    </span>
  );
}

function SlotKopf({ slot, tag }: { slot: SpSlot; tag: SpTag }) {
  const bild = einsatzlisteKulisseBild(slot.disziplinId, slot.kulisseId);
  const hover = [slot.modusTipp, slot.kulisseLabel ? `Kulisse: ${slot.kulisseLabel}` : null].filter(Boolean).join(" · ");
  return (
    <div className="spl-dk" style={{ "--ac": `var(--spl-${slot.achse})` } as CSSProperties} data-testid="spielplan-slot-kopf">
      {bild ? <i className="bg" style={{ backgroundImage: `url(${bild})` }} /> : null}
      <DiszIcon id={slot.disziplinId} name={slot.name} />
      <span className="txt">
        <b data-testid="spielplan-slot-name">{slot.formatMarke ?? slot.name}</b>
        <small>
          <span className="ach">{SP_ACHSE_NAME[slot.achse]}</span> · {slot.spieler ?? "–"} Plätze je Team{slot.durchgang ? ` · ${slot.durchgang}. Durchgang der Saison` : ""}
        </small>
      </span>
      <span className="sp" />
      {slot.grossdisziplin ? <GrossMarke slot={slot} /> : null}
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
  return (
    <section className="spl-pan spl-tag-pan" data-testid="spielplan-spieltag">
      <div className="spl-pk">
        <h2>Spieltag {tag.nr}</h2>
        <span className={`spl-tag ${tag.gewertet ? "g" : tag.aktuell ? "go" : ""}`}>{tag.gewertet ? "gewertet" : tag.aktuell ? "als Nächstes · in Planung" : "offen"}</span>
        <span className="spl-tag">Liga {ctx.liga}</span>
        <span className="sp" />
        <small className="u">
          {tag.gewertet ? (
            "Ergebnis 0 bis 10 je Seite (E1) · Sieg 2, Remis 1 Punkt je Disziplin (Großdisziplin 3 / 1,5) · Rohwert im Hover"
          ) : (
            <>
              Vor dem Spiel: Kaderstärke-Rang beider Teams in der Disziplin · <Ico name="haus" /> = Heimrecht
            </>
          )}
        </small>
        <button type="button" className="nav" aria-label="Vorheriger Spieltag" disabled={tag.nr <= 1} onClick={() => ctx.setSt(Math.max(1, tag.nr - 1))}>
          <BcIcon name="links" />
        </button>
        <button type="button" className="nav" aria-label="Nächster Spieltag" disabled={tag.nr >= ctx.modell.anzahlTage} onClick={() => ctx.setSt(Math.min(ctx.modell.anzahlTage, tag.nr + 1))}>
          <BcIcon name="rechts" />
        </button>
      </div>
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
            <div key={s.slot} className="spl-dsp">
              {duellen.map((p) => (
                <Duell key={p.id} ctx={ctx} tag={tag} p={p} slot={s} i={s.slot} />
              ))}
            </div>
          ),
        )}
      </div>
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
  const danach = wege.filter((x) => x.nr > Math.max(tag.nr, modell.aktuellerTag - 1)).slice(0, 5);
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
            {gegner ? `${w?.heim ? "Heim gegen " : "Auswärts bei "}${gegner.name}` : w?.nurGruppen ? "Zwei Vierergruppen" : "Kein Gegner"}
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
                      {s.pod ? platzText(seite.platz) : seite.e1 != null ? `${seite.e1} : ${seite.e1Gegner}` : "–"} · {punkteText(seite.punkte ?? 0)} P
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
        <div className="spl-z2">
          <span>
            <Ico name="ticket" /> {w?.heim ? "Heimspiel: Ticket-Einnahme" : "Auswärts: keine Ticket-Einnahme"}
          </span>
          <b className={`bc-t ${ticket?.art === "einnahme" ? "plus" : "null"}`} data-bc-tip={ticketTipp(ticket)}>
            {!w?.heim ? "–" : ticket?.art === "einnahme" ? `+${deZahl(ticket.wert, 2)} C` : ticket?.art === "auslastung" ? `${ticket.prozent} % voll` : "Arena-Regel aus"}
          </b>
        </div>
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
                {wege[w.hinspielNr - 1]?.punkte != null ? ` · ${punkteText(wege[w.hinspielNr - 1]!.punkte!)} von ${wege[w.hinspielNr - 1]!.moeglich} P` : ""}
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
              ? `${punkteText(w?.punkteNach ?? 0)} Punkte${tag.nr === letzterGewerteter && blick?.tabellenRang != null ? ` · ${blick.tabellenRang}.` : ""}`
              : blick?.tabellenRang != null
                ? `${blick.tabellenRang}. · ${punkteText(blick.tabellenPunkte ?? 0)} Punkte`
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
          {aktTag && eigen ? (
            <button type="button" className="spl-knopf haupt" onClick={() => ctx.onNavigate?.("lineup")} data-testid="spielplan-einsatzliste">
              Einsatzliste setzen
            </button>
          ) : tag.gewertet ? (
            <button type="button" className="spl-knopf haupt" onClick={() => ctx.onNavigate?.("seasonV2")} data-testid="spielplan-spieltag-ansehen">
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
