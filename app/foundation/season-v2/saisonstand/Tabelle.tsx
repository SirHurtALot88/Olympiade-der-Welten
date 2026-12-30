"use client";

/**
 * SAISONSTAND, die Tabelle: alle Teams der Liga ohne Rollen, sortierbar, Ansicht „Sport" oder „Verein".
 * Vorlage: Mockup 22.12. (`.st.tab`). Spaltenkopf, Sortierregel und Hover kommen aus den Bestenlisten-Bausteinen.
 */
import { cloneElement, Fragment, isValidElement, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from "react";

import { naechsterSort, sortiere, Spaltenkopf, TipInhalt, Tz, type Sort, type Spalte } from "@/app/foundation/bestenliste/teile";
import { DIkon, ergebnisText, gegnerText, mitVorzeichen, RangKaestchen, TeamWappen, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { SpielTip } from "@/app/foundation/season-v2/saisonstand/SpielTip";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { NamenLink } from "@/components/foundation/broadcast";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { formatNlMoney } from "@/components/foundation/new-look";
import { buildGuvBreakdown } from "@/lib/finance/guv-breakdown";
import { nebelStufe10 } from "@/lib/finance/nebel-kasse-filter";
import { sponsorOhneTvGeld, tvGeldAusPosten, tvGeldVonZeile } from "@/lib/finance/season-end-guv";
import { formTon } from "@/lib/season/saisonstand-modern-logik";
import { BEREICHE, ZONEN_NAME, type Bereich } from "@/lib/season/saisonstand-liga-modell";
import { formkartenStrafeSatz, type FormkartenStrafe } from "@/lib/season/form-card-penalty-service";
import { beschreibeBilanz, BILANZ_KOPF, formatiereAusgleich, siegeNachPunkten, staffelAusgleich, type SaisonBilanz } from "@/lib/standings/standings-bilanz";

export type TabellenExtra = {
  bilanz: ReadonlyMap<string, SaisonBilanz> | undefined;
  formkarten: (teamId: string) => { remainingPositive: number; poolPositive: number; cards: number; poolCards: number; remainingNegative: number } | null;
  /** Formkarten-Abzug, der schon in den Punkten steckt. */
  strafe: (teamId: string) => FormkartenStrafe | null;
  /** Disziplinen je Bereich (Katalog-Ids) in fester Reihenfolge. */
  bereichDisziplinen: Record<Bereich, readonly string[]>;
  /** Marke zum Ausgang nach dem Saisonende („Aufstieg“, „Abstieg“, „Bleibt“). */
  endMarke: (team: Team) => ReactNode;
};

type TSpalte = Spalte & { gruppe: string; aufsteigend?: boolean; wert: (t: Team) => string | number | null; zelle: (t: Team) => ReactNode; kopfTip?: ReactNode };

const BEREICH_NAME: Record<Bereich, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const BEREICH_FARBE: Record<Bereich, string> = { pow: "var(--bereich-pow)", spe: "var(--bereich-spe)", men: "var(--bereich-men)", soc: "var(--bereich-soc)" };

const geld = (wert: number | null | undefined, vorzeichen = false) => <span className={vorzeichen && wert != null && wert < 0 ? "runter" : undefined}>{formatNlMoney(wert)}</span>;

function kaderListe(t: Team, feld: "marketValue" | "salary", titel: string) {
  const liste = (t.zeile.hoverKader ?? [])
    .filter((s) => s[feld] != null)
    .sort((a, b) => (b[feld] ?? 0) - (a[feld] ?? 0))
    .slice(0, 5);
  return liste.length === 0 ? null : <TipInhalt titel={`${titel} · ${t.zeile.teamName}`} zeilen={liste.map((s) => ({ l: s.name, w: formatNlMoney(s[feld]) }))} fuss="Die fünf höchsten im Kader." />;
}

function guvHerkunft(t: Team, guv: number) {
  const posten = t.zeile.guvPosten;
  if (!posten?.length) return null;
  const zerlegung = buildGuvBreakdown({ posten, sponsorTotal: t.zeile.sponsorTotal, salaryTotal: t.zeile.salaryTotal, guv, transferNet: t.zeile.transferNet, apron: null });
  const zeilen = zerlegung.lines.map((z) => ({ l: `${z.label.split(" (")[0]}${z.counted ? "" : " · zählt nicht"}`, w: formatNlMoney(z.value) }));
  return <TipInhalt titel={`GuV · ${t.zeile.teamName}`} zeilen={[...zeilen, { l: "GuV", w: formatNlMoney(guv), summe: true }]} />;
}

/** GuV fremder Teams ist nur die Mitte einer 10er-Stufe: dann zählt und zeigt die Stufe, nie eine genaue Zahl. */
const guvIstStufe = (t: Team) => t.zeile.kasse != null && !t.zeile.kasse.exakt;

function VerlaufBild({ raenge, groesse, linie, liga }: { raenge: readonly number[]; groesse: number; linie: number; liga: 1 | 2 }) {
  if (raenge.length < 2 || groesse < 2) return <span className="bl-m0">–</span>;
  const n = raenge.length;
  const px = (i: number) => 3 + (i / (n - 1)) * 90;
  const py = (p: number) => 2.5 + ((p - 1) / (groesse - 1)) * 19;
  const trend = raenge[Math.max(n - 4, 0)]! - raenge[n - 1]!;
  const farbe = trend > 0 ? "var(--stufe-gruen)" : trend < 0 ? "var(--stufe-rot)" : "var(--bc-creme)";
  return (
    <svg className="ssn-verlauf" viewBox="0 0 96 24" preserveAspectRatio="none" role="img" aria-label="Platzentwicklung" data-testid="ssm-spark">
      {liga === 1 ? (
        <rect x="0" y={py(linie + 0.5)} width="96" height={Math.max(0, 24 - py(linie + 0.5))} fill="rgba(238,69,64,.13)" />
      ) : (
        <rect x="0" y="0" width="96" height={py(linie + 0.5)} fill="rgba(98,211,148,.13)" />
      )}
      <polyline points={raenge.map((p, i) => `${px(i).toFixed(1)},${py(p).toFixed(1)}`).join(" ")} fill="none" stroke={farbe} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={px(n - 1)} cy={py(raenge[n - 1]!)} r="2.4" fill={farbe} />
    </svg>
  );
}

function sportSpalten(ctx: SaisonKontext, extra: TabellenExtra): TSpalte[] {
  const { modell, liga, linie, naechster } = ctx;
  const teams = modell.teams;
  const n = modell.groesse;
  const hat = (f: (t: Team) => unknown) => teams.some((t) => f(t) != null);
  const bilanz = (t: Team) => extra.bilanz?.get(t.id) ?? null;
  const ergebnisseVon = (t: Team) => t.tage.flatMap((tag) => tag.spiele.map((e) => ({ ...e, st: tag.st }))).filter((e) => e.eigene != null && e.gegnerZahl != null);

  const mitStaffel = teams.some((t) => (bilanz(t)?.staffelRennen?.length ?? 0) > 0);
  const staffelZeilen = (b: SaisonBilanz) =>
    (b.staffelRennen ?? []).map((r) => ({ l: `Staffel: Platz ${r.platz} von ${r.teams} = ${zahl(r.punkte)} Punkte`, w: `als ${r.art} gezählt` }));
  const staffelTip = (t: Team) => {
    const b = bilanz(t)!;
    return (
      <TipInhalt
        titel={`Große Staffel · ${t.zeile.teamName}`}
        zeilen={[...staffelZeilen(b), { l: "Zusätzlich zur Bilanz", w: formatiereAusgleich(staffelAusgleich(b)), summe: true }]}
        fuss="Die Staffel fährt die ganze Liga und gibt Punkte nach Platz. Die Bilanz teilt sie in Viertel (3P, 2P, U, N)."
      />
    );
  };

  const rangTip = (t: Team) => (
    <TipInhalt
      titel={`Platz ${t.platz} · ${t.zeile.teamName}`}
      zeilen={[
        ...(t.vorPlatz != null ? [{ l: "Am Spieltag davor", w: `Platz ${t.vorPlatz}` }] : []),
        ...(t.verlauf.length > 0 ? [{ l: "Bester Platz der Saison", w: `Platz ${Math.min(...t.verlauf)}` }, { l: "Schlechtester Platz", w: `Platz ${Math.max(...t.verlauf)}` }] : []),
        ...(t.zone ? [{ l: ZONEN_NAME[t.zone], w: ctx.gespielt > 0 ? "Stand heute" : "Startplatz", summe: true }] : []),
      ]}
      fuss={liga === 1
        ? ctx.mitPlayoff ? `Platz 1 ist Meister. Platz ${ctx.grenzen.gefahrVon} bis ${ctx.grenzen.abstiegVon - 1} spielen Relegation (Best of 3). Ab Platz ${ctx.grenzen.abstiegVon} geht es runter.` : `Platz 1 ist Meister. Ab Platz ${ctx.grenzen.abstiegVon} geht es runter.`
        : ctx.mitPlayoff ? `Platz 1 bis ${ctx.grenzen.aufstiegBis} steigen auf. Bis Platz ${ctx.grenzen.aufstiegChanceBis} gibt es Aufstiegsspiele (Best of 3).` : `Platz 1 bis ${ctx.grenzen.aufstiegBis} steigen auf.`}
    />
  );
  const punkteTip = (t: Team) => {
    const b = bilanz(t);
    const strafe = extra.strafe(t.id);
    const abzug = strafe ? formkartenStrafeSatz(strafe) : null;
    if (!b) return <TipInhalt titel={`Punkte · ${t.zeile.teamName}`} zeilen={[{ l: "Punkte", w: zahl(t.punkte), summe: true }]} fuss={abzug ?? undefined} />;
    const { dreiP, zweiP } = siegeNachPunkten(b);
    return (
      <TipInhalt
        titel={`Punkte · ${t.zeile.teamName}`}
        zeilen={[
          { l: "Siege mit 3 Punkten", w: dreiP },
          { l: "Siege mit 2 Punkten", w: zweiP },
          { l: "Unentschieden", w: b.unentschieden },
          { l: "Niederlagen", w: b.niederlagen },
          ...(b.staffelRennen?.length ? [{ l: "Große Staffel, zusätzlich zur Bilanz", w: formatiereAusgleich(staffelAusgleich(b)) }] : []),
          ...(strafe ? [{ l: "Formkarten-Abzug", w: `−${zahl(strafe.punkte)}` }] : []),
          { l: "Punkte", w: zahl(t.punkte), summe: true },
        ]}
        fuss={abzug ?? (b.staffelRennen?.length
          ? "Ein Sieg in einer Disziplin mit 5 oder 6 Plätzen bringt 3 Punkte, sonst 2. Die Große Staffel gibt Punkte nach Platz."
          : "Ein Sieg in einer Disziplin mit 5 oder 6 Plätzen bringt 3 Punkte, sonst 2.")}
      />
    );
  };
  const abstandTip = (t: Team) => {
    const vor = teams[t.platz - 2];
    const nach = teams[t.platz];
    const grenze = teams[t.platz <= linie ? linie : linie - 1];
    return (
      <TipInhalt
        titel={`Abstände · ${t.zeile.teamName}`}
        zeilen={[
          { l: "Zum Tabellenführer", w: t.platz === 1 ? "–" : `−${zahl(t.abstand)}` },
          ...(vor?.punkte != null ? [{ l: `Zu Platz ${vor.platz} · ${vor.zeile.teamName}`, w: `−${zahl(vor.punkte - t.punkte!)}` }] : []),
          ...(nach?.punkte != null ? [{ l: `Vor Platz ${nach.platz} · ${nach.zeile.teamName}`, w: `+${zahl(t.punkte! - nach.punkte)}` }] : []),
          ...(grenze?.punkte != null && grenze.id !== t.id ? [{ l: `${t.platz <= linie ? "Vor" : "Bis"} Platz ${grenze.platz}`, w: mitVorzeichen(t.punkte! - grenze.punkte) }] : []),
          ...(ctx.restPunkte > 0 ? [{ l: "Noch zu holen", w: `bis ${ctx.restPunkte} Punkte` }] : []),
        ]}
        fuss="Bei Punktgleichheit entscheidet das Verhältnis."
      />
    );
  };
  const bilanzTip = (t: Team) => {
    const b = bilanz(t)!;
    const { dreiP, zweiP } = siegeNachPunkten(b);
    return (
      <TipInhalt
        titel={`Bilanz · ${t.zeile.teamName}`}
        zeilen={[
          { l: "3P · Siege in Disziplinen mit 5 oder 6 Plätzen", w: dreiP },
          { l: "2P · Siege in kleineren Disziplinen", w: zweiP },
          { l: "U · Unentschieden", w: b.unentschieden },
          { l: "N · Niederlagen", w: b.niederlagen },
          ...(b.staffelRennen?.length ? [{ l: "Staffel: Punkte nach Platz, zusätzlich", w: formatiereAusgleich(staffelAusgleich(b)) }] : []),
          { l: "Gewertete Disziplinen", w: b.siege + b.unentschieden + b.niederlagen, summe: true },
        ]}
        fuss={beschreibeBilanz(b)}
      />
    );
  };
  const verhTip = (t: Team) => {
    const alle = ergebnisseVon(t).sort((a, b) => b.eigene! - b.gegnerZahl! - (a.eigene! - a.gegnerZahl!));
    const hoch = alle[0];
    const tief = alle[alle.length - 1];
    return (
      <TipInhalt
        titel={`Verhältnis · ${t.zeile.teamName}`}
        zeilen={[
          ...(t.zeile.erzielt != null ? [{ l: "Eigene Ergebnisse", w: zahl(t.zeile.erzielt) }, { l: "Ergebnisse der Gegner", w: zahl(t.zeile.kassiert) }] : []),
          ...(t.zeile.verhaeltnis != null ? [{ l: "Verhältnis", w: mitVorzeichen(t.zeile.verhaeltnis), summe: true }] : []),
          ...(hoch && hoch.eigene! > hoch.gegnerZahl! ? [{ l: `Höchster Sieg · Spieltag ${hoch.st}`, w: ergebnisText(ctx, hoch) }] : []),
          ...(tief && tief.eigene! < tief.gegnerZahl! ? [{ l: `Höchste Niederlage · Spieltag ${tief.st}`, w: ergebnisText(ctx, tief) }] : []),
        ]}
        fuss="Das Verhältnis entscheidet bei Punktgleichheit."
      />
    );
  };
  const formTip = (t: Team) => {
    const letzte = t.tage.filter((tag) => tag.punkte != null).slice(-6);
    return (
      <TipInhalt
        titel={`Letzte ${letzte.length} Spieltage · ${t.zeile.teamName}`}
        zeilen={letzte.map((tag) => ({
          l: <>{`Spieltag ${tag.st}`}{gegnerText(ctx, tag.spiele) ? ` · ${gegnerText(ctx, tag.spiele)}` : ""}{tag.spiele.length > 0 ? <small> {tag.spiele.map((e) => ergebnisText(ctx, e)).join(" · ")}</small> : null}</>,
          w: `${zahl(tag.punkte)} von ${ctx.plan.get(tag.st)?.maxPunkte ?? "–"}`,
        }))}
        fuss="Grün ab 3 Punkten am Spieltag, rot unter 2."
      />
    );
  };
  const platzTip = (t: Team) => (
    <TipInhalt titel={`Platz nach jedem Spieltag · ${t.zeile.teamName}`} zeilen={t.verlauf.map((p, i) => ({ l: `Spieltag ${modell.gewertet[i] ?? i + 1}`, w: `Platz ${p}` })).slice(-20)} />
  );
  const bereichTip = (t: Team, b: Bereich) => (
    <TipInhalt
      titel={`${BEREICH_NAME[b]} · ${t.zeile.teamName}`}
      zeilen={[
        ...extra.bereichDisziplinen[b].map((id) => {
          const d = ctx.disziplin(id);
          const spiele = t.tage.flatMap((tag) => tag.spiele.filter((e) => e.disciplineId === id).map((e) => ({ e, st: tag.st })));
          const kommt = [...ctx.plan.values()].filter((p) => p.nr > ctx.gespielt && p.disziplinen.some((x) => x.id === id)).map((p) => p.nr);
          return {
            l: <><DIkon d={d} />{d.name}<small> {spiele.length > 0 ? spiele.map((s) => `Spieltag ${s.st}: ${ergebnisText(ctx, s.e).replace(`${d.name} `, "")}`).join(", ") : kommt.length > 0 ? `kommt an Spieltag ${kommt.join(" und ")}` : "in dieser Saison nicht"}</small></>,
            w: spiele.length > 0 ? zahl(spiele.reduce((s, x) => s + x.e.punkte, 0)) : "–",
          };
        }),
        { l: `Punkte in ${BEREICH_NAME[b]}`, w: zahl(t.bereich[b]), summe: true },
      ]}
      fuss={t.bereichRang[b] ? `Rang ${t.bereichRang[b]} von ${n} in diesem Bereich.` : undefined}
    />
  );
  const staerkeTip = (t: Team) => {
    const d = t.kaderRang == null ? null : t.kaderRang - t.platz;
    return (
      <TipInhalt
        titel={`Kaderstärke · ${t.zeile.teamName}`}
        zeilen={[
          { l: "Rang in der Liga", w: t.kaderRang == null ? "–" : `${t.kaderRang}.` },
          { l: "Tabellenplatz", w: `${t.platz}.` },
          ...(d != null && ctx.gespielt > 0 ? [{ l: d > 0 ? "Besser als der Kader" : d < 0 ? "Schlechter als der Kader" : "Genau wie der Kader", w: d === 0 ? "–" : `${Math.abs(d)} ${Math.abs(d) === 1 ? "Platz" : "Plätze"}`, summe: true }] : []),
        ]}
        fuss="Zeigt, wer mehr aus seinem Kader macht, als die Stärke erwarten lässt."
      />
    );
  };
  const kartenTip = (t: Team) => {
    const e = extra.formkarten(t.id)!;
    return (
      <TipInhalt
        titel={`Formkarten · ${t.zeile.teamName}`}
        zeilen={[
          { l: "Plus-Punkte im Kartenstapel der Saison", w: zahl(e.poolPositive) },
          { l: "Noch nicht eingesetzt", w: zahl(e.remainingPositive), summe: true },
          { l: "Karten gespielt", w: `${e.cards} von ${e.poolCards}` },
          ...(e.remainingNegative < 0 ? [{ l: "Offene Minuskarten am Saisonende", w: zahl(e.remainingNegative) }] : []),
        ]}
        fuss="Ungespielte Pluskarten verfallen am Saisonende."
      />
    );
  };

  const spalten: TSpalte[] = [
    { k: "platz", gruppe: "", kopf: "#", breite: "2.4em", art: "mi", aufsteigend: true, titel: "Platz", erklaerung: liga === 1 ? "Goldener Strich Meister, orange Relegation, rot Abstieg." : "Grüner Strich Aufstieg, blau Aufstiegsspiele.", wert: (t) => t.platz,
      zelle: (t) => <Tz className={`mi ssn-rang${t.zone ? ` ssn-z-${t.zone}` : ""}`} inhalt={rangTip(t)}>{t.platz}</Tz> },
    { k: "wechsel", gruppe: "", kopf: "±", breite: "2.3em", art: "mi", titel: "Veränderung", erklaerung: "Plätze gewonnen oder verloren am letzten Spieltag, gezählt innerhalb der Liga.", wert: (t) => t.wechsel,
      zelle: (t) => (
        <Tz className={`mi ssn-wx ${t.wechsel != null && t.wechsel > 0 ? "hoch" : t.wechsel != null && t.wechsel < 0 ? "runter" : "bl-leise"}`} inhalt={t.wechsel == null ? null : <TipInhalt titel={`Veränderung · ${t.zeile.teamName}`} zeilen={[{ l: "Am Spieltag davor", w: `Platz ${t.vorPlatz}` }, { l: "Heute", w: `Platz ${t.platz}` }]} />}>
          {t.wechsel == null || t.wechsel === 0 ? "–" : `${t.wechsel > 0 ? "▲" : "▼"}${Math.abs(t.wechsel)}`}
        </Tz>
      ) },
    { k: "name", gruppe: "", kopf: "Team", breite: "minmax(0, 1fr)", art: "li", aufsteigend: true, titel: "Team", erklaerung: "Klick auf die Zeile wählt das Team rechts, Klick auf den Namen öffnet das Teamprofil.", wert: (t) => t.zeile.teamName,
      zelle: (t) => <TeamZelle ctx={ctx} extra={extra} team={t} /> },
    { k: "pkt", gruppe: "Punkte", kopf: "Pkt", breite: "3.1em", titel: "Punkte", erklaerung: "Sieg in einer Disziplin mit 5 oder 6 Plätzen 3 Punkte, kleinere 2, Unentschieden 1.", wert: (t) => t.punkte,
      zelle: (t) => <Tz className="ssn-pk ssn-hs" inhalt={t.punkte == null ? null : punkteTip(t)}>{zahl(t.punkte)}{extra.strafe(t.id) ? <sup className="ssn-abzug" data-testid="ssm-abzug" aria-label={formkartenStrafeSatz(extra.strafe(t.id)!)}>!</sup> : null}</Tz> },
    { k: "abst", gruppe: "Punkte", kopf: "Abst.", breite: "2.9em", aufsteigend: true, titel: "Abstand", erklaerung: "Punkte hinter dem Tabellenführer.", wert: (t) => t.abstand,
      zelle: (t) => <Tz className="bl-leise" inhalt={t.punkte == null ? null : abstandTip(t)}>{t.abstand ? `−${zahl(t.abstand)}` : <span className="bl-m0">–</span>}</Tz> },
    ...([
      ["p3", "3P", "Siege mit 3 Punkten", (b: SaisonBilanz) => siegeNachPunkten(b).dreiP],
      ["p2", "2P", "Siege mit 2 Punkten", (b: SaisonBilanz) => siegeNachPunkten(b).zweiP],
      ["u", "U", "Unentschieden", (b: SaisonBilanz) => b.unentschieden],
      ["n", "N", "Niederlagen", (b: SaisonBilanz) => b.niederlagen],
    ] as const).map(([k, kopf, titel, wert]): TSpalte => ({
      k, gruppe: `Bilanz ${BILANZ_KOPF}`, kopf: k === "p3" ? <span data-testid="ssm-bilanz-kopf" className="ssn-p3">{kopf}</span> : kopf, breite: "1.95em", titel, erklaerung: k === "p3" ? "Disziplinen mit 5 oder 6 Plätzen." : undefined,
      wert: (t) => { const b = bilanz(t); return b ? wert(b) : null; },
      zelle: (t) => { const b = bilanz(t); return b ? <Tz className={k === "p3" ? "ssn-p3" : k === "n" ? "bl-leise" : undefined} inhalt={bilanzTip(t)}>{wert(b)}</Tz> : <span className="bl-m0">–</span>; },
    })),
    ...(mitStaffel ? [{ k: "staffel", gruppe: `Bilanz ${BILANZ_KOPF}`, kopf: "Staffel", breite: "3em", titel: "Große Staffel", erklaerung: "Punkte der Großen Staffel, die über die Bilanz hinausgehen. Punkte = 3×3P + 2×2P + U + Staffel.",
      wert: (t: Team) => { const b = bilanz(t); return b?.staffelRennen?.length ? staffelAusgleich(b) : null; },
      zelle: (t: Team) => { const b = bilanz(t); return b?.staffelRennen?.length ? <Tz className={staffelAusgleich(b) === 0 ? "bl-leise" : undefined} inhalt={staffelTip(t)}><span data-testid="ssm-staffel">{formatiereAusgleich(staffelAusgleich(b))}</span></Tz> : <span className="bl-m0">–</span>; } } satisfies TSpalte] : []),
    ...(hat((t) => t.zeile.verhaeltnis) ? [{ k: "verh", gruppe: `Bilanz ${BILANZ_KOPF}`, kopf: "Verh.", breite: "3.4em", titel: "Verhältnis", erklaerung: "Eigene Ergebnisse minus die der Gegner; entscheidet bei Punktgleichheit.", wert: (t: Team) => t.zeile.verhaeltnis ?? null,
      zelle: (t: Team) => <Tz className={t.zeile.verhaeltnis == null || t.zeile.verhaeltnis === 0 ? "bl-leise" : t.zeile.verhaeltnis > 0 ? "hoch" : "runter"} inhalt={t.zeile.verhaeltnis == null ? null : verhTip(t)}>{t.zeile.verhaeltnis == null ? "–" : mitVorzeichen(t.zeile.verhaeltnis)}</Tz> } satisfies TSpalte] : []),
    ...(hat((t) => t.zeile.erzielt) ? [{ k: "eig", gruppe: `Bilanz ${BILANZ_KOPF}`, kopf: "Σ Erg.", breite: mitStaffel ? "4em" : "4.3em", titel: "Summe der Ergebnisse", erklaerung: "Eigene zu gegnerischen Ergebnissen aller Disziplinen.", wert: (t: Team) => t.zeile.erzielt ?? null,
      zelle: (t: Team) => <Tz inhalt={t.zeile.erzielt == null ? null : verhTip(t)}>{t.zeile.erzielt == null || t.zeile.kassiert == null ? "–" : <>{zahl(t.zeile.erzielt)}<span className="bl-m0">:</span>{zahl(t.zeile.kassiert)}</>}</Tz> } satisfies TSpalte] : []),
    { k: "form", gruppe: "Form", kopf: "Letzte 6 Spieltage", breite: mitStaffel ? "8.1em" : "8.6em", art: "mi", titel: "Form", erklaerung: "Punkte je Spieltag, der neueste rechts. Grün ab 3, rot unter 2 Punkten.", wert: (t) => (ctx.formSinnvoll && t.form.length > 0 ? t.form.reduce((s, f) => s + f.punkte, 0) : null),
      zelle: (t) => ctx.formSinnvoll && t.form.length > 0
        ? <Tz className="mi" inhalt={formTip(t)}><span className="ssn-fb" data-testid="ssm-form">{t.form.map((f, i) => <span key={i} className={formTon(f.punkte)}>{zahl(f.punkte)}</span>)}</span></Tz>
        : <span className="mi bl-m0">–</span> },
    { k: "trend", gruppe: "Form", kopf: "Platzverlauf", breite: mitStaffel ? "5.2em" : "6.6em", art: "mi", titel: "Platzverlauf", erklaerung: "Tabellenplatz nach jedem Spieltag, oben ist Platz 1. Grün: in drei Spieltagen geklettert.", wert: (t) => (t.verlauf.length >= 2 ? t.verlauf[Math.max(t.verlauf.length - 4, 0)]! - t.platz : null),
      zelle: (t) => <Tz className="mi" inhalt={t.verlauf.length >= 2 ? platzTip(t) : null}><VerlaufBild raenge={t.verlauf} groesse={n} linie={linie} liga={liga} /></Tz> },
    ...BEREICHE.map((b): TSpalte => ({
      k: b, gruppe: "Punkte je Bereich", kopf: <><i className="ssn-ach" style={{ background: BEREICH_FARBE[b] }} />{b.toUpperCase()}</>, breite: "2.6em", art: "mi", titel: BEREICH_NAME[b], erklaerung: `Geholte Punkte in den Disziplinen des Bereichs. Die Farbe zeigt den Rang unter den ${n} Teams.`,
      wert: (t) => t.bereich[b],
      zelle: (t) => (
        <Tz className="mi" inhalt={t.bereich[b] == null ? null : bereichTip(t, b)}>
          <WertKaestchen wert={t.bereich[b]} skala="liga" feld={teams.map((x) => x.bereich[b]).filter((w): w is number => w != null)} ohneHover text={zahl(t.bereich[b])} />
        </Tz>
      ),
    })),
    { k: "kader", gruppe: "Kader", kopf: "Stärke", breite: "3.1em", art: "mi", aufsteigend: true, titel: "Kaderstärke", erklaerung: "Rang der Kaderstärke in der Liga.", wert: (t) => t.kaderRang,
      zelle: (t) => <Tz className="mi" inhalt={staerkeTip(t)}><RangKaestchen rang={t.kaderRang} groesse={n} /></Tz> },
    ...(teams.some((t) => extra.formkarten(t.id)) ? [{ k: "karten", gruppe: "Kader", kopf: "Karten", breite: "4em", titel: "Formkarten", erklaerung: "Plus-Punkte, die noch gespielt werden können, dahinter der ganze Stapel der Saison.", wert: (t: Team) => extra.formkarten(t.id)?.remainingPositive ?? null,
      zelle: (t: Team) => { const e = extra.formkarten(t.id); return e ? <Tz inhalt={kartenTip(t)}><span data-testid="ssm-formpunkte">{zahl(e.remainingPositive)}<small>/ {zahl(e.poolPositive)}</small></span></Tz> : <span className="bl-m0">–</span>; } } satisfies TSpalte] : []),
    ...(hat((t) => t.zeile.injuries) ? [{ k: "verl", gruppe: "Kader", kopf: "Verl.", breite: "2.5em", aufsteigend: true, titel: "Verletzungen", erklaerung: "Verletzungen in dieser Saison.", wert: (t: Team) => t.zeile.injuries ?? null,
      zelle: (t: Team) => (
        <Tz inhalt={t.zeile.injuries == null ? null : <TipInhalt titel={`Verletzungen · ${t.zeile.teamName}`} zeilen={[{ l: `${t.zeile.injuries === 1 ? "Verletzung" : "Verletzungen"} in dieser Saison`, w: t.zeile.injuries }]} />}>
          <span data-testid="ssm-verletzungen">{t.zeile.injuries ? t.zeile.injuries : <span className="bl-m0">–</span>}</span>
        </Tz>
      ) } satisfies TSpalte] : []),
    ...(naechster && teams.some((t) => t.naechsterGegnerId) ? [{ k: "naechst", gruppe: "Es folgt", kopf: `ST ${naechster.nr}`, breite: "3.4em", art: "mi" as const, aufsteigend: true, titel: `Spieltag ${naechster.nr}`, erklaerung: "Gegner am nächsten Spieltag.", wert: (t: Team) => modell.nachId.get(t.naechsterGegnerId ?? "")?.platz ?? null,
      zelle: (t: Team) => {
        const g = modell.nachId.get(t.naechsterGegnerId ?? "");
        return g ? <Tz className="mi" inhalt={<SpielTip ctx={ctx} a={t} b={g} nr={naechster.nr} />} ausrichtung="rechts"><TeamWappen team={g} /></Tz> : <span className="mi bl-m0">–</span>;
      } } satisfies TSpalte] : []),
  ];
  return spalten;
}

function TeamZelle({ ctx, extra, team }: { ctx: SaisonKontext; extra: TabellenExtra; team: Team }) {
  const z = team.zeile;
  const manager = z.isSelected ? null : ctx.manager(team.id);
  return (
    <span className="li ssn-tm" data-testid="ssm-team">
      <TeamWappen team={team} />
      <NamenLink als="span" className="ssn-name" onOpen={() => ctx.onOpenTeam(team.id)} titel={`${z.teamName} · Teamprofil öffnen`} testId="ssm-team-name">{z.teamName}</NamenLink>
      {z.isSelected ? <span className="ssn-mk du" title="Dein Team">Du</span> : null}
      {manager ? <span className="ssn-mk mensch" title="Von einem Mitspieler geführt">{manager}</span> : null}
      {ctx.rivalen.has(team.id) ? <span className="ssn-mk" title="Rivale deines Teams">Rivale</span> : null}
      {extra.endMarke(team)}
    </span>
  );
}

function vereinSpalten(ctx: SaisonKontext, extra: TabellenExtra): TSpalte[] {
  const teams = ctx.modell.teams;
  const sport = sportSpalten(ctx, extra);
  const vorn = sport.filter((s) => s.k === "platz" || s.k === "name");
  const hatTv = teams.some((t) => tvGeldVonZeile(t.zeile) != null);
  const zahlSpalte = (k: string, kopf: string, breite: string, titel: string, wert: (t: Team) => number | null, zelle: (t: Team) => ReactNode): TSpalte => ({ k, gruppe: "Verein", kopf, breite, titel, wert, zelle });
  const guv = (t: Team) => {
    const w = t.zeile.guv;
    if (w == null) return <span className="bl-m0">–</span>;
    // Meldung `1rh8lx`: der Hover zeigt, woraus sich die Zahl zusammensetzt (dieselbe Herleitung wie der Finanzen-Reiter). Nur bei genauen Werten.
    if (!guvIstStufe(t)) return <Tz inhalt={guvHerkunft(t, w)}><Delta wert={w} nk={1} suffix="C" /></Tz>;
    const mitte = nebelStufe10(w);
    const vz = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${Math.abs(x)}` : "0");
    return <span className={mitte > 0 ? "hoch" : "runter"} data-testid="ssm-guv-spanne" title="Fremde GuV nur als Spanne">{vz(mitte - 5)} bis {vz(mitte + 5)}</span>;
  };
  return [
    ...vorn,
    zahlSpalte("kader", "Kader", "4em", "Spieler im Kader", (t) => t.zeile.rosterCount, (t) => <span>{t.zeile.rosterCount}</span>),
    zahlSpalte("mw", "Marktwert", "6.4em", "Marktwert des Kaders", (t) => t.zeile.marketValueTotal ?? null, (t) => <Tz inhalt={kaderListe(t, "marketValue", "Marktwerte")}>{geld(t.zeile.marketValueTotal)}</Tz>),
    zahlSpalte("cash", "Cash", "6.4em", "Kasse", (t) => t.zeile.kasse?.sortWert ?? null, (t) => t.zeile.kasse && !t.zeile.kasse.exakt ? <span title="Fremde Kasse nur als Spanne">{t.zeile.kasse.spanneText}</span> : geld(t.zeile.kasse?.wert ?? null, true)),
    ...(hatTv ? [zahlSpalte("tv", "TV-Gelder", "6.2em", "TV-Gelder der Liga: Sockel plus Preisgeld nach Platz", (t) => tvGeldVonZeile(t.zeile), (t) => <span title={tvGeldAusPosten(t.zeile.guvPosten)?.note ?? "Sockel plus Preisgeld nach Platz"}>{geld(tvGeldVonZeile(t.zeile))}</span>)] : []),
    zahlSpalte("sponsor", "Sponsoren", "6.4em", "Sponsoreneinnahmen", (t) => sponsorOhneTvGeld(t.zeile.sponsorTotal, tvGeldVonZeile(t.zeile)), (t) => geld(sponsorOhneTvGeld(t.zeile.sponsorTotal, tvGeldVonZeile(t.zeile)))),
    zahlSpalte("salary", "Gehälter", "6.2em", "Gehälter je Saison", (t) => t.zeile.salaryTotal ?? null, (t) => <Tz inhalt={kaderListe(t, "salary", "Gehälter")}>{geld(t.zeile.salaryTotal)}</Tz>),
    zahlSpalte("gebaeude", "Gebäude", "5.8em", "Gebäudekosten", (t) => t.zeile.buildingCost ?? null, (t) => geld(t.zeile.buildingCost)),
    zahlSpalte("transfer", "Transfers", "6.4em", "Transferbilanz", (t) => t.zeile.transferNet ?? null, (t) => <span>{t.zeile.transferNet == null ? "–" : <Delta wert={t.zeile.transferNet} nk={1} suffix="C" />}</span>),
    zahlSpalte("guv", "GuV", "7.6em", "Gewinn und Verlust", (t) => (t.zeile.guv == null ? null : guvIstStufe(t) ? nebelStufe10(t.zeile.guv) : t.zeile.guv), guv),
    { ...sport.find((s) => s.k === "pkt")!, gruppe: "Punkte" },
  ];
}

export default function Tabelle({ ctx, extra, ansicht, wahlId }: { ctx: SaisonKontext; extra: TabellenExtra; ansicht: "sport" | "verein"; wahlId: string | null }) {
  const [sort, setSort] = useState<Sort>({ k: "platz", d: 1 });
  const spalten = useMemo(() => (ansicht === "sport" ? sportSpalten(ctx, extra) : vereinSpalten(ctx, extra)), [ctx, extra, ansicht]);
  const aktiv = spalten.find((s) => s.k === sort.k) ?? spalten[0]!;
  const zeilen = useMemo(() => sortiere(ctx.modell.teams, aktiv.wert, sort.k === aktiv.k ? sort.d : 1, (a, b) => a.platz - b.platz), [ctx.modell, aktiv, sort]);
  const standard = aktiv.k === "platz" && sort.d === 1;
  const stil = { "--sp": spalten.map((s) => s.breite).join(" ") } as CSSProperties;
  // Die Zellen samt Hover werden einmal je Datenstand und Sortierung gebaut; ein Klick auf eine Zeile ändert nur deren Markierung.
  const zellen = useMemo(
    () =>
      new Map(
        zeilen.map((t) => [
          t.id,
          spalten.map((s) => {
            const zelle = s.zelle(t);
            const klasse = !standard && s.k === aktiv.k && isValidElement(zelle) ? (zelle as ReactElement<{ className?: string }>) : null;
            return klasse ? cloneElement(klasse, { key: s.k, className: `${klasse.props.className ?? ""} sortsp` }) : <Fragment key={s.k}>{zelle}</Fragment>;
          }),
        ]),
      ),
    [zeilen, spalten, standard, aktiv.k],
  );
  // Gruppenkopf: benachbarte Spalten derselben Gruppe unter einer Überschrift.
  const gruppen: Array<{ name: string; anzahl: number }> = [];
  for (const s of spalten) {
    const letzte = gruppen[gruppen.length - 1];
    if (letzte && letzte.name === s.gruppe) letzte.anzahl += 1;
    else gruppen.push({ name: s.gruppe, anzahl: 1 });
  }
  const taste = (e: KeyboardEvent, id: string) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    ctx.waehle(id);
  };
  return (
    <div className="bl-roll ssn-tabelle" style={stil} role="table">
      <div className="bl-lk bl-gr" aria-hidden="true">
        {gruppen.map((g, i) => (
          <span key={i} className={g.name ? "" : "leer"} style={{ gridColumn: `span ${g.anzahl}` }}>{g.name}</span>
        ))}
      </div>
      <Spaltenkopf spalten={spalten} sort={{ k: aktiv.k, d: sort.d }} onSort={(k) => setSort((alt) => naechsterSort(alt, k, spalten.find((s) => s.k === k)?.aufsteigend))} />
      <div className="bl-lr ssn-zeilen">
        {zeilen.map((t, i) => {
          // In der Platz-Reihenfolge trennt eine gestrichelte Linie die Zonen.
          const vorher = i > 0 ? zeilen[i - 1]!.zone : null;
          const trennt = standard && i > 0 && t.zone !== vorher && (t.zone != null || vorher !== "meister") ? ` ssn-trenn ssn-z-${t.zone ?? vorher}` : "";
          return (
            <div
              key={t.id}
              role="row"
              tabIndex={0}
              className={`bl-lz ssn-z${t.zeile.isSelected ? " mein" : ""}${t.id === wahlId ? " wahl" : ""}${trennt}`}
              data-testid="ssm-zeile"
              data-team-id={t.id}
              aria-current={t.id === wahlId ? "true" : undefined}
              onClick={() => ctx.waehle(t.id)}
              onKeyDown={(e) => taste(e, t.id)}
            >
              {zellen.get(t.id)}
            </div>
          );
        })}
        {zeilen.length === 0 ? <div className="bl-leer">Keine Teams in dieser Liga.</div> : null}
      </div>
    </div>
  );
}
