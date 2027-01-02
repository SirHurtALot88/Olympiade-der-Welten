"use client";

/**
 * DEIN SPIEL (Mockup 17.12.): die Paarung des Blick-Teams an diesem Spieltag, einmal und gross. Oben die beiden Teams mit Logo, Form und der
 * Gegenueberstellung (vor dem Spiel) bzw. dem Ergebnis (danach); darunter je Disziplin Rang, Schluesselspieler mit Bild, Name und Wert,
 * nach dem Spiel Ergebnis und Player Points. Gerechnet wird im Spielplan-Modell (gezeigt = gebucht).
 * Scouting-Nebel: fremde Spieler zeigen nur die Stufe, die das Scouting erlaubt (`topSpieler` ueber `sichtWert`).
 */
import { useMemo, type CSSProperties, type ReactNode } from "react";

import { BcIcon, NamenLink, SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { PassendText } from "@/components/foundation/PassendText";
import type { GameState } from "@/lib/data/olyDataTypes";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { rohText, ticketFuer, topSpieler, type SpSlot, type SpTag, type SpTeam, type SpTopSpieler } from "@/lib/foundation/spielplan-modell";
import { begegnung, erwartungDuell, formVor, SP_KNAPP, type SpTabellenZeile } from "@/lib/foundation/spielplan-prognose";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { istGrosseDisziplin } from "@/lib/resolve/drei-punkte";

import { deZahl, DiszIcon, grosseDisziplinHinweis, ModusMarke, nurGruppenName, podArt, tippZeilen, Wappen, type SpKontext } from "./spielplan-teile";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { formTon } from "@/lib/season/saisonstand-modern-logik";

/* ---------------------------------------------------------------------------------------------- Bausteine */

function Form({ punkte, von, max }: { punkte: Array<{ nr: number; punkte: number }>; von: number; max: number }) {
  const tipp = punkte.length ? `Punkte der Spieltage ${punkte[0]!.nr} bis ${punkte[punkte.length - 1]!.nr}\nje Spieltag 0 bis ${formatPunkte(max)}` : `Noch keine Wertung vor Spieltag ${von}`;
  return (
    <span className="spl-fm" data-bc-tip={tipp} tabIndex={0}>
      {punkte.length === 0 ? <i className="leer">–</i> : punkte.map((p) => <i key={p.nr} className={`ton-${formTon(p.punkte)}`}>{formatPunkte(p.punkte)}</i>)}
    </span>
  );
}

function beziehung(a: string, b: string) {
  const v = getTeamRelationship(a, b)?.value ?? 0;
  if (v <= -4) return <span className="spl-tag w" data-bc-tip="Beziehung der beiden Teams: Rivalen">Rivale {v}</span>;
  if (v >= 4) return <span className="spl-tag g" data-bc-tip="Beziehung der beiden Teams: Verbündete">verbündet +{v}</span>;
  return (
    <span className="spl-tag" data-bc-tip="Beziehung der beiden Teams: weder Rivalen noch Verbündete">
      neutral
    </span>
  );
}

function Koepfe({ spieler, gewertet, onOpenPlayer }: { spieler: SpTopSpieler[]; gewertet: boolean; onOpenPlayer?: (playerId: string) => void }) {
  const viele = spieler.length > 3;
  return (
    <span className={`spl-ko${viele ? " viele" : ""}`}>
      {spieler.map((p) => (
        <span key={p.playerId} className={`kf a-${p.achse ?? "soc"}`} data-bc-tip={`${p.name}\n${p.text.replaceAll(" · ", "\n")}`} tabIndex={0}>
          {p.portraitSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <SpielerLink id={onOpenPlayer ? p.playerId : null} als="span" className="spl-bildlink" titel={`${p.name} · Spielerprofil öffnen`}>
              <img src={p.portraitSrc} alt="" loading="lazy" />
            </SpielerLink>
          ) : (
            <i className="ph">{p.initials}</i>
          )}
          {(() => {
            const name = onOpenPlayer ? (
              <NamenLink als="span" onOpen={() => onOpenPlayer(p.playerId)} titel={`${p.name} · Spielerprofil öffnen`} testId="spielplan-spieler-name">
                {p.name}
              </NamenLink>
            ) : (
              p.name
            );
            // Immer PassendText: ein langer Name wird kleiner, nie mitten im Wort umbrochen (M6).
            return <PassendText as="span" className="na" mindest={viele ? 0.74 : 0.62}>{name}</PassendText>;
          })()}
          <b className={`bc-t${p.exakt === false ? " nebel" : ""}`}>
            {p.wert ?? "–"}
            {gewertet ? <small>PP</small> : null}
          </b>
        </span>
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------------------------------------- Disziplin-Karte */

/**
 * Mitte einer Pod-Karte (20.12.): mit wem das Blick-Team in der Gruppe steht. Heim und Gast sind NICHT zwingend in derselben Vierergruppe (die Paarung gibt nur
 * das Heimrecht), darum zaehlt der Pod des Blick-Teams. Vierergruppe: die drei Mitspieler mit Wappen und Kaderstaerke-Rang in der Disziplin (nach dem Spiel
 * mit ihrem Platz); grosse Staffel: alle Teams der Liga starten gemeinsam, nach dem Spiel der Platz des Blick-Teams im ganzen Feld.
 */
function GruppeMitte({ ctx, tag, slot }: { ctx: SpKontext; tag: SpTag; slot: SpSlot }) {
  const { modell } = ctx;
  const art = podArt(slot);
  const pod = tag.pods.find((pd) => pd.slot === slot.slot && pd.mitglieder.some((m) => m.teamId === ctx.blickId));
  if (!art || !pod) return null;
  if (art === "alle") {
    const ich = pod.mitglieder.find((m) => m.teamId === ctx.blickId);
    return (
      <span className="spl-gm alle" data-bc-tip={`Alle ${pod.mitglieder.length} Teams starten gemeinsam\nes zählt der Platz im Feld`} tabIndex={0}>
        <b>alle {pod.mitglieder.length}</b>
        <small>{tag.gewertet && ich?.platz != null ? `Platz ${ich.platz} von ${pod.mitglieder.length}` : "Teams im Feld"}</small>
      </span>
    );
  }
  const raenge = modell.rangStaerke[slot.disziplinId] ?? {};
  const mit = pod.mitglieder.filter((m) => m.teamId !== ctx.blickId);
  const eigen = ctx.blickId === ctx.ownTeamId;
  return (
    <span className="spl-gm vier" data-bc-tip={`${eigen ? "Deine" : "Die"} Vierergruppe: die drei anderen\nZahl: Kaderstärke-Rang\nnach dem Spiel: ihr Platz`} tabIndex={0}>
      <small>{eigen ? "deine Gruppe" : "seine Gruppe"}</small>
      <span className="gl">
        {mit.map((m) => {
          const t = modell.teamVon.get(m.teamId);
          return (
            <span key={m.teamId} className="gt">
              <TeamLink id={m.teamId} als="span" className="spl-bildlink">
                <Wappen team={t} klasse="s" />
              </TeamLink>
              <b className="bc-t">{tag.gewertet && m.platz != null ? `${m.platz}.` : raenge[m.teamId] != null ? `${raenge[m.teamId]}.` : "–"}</b>
            </span>
          );
        })}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------------------------------------- Karte */

function DiszKarte({ ctx, tag, slot, heim, gast, ergebnis }: { ctx: SpKontext; tag: SpTag; slot: SpSlot; heim: SpTeam; gast: SpTeam; ergebnis: ReturnType<typeof ergebnisVon> }) {
  const { modell } = ctx;
  const bild = einsatzlisteKulisseBild(slot.disziplinId, slot.kulisseId);
  const raenge = modell.rangStaerke[slot.disziplinId] ?? {};
  const rh = raenge[heim.teamId];
  const rg = raenge[gast.teamId];
  const n = Math.min(slot.spieler ?? 5, 6);
  /* Zwischen den beiden Disziplinen ist der Tag nur halb gewertet: die offene Karte zeigt weiter die Rangvorschau, kein „0 : 0“. */
  const slotFertig = tag.slotGewertet[slot.slot];
  const sh = topSpieler(modell, heim.teamId, slot.disziplinId, tag.nr, slotFertig, n);
  const sg = topSpieler(modell, gast.teamId, slot.disziplinId, tag.nr, slotFertig, n);
  const teile = (slot.formatMarke ?? slot.name).split(" · ");
  const mut = slot.mutatoren.filter(Boolean);
  const mutTipp = mut.length ? `Mutatoren heute:\n${mut.map(traitAnzeige).join("\n")}${slot.mutatorTreffer[0] != null ? `\nTreffer: ${slot.mutatorTreffer[0]} und ${slot.mutatorTreffer[1]}` : ""}` : null;
  const blickHeim = ctx.blickId === heim.teamId;

  let zl: string;
  let zr: string;
  let vl = false;
  let vr = false;
  let mittelLabel: string;
  let mittelTipp: string;
  let marke: { text: string; klasse: string; tipp?: string } | null = null;
  const e = ergebnis?.[slot.slot];
  if (!slotFertig) {
    zl = rh != null ? `${rh}.` : "–";
    zr = rg != null ? `${rg}.` : "–";
    if (rh != null && rg != null) {
      vl = rg - rh > SP_KNAPP;
      vr = rh - rg > SP_KNAPP;
    }
    mittelLabel = "Kaderstärke-Rang und Schlüsselspieler";
    mittelTipp = "Große Zahl: Kaderstärke-Rang (1 = bester)\nKöpfe: beste Spieler dafür\nFremde: nur so weit gescoutet";
    if (!slot.pod) {
      const urteil = erwartungDuell(blickHeim ? rh : rg, blickHeim ? rg : rh, slot.siegPunkte).urteil;
      if (urteil === "knapp") marke = { text: "knapp", klasse: "kn", tipp: `Ränge höchstens ${SP_KNAPP} auseinander\nPrognose: offen` };
      else {
        const favorit = (urteil === "sieg") === blickHeim ? heim : gast;
        const du = favorit.teamId === ctx.ownTeamId;
        marke = { text: `Vorteil ${du ? "du" : favorit.kuerzel}`, klasse: favorit.teamId === ctx.blickId ? "g" : "w", tipp: `Favorit: ${favorit.name}\nRang mehr als ${SP_KNAPP} besser` };
      }
    }
  } else {
    const wh = modell.wege.get(heim.teamId)?.[tag.nr - 1]?.seiten[slot.slot];
    const wg = modell.wege.get(gast.teamId)?.[tag.nr - 1]?.seiten[slot.slot];
    const ph = wh?.punkte ?? 0;
    const pg = wg?.punkte ?? 0;
    if (slot.pod) {
      zl = wh?.platz != null ? `${wh.platz}.` : "–";
      zr = wg?.platz != null ? `${wg.platz}.` : "–";
      mittelLabel = "Platz und beste Spieler";
      mittelTipp = podArt(slot) === "alle" ? "Große Zahl: Platz im ganzen Feld\nKöpfe: beste Spieler (Player Points)" : `Große Zahl: Platz in der Vierergruppe\nPunkte: ${slot.siegPunkte}, 1, 0, 0\nKöpfe: beste Spieler (Player Points)`;
    } else {
      zl = e?.e1 ? String(e.e1[0]) : String(ph);
      zr = e?.e1 ? String(e.e1[1]) : String(pg);
      mittelLabel = "Ergebnis und beste Spieler";
      mittelTipp = [rohText(e?.roh), "Große Zahl: Ergebnis 0 bis 10 je Seite", "Köpfe: beste Spieler (Player Points)"].filter(Boolean).join("\n");
    }
    vl = ph > pg;
    vr = pg > ph;
    const meine = blickHeim ? ph : pg;
    const ihre = blickHeim ? pg : ph;
    marke = { text: `${formatPunkte(ph)} : ${formatPunkte(pg)} Punkte`, klasse: meine === ihre ? "" : meine > ihre ? "g" : "w" };
  }

  return (
    <div className={`spl-dp a-${slot.achse}${podArt(slot) ? ` pod ${podArt(slot)}` : ""}`} data-testid="spielplan-slot-kopf" style={{ "--ac": `var(--spl-${slot.achse})` } as CSSProperties}>
      {bild ? <i className="bg" style={{ backgroundImage: `url(${bild})` }} /> : null}
      <div className="dk">
        <DiszIcon id={slot.disziplinId} name={slot.name} />
        <h4 data-testid="spielplan-slot-name" className={teile[1] ? "lang" : undefined}>
          {teile[0]}
          {teile[1] ? <> · <em>{teile.slice(1).join(" · ")}</em></> : null}
        </h4>
        <span className="sp" />
        <span className={`spl-tag${istGrosseDisziplin(slot.spieler) ? " g" : ""}`} data-testid="spielplan-slot-plaetze" data-bc-tip={`${slot.spieler ?? "–"} Spieler je Team${grosseDisziplinHinweis(slot)}${slot.durchgang ? ` · ${slot.durchgang}. Durchgang der Saison` : ""}`} tabIndex={0}>
          {slot.spieler ?? "–"} Plätze
        </span>
        {slot.formatVariante ? (
          <span className="spl-tag go" data-testid="spielplan-slot-format" data-bc-tip={slot.formatTipp ? tippZeilen(slot.formatTipp) : "Variante dieses Spiels"} tabIndex={0}>
            Variante
          </span>
        ) : null}
        <ModusMarke slot={slot} />
        {mutTipp ? (
          <span className="spl-tag" data-bc-tip={mutTipp} tabIndex={0}>
            Mut.
          </span>
        ) : null}
      </div>
      <div className="kb">
        <b className={`bc-t${vl ? " vorn" : ""}${zl.length > 2 ? " z2" : ""}`}>{zl}</b>
        <Koepfe spieler={sh} gewertet={slotFertig} onOpenPlayer={ctx.onOpenPlayer} />
        <span className="mi">
          <span className="gk" data-bc-tip={mittelTipp} tabIndex={0}>
            {mittelLabel}
          </span>
          {marke ? (
            <span className={`spl-tag ${marke.klasse}`} data-bc-tip={marke.tipp} tabIndex={marke.tipp ? 0 : undefined}>
              {marke.text}
            </span>
          ) : null}
          <GruppeMitte ctx={ctx} tag={tag} slot={slot} />
        </span>
        <Koepfe spieler={sg} gewertet={slotFertig} onOpenPlayer={ctx.onOpenPlayer} />
        <b className={`bc-t r${vr ? " vorn" : ""}${zr.length > 2 ? " z2" : ""}`}>{zr}</b>
      </div>
    </div>
  );
}

function ergebnisVon(tag: SpTag, heimId: string, gastId: string) {
  return tag.paarungen.find((p) => p.heim === heimId && p.gast === gastId)?.slots ?? null;
}

/* ---------------------------------------------------------------------------------------------- Ansicht */

export default function SpielplanSpiel({ ctx, tag, gameState, nach }: { ctx: SpKontext; tag: SpTag; gameState: GameState; nach: SpTabellenZeile[] | null }) {
  const { modell, blickId } = ctx;
  const paarung = tag.paarungen.find((p) => p.heim === blickId || p.gast === blickId) ?? null;
  const heim = paarung ? modell.teamVon.get(paarung.heim) : undefined;
  const gast = paarung ? modell.teamVon.get(paarung.gast) : undefined;
  const gegnerId = paarung ? (paarung.heim === blickId ? paarung.gast : paarung.heim) : null;
  const beg = useMemo(() => begegnung(modell, blickId, tag.nr), [modell, blickId, tag.nr]);
  const nurGruppen = tag.slots[0].pod && tag.slots[1].pod;
  const blickHeim = paarung?.heim === blickId;
  const ticket = useMemo(() => (blickHeim ? ticketFuer(gameState, blickId, tag.matchdayId, blickId === ctx.ownTeamId) : null), [gameState, blickHeim, blickId, tag.matchdayId, ctx.ownTeamId]);
  const ticketTipp = ticket?.art === "einnahme" ? `Heimspiel: ${ticket.gebucht ? "gebuchte" : "erwartete"} Tageskasse +${deZahl(ticket.wert, 2)} C` : ticket?.art === "auslastung" ? `Heimspiel: Haus zu ${ticket.prozent} % voll (die Einnahme sieht nur der Besitzer)` : "Heimrecht";

  const slotsFertig = tag.slotGewertet.filter(Boolean).length;
  const halbGewertet = tag.gewertet && slotsFertig < tag.slotGewertet.length;
  const kopfTags = (
    <>
      <span
        className={`spl-tag ${halbGewertet ? "go" : tag.gewertet ? "g" : tag.aktuell ? "go" : ""}`}
        data-testid="spielplan-status"
        data-bc-tip={halbGewertet ? "Eine der beiden Disziplinen dieses Spieltags ist gespielt, die andere ist noch offen." : undefined}
        tabIndex={halbGewertet ? 0 : undefined}
      >
        {halbGewertet ? `${slotsFertig} von ${tag.slotGewertet.length} gewertet` : tag.gewertet ? "gewertet" : tag.aktuell ? "als Nächstes" : "offen"}
      </span>
      {paarung && gegnerId && !tag.gewertet ? beziehung(blickId, gegnerId) : null}
      {gegnerId ? (
        beg.art === "einzig" ? (
          <span className="spl-tag" data-bc-tip="Die beiden Teams treffen in dieser Saison nur einmal aufeinander, es gibt kein Rückspiel." tabIndex={0}>
            einziges Duell der Saison
          </span>
        ) : beg.art === "rueck" ? (
          <span className="spl-tag" data-bc-tip={`Rückspiel, das Hinspiel war am Spieltag ${beg.andereNr}.`} tabIndex={0}>
            Rückspiel
          </span>
        ) : (
          <span className="spl-tag" data-bc-tip={`Hinspiel, das Rückspiel ist am Spieltag ${beg.andereNr}.`} tabIndex={0}>
            Hinspiel
          </span>
        )
      ) : null}
      {nurGruppen ? (
        <span className="spl-tag pod" data-bc-tip={tag.slots.some((s) => podArt(s) === "alle") ? "Beide Disziplinen: Gruppe oder ganzes Feld\nPaarung gibt nur das Heimrecht" : "Beide Disziplinen: Vierergruppen\nPaarung gibt nur das Heimrecht"} tabIndex={0}>
          {nurGruppenName(tag.slots) === "4er-Gruppen" ? "nur Gruppen" : "nur Gruppe und Feld"}
        </span>
      ) : null}
    </>
  );

  const team = (t: SpTeam | undefined, seite: "h" | "g") => {
    if (!t) return <div className={`spl-tm ${seite}`} />;
    const du = t.teamId === ctx.ownTeamId;
    const f = formVor(modell, t.teamId, tag.nr);
    return (
      <div className={`spl-tm ${seite}`}>
        <TeamLink id={ctx.onOpenTeam ? t.teamId : null} als="span" className="spl-bildlink" titel={`${t.name} · Teamseite öffnen`}>
          <Wappen team={t} klasse="riesig" />
        </TeamLink>
        <div className="txt">
          <span className="zl">
            <span className="ort" data-bc-tip={seite === "h" ? (t.teamId === blickId ? ticketTipp : "Heimrecht dieses Spieltags") : "Gast in dieser Paarung"} tabIndex={0}>
              {seite === "h" ? "Heim" : "Gast"}
            </span>
            {du ? <span className="spl-tag go">du</span> : null}
          </span>
          <h3>
            {ctx.onOpenTeam ? (
              <NamenLink onOpen={() => ctx.onOpenTeam?.(t.teamId)} titel={`${t.name} · Teamseite öffnen`} testId="spielplan-team-name">
                {t.name}
              </NamenLink>
            ) : (
              t.name
            )}
          </h3>
          <span className="zl">
            {seite === "g" ? <Form punkte={f} von={tag.nr} max={Math.max(0, ...ctx.maxJeSpieltag)} /> : null}
            <span className="gk">Form</span>
            {seite === "h" ? <Form punkte={f} von={tag.nr} max={Math.max(0, ...ctx.maxJeSpieltag)} /> : null}
          </span>
        </div>
      </div>
    );
  };

  /* ---- Mitte: vor dem Spiel die Gegenueberstellung, danach das Ergebnis */
  let mitte: ReactNode = null;
  if (heim && gast) {
    if (tag.gewertet) {
      const ph = modell.wege.get(heim.teamId)?.[tag.nr - 1]?.punkte ?? 0;
      const pg = modell.wege.get(gast.teamId)?.[tag.nr - 1]?.punkte ?? 0;
      const z = nach?.find((x) => x.team.teamId === blickId);
      mitte = (
        <div className="spl-erg">
          <span className="gk" data-bc-tip={"Sieg: 2 Punkte\nSieg mit 5 oder 6 Plätzen: 3\nUnentschieden: 1"} tabIndex={0}>
            {halbGewertet ? "Punkte bisher" : "Punkte des Spieltags"}
          </span>
          <strong className="bc-t">
            {formatPunkte(ph)}
            <i>:</i>
            {formatPunkte(pg)}
          </strong>
          {z ? (
            <span className="spl-tag go" data-bc-tip="Tabelle nach diesem Spieltag" tabIndex={0}>
              {halbGewertet ? "bisher" : "danach"} Platz {z.rang} · {formatPunkte(z.punkte)} Punkte
            </span>
          ) : null}
        </div>
      );
    } else {
      const vgl = (a: number | null | undefined, b: number | null | undefined, kleinerBesser: boolean): [string, string] => {
        if (a == null || b == null || a === b) return ["", ""];
        return (a < b) === kleinerBesser ? ["vorn", "hint"] : ["hint", "vorn"];
      };
      const zeilen: Array<{ label: string; l: string; r: string; k: [string, string]; tipp?: string }> = [
        { label: "Tabellenplatz", l: heim.tabellenRang != null ? `${heim.tabellenRang}.` : "–", r: gast.tabellenRang != null ? `${gast.tabellenRang}.` : "–", k: vgl(heim.tabellenRang, gast.tabellenRang, true), tipp: "Tabellenplatz heute" },
        { label: "Punkte", l: formatPunkte(heim.tabellenPunkte ?? 0), r: formatPunkte(gast.tabellenPunkte ?? 0), k: vgl(heim.tabellenPunkte ?? 0, gast.tabellenPunkte ?? 0, false), tipp: "Punkte heute" },
        { label: "Kaderstärke", l: modell.rangGesamt[heim.teamId] != null ? `${modell.rangGesamt[heim.teamId]}.` : "–", r: modell.rangGesamt[gast.teamId] != null ? `${modell.rangGesamt[gast.teamId]}.` : "–", k: vgl(modell.rangGesamt[heim.teamId], modell.rangGesamt[gast.teamId], true), tipp: "Rang der sechs besten Spieler im Vergleich der Liga (Rang 1 ist der beste)" },
        { label: "3P-2P-U-N", l: heim.bilanz ?? "–", r: gast.bilanz ?? "–", k: ["kl", "kl"], tipp: heim.bilanzTipp && gast.bilanzTipp ? `${heim.name}: ${heim.bilanz ?? "–"}\n${gast.name}: ${gast.bilanz ?? "–"}\nSiege 3P · Siege 2P · Remis · Niederlagen` : "Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen" },
      ];
      mitte = (
        <div className="spl-band">
          {zeilen.map((z) => (
            <div key={z.label} className="bz">
              <b className={`l bc-t ${z.k[0]}`}>{z.l}</b>
              <span data-bc-tip={z.tipp} tabIndex={0}>
                {z.label}
              </span>
              <b className={`bc-t ${z.k[1]}`}>{z.r}</b>
            </div>
          ))}
        </div>
      );
    }
  }

  return (
    <section className="spl-pan spl-spiel" data-testid="spielplan-spiel">
      <div className="spl-pk">
        <h2 data-testid="spielplan-spieltag">Spieltag {tag.nr}</h2>
        {kopfTags}
        <span className="sp" />
        {gegnerId ? (
          <button type="button" className="spl-knopf" onClick={() => ctx.onOpenTeam?.(gegnerId)} data-testid="spielplan-gegner">
            Gegner ansehen
          </button>
        ) : null}
        <button type="button" className="nav" aria-label="Vorheriger Spieltag" disabled={tag.nr <= 1} onClick={() => ctx.setSt(Math.max(1, tag.nr - 1))}>
          <BcIcon name="links" />
        </button>
        <button type="button" className="nav" aria-label="Nächster Spieltag" disabled={tag.nr >= modell.anzahlTage} onClick={() => ctx.setSt(Math.min(modell.anzahlTage, tag.nr + 1))}>
          <BcIcon name="rechts" />
        </button>
      </div>
      {heim && gast ? (
        <>
          <div className="spl-duell" data-testid="spielplan-duell">
            {team(heim, "h")}
            {mitte}
            {team(gast, "g")}
          </div>
          <div className="spl-dz2">
            {tag.slots.map((s) => (
              <DiszKarte key={s.slot} ctx={ctx} tag={tag} slot={s} heim={heim} gast={gast} ergebnis={ergebnisVon(tag, heim.teamId, gast.teamId)} />
            ))}
          </div>
        </>
      ) : (
        <div className="spl-leer">
          <h3>Kein Spiel an diesem Spieltag</h3>
          <p>Für dieses Team steht an diesem Spieltag keine Paarung im Spielplan.</p>
        </div>
      )}
    </section>
  );
}
