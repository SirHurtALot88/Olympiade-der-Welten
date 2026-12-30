"use client";

/**
 * SAISONSTAND „Deine Konkurrenten“ (30.12., ersetzt „Das Rennen“): die Klubs, die im Rennen um das eigene Ziel am nächsten dran sind, mit
 * Abstand, Form, Restprogramm, erwartetem Abstand am Saisonende (dieselbe Prognose wie „Erwartet“) und dem direkten Duell. Reine Anzeige.
 */
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";

import { naechsterSort, sortiere, Spaltenkopf, TipInhalt, Tz, type Sort, type Spalte } from "@/app/foundation/bestenliste/teile";
import { mitVorzeichen, RangKaestchen, TeamWappen, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { SpielTip } from "@/app/foundation/season-v2/saisonstand/SpielTip";
import { NamenLink } from "@/components/foundation/broadcast";
import { restprogramme, waehleKonkurrenten, ZIEL_TEXT } from "@/lib/season/saisonstand-konkurrenten";
import { formTon } from "@/lib/season/saisonstand-modern-logik";

/** So viele Spieltage zeigt die Form-Spalte. */
const FORM = 5;

type KSpalte = Spalte & { aufsteigend?: boolean; wert: (t: Team) => string | number | null };

export default function Konkurrenten({
  ctx,
  ownTeamId,
  gewaehltId,
  wahlId,
  ende,
  vorschau = [],
  schmal = false,
}: {
  ctx: SaisonKontext;
  ownTeamId: string | null;
  /** Angeklicktes Team; zählt nur, wenn das eigene Team nicht in der gezeigten Liga ist. */
  gewaehltId: string | null;
  wahlId: string | null;
  /** Erwartete Punkte am Saisonende je Team (Prognose wie „Erwartet“); `null` ohne Prognose. */
  ende: ReadonlyMap<string, number> | null;
  /** Playoff-Paarungen nach heutigem Stand. */
  vorschau?: readonly string[];
  /** Schmale rechte Spalte (Matrix, Verlauf): ohne die Form-Spalte. */
  schmal?: boolean;
}) {
  const { modell, liga, grenzen, mitPlayoff, gespielt } = ctx;
  const eigenesHier = ownTeamId != null && modell.nachId.has(ownTeamId);
  const { ziel, fokus, teams } = useMemo(
    () => waehleKonkurrenten(modell, { liga, grenzen, mitPlayoff, fokusId: eigenesHier ? ownTeamId : gewaehltId }),
    [modell, liga, grenzen, mitPlayoff, eigenesHier, ownTeamId, gewaehltId],
  );
  const hat = gespielt > 0;
  const rest = useMemo(() => restprogramme(modell, hat), [modell, hat]);
  const [sort, setSort] = useState<Sort>({ k: "platz", d: 1 });
  // Bezug der Abstände: das Fokus-Team, ohne eines die Spitze.
  const bezug = fokus ?? modell.teams.at(0) ?? null;
  const abstand = (t: Team) => (hat && bezug && t.id !== bezug.id && t.punkte != null && bezug.punkte != null ? t.punkte - bezug.punkte : null);
  const endAbstand = (t: Team) => {
    const a = ende?.get(t.id);
    const b = bezug ? ende?.get(bezug.id) : undefined;
    return bezug && t.id !== bezug.id && a != null && b != null ? a - b : null;
  };
  const duell = (t: Team) => (bezug && t.id !== bezug.id ? (bezug.rest.find((r) => r.gegnerId === t.id) ?? null) : null);
  const formSumme = (t: Team) => (ctx.formSinnvoll && t.form.length > 0 ? t.form.slice(-FORM).reduce((s, f) => s + f.punkte, 0) : null);
  const zuDir = eigenesHier ? "Zu dir" : "Abstand";
  const spalten: KSpalte[] = [
    { k: "platz", kopf: "#", breite: "2.4em", art: "mi", aufsteigend: true, titel: "Platz heute", wert: (t) => t.platz },
    { k: "name", kopf: "Klub", breite: "minmax(0, 1fr)", art: "li", aufsteigend: true, titel: "Klub", wert: (t) => t.zeile.teamName },
    // Vor dem ersten Spieltag gibt es weder Abstand noch Form.
    ...(hat ? [{ k: "abstand", kopf: zuDir, breite: "4.4em", titel: `${zuDir} heute`, erklaerung: eigenesHier ? "Punkte heute gegen dein Team: Plus liegt vor dir, Minus hinter dir." : "Punkte heute gegen das Bezugsteam: Plus davor, Minus dahinter.", wert: abstand } satisfies KSpalte] : []),
    ...(schmal || !hat ? [] : [{ k: "form", kopf: "Form", breite: "7em", art: "mi", titel: "Form", erklaerung: "Punkte der letzten Spieltage, der neueste rechts.", wert: formSumme } satisfies KSpalte]),
    { k: "rest", kopf: "Restprogr.", breite: "5.8em", art: "mi", aufsteigend: true, titel: "Restprogramm", erklaerung: `Gegner der offenen Spieltage im Schnitt auf ${hat ? "Platz" : "Stärke-Rang"} X. Grün ist leicht, rot schwer.`, wert: (t) => rest.schnitte.get(t.id) ?? null },
    ...(ende ? [{ k: "ende", kopf: "Am Ende", breite: "5.4em", titel: `${zuDir} am Saisonende`, erklaerung: "Erwarteter Punkteabstand laut Prognose, nicht gebucht. Plus davor, Minus dahinter.", wert: endAbstand } satisfies KSpalte] : []),
    // Die Duell-Spalte nur, wenn überhaupt noch eines ansteht.
    ...(teams.some((t) => duell(t)) ? [{ k: "duell", kopf: "Duell", breite: "4.6em", art: "mi", aufsteigend: true, titel: "Direktes Duell", erklaerung: "Spieltag, an dem ihr noch aufeinandertrefft.", wert: (t: Team) => duell(t)?.st ?? null } satisfies KSpalte] : []),
  ];
  const aktiv = spalten.find((s) => s.k === sort.k) ?? spalten[0]!;
  const zeilen = sortiere(teams, aktiv.wert, sort.d, (a, b) => a.platz - b.platz);
  const ton = (w: number) => (!fokus ? "bl-leise" : w > 0 ? "runter" : w < 0 ? "hoch" : "bl-leise");
  const taste = (e: KeyboardEvent, id: string) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    ctx.waehle(id);
  };
  const titel = eigenesHier ? "Deine Konkurrenten" : fokus ? "Konkurrenten" : "Rennen an der Spitze";
  const zusatz = eigenesHier ? ZIEL_TEXT[ziel] : fokus ? `${fokus.zeile.teamName} · ${ZIEL_TEXT[ziel]}` : hat ? "Stand heute" : "Startplätze";

  return (
    <section className="bl-tafel ssn-konk" data-testid="ssn-konkurrenten">
      <header>
        <h2>{titel}</h2>
        <small>{zusatz}</small>
        {vorschau.length > 0 ? (
          <Tz className="ssn-schild" inhalt={<TipInhalt titel="Playoff nach heutigem Stand" zeilen={vorschau.map((t, i) => ({ l: `Duell ${i + 1}`, w: t }))} fuss="Best of 3 nach dem letzten Spieltag." />} ausrichtung="rechts">
            Playoff heute
          </Tz>
        ) : null}
      </header>
      <div className="ssn-kliste" style={{ "--sp": spalten.map((s) => s.breite).join(" ") } as CSSProperties} role="table">
        <Spaltenkopf spalten={spalten} sort={{ k: aktiv.k, d: sort.d }} onSort={(k) => setSort((alt) => naechsterSort(alt, k, spalten.find((s) => s.k === k)?.aufsteigend))} />
        {zeilen.map((t) => {
          const a = abstand(t);
          const e = endAbstand(t);
          const d = duell(t);
          const schnitt = rest.schnitte.get(t.id);
          return (
            <div
              key={t.id}
              role="row"
              tabIndex={0}
              className={`bl-lz ssn-z${t.id === ownTeamId ? " mein" : ""}${t.id === wahlId ? " wahl" : ""}`}
              data-testid="ssn-konkurrent"
              data-team-id={t.id}
              onClick={() => ctx.waehle(t.id)}
              onKeyDown={(ev) => taste(ev, t.id)}
            >
              <span className={`mi ssn-rang${t.zone ? ` ssn-z-${t.zone}` : ""}`}>{t.platz}</span>
              <span className="li ssn-tm">
                <TeamWappen team={t} />
                <NamenLink als="span" className="ssn-name" onOpen={() => ctx.onOpenTeam(t.id)} titel={`${t.zeile.teamName} · Teamprofil öffnen`}>{t.zeile.teamName}</NamenLink>
              </span>
              {hat ? <span className={a == null ? "bl-m0" : ton(a)}>{a == null ? "–" : mitVorzeichen(a)}</span> : null}
              {schmal || !hat ? null : (
                <span className="mi">
                  {formSumme(t) == null ? <span className="bl-m0">–</span> : <span className="ssn-fb">{t.form.slice(-FORM).map((f, i) => <span key={i} className={formTon(f.punkte)}>{zahl(f.punkte)}</span>)}</span>}
                </span>
              )}
              <span className="mi">
                {schnitt == null ? <span className="bl-m0">–</span> : (
                  <Tz inhalt={<TipInhalt titel={`Restprogramm · ${t.zeile.teamName}`} zeilen={[...t.rest.map((r) => ({ l: `Spieltag ${r.st} · ${modell.nachId.get(r.gegnerId)?.zeile.teamName ?? r.gegnerId}`, w: `${hat ? "Platz" : "Stärke-Rang"} ${rest.gegnerRang(r.gegnerId) ?? "–"}` })), { l: "Gegner im Schnitt", w: zahl(schnitt), summe: true }]} fuss={`Rang ${rest.raenge.get(t.id) ?? "–"} von ${modell.groesse}: Rang 1 hat das leichteste Restprogramm der Liga.`} />}>
                    <RangKaestchen rang={rest.raenge.get(t.id)} groesse={modell.groesse} text={zahl(schnitt)} />
                  </Tz>
                )}
              </span>
              {ende ? <span>{e == null ? <span className="bl-m0">–</span> : <span className={`ssn-erw ${ton(e)}`}>{mitVorzeichen(e)}</span>}</span> : null}
              {spalten.some((s) => s.k === "duell") ? (
                <span className="mi">
                  {d && bezug ? <Tz inhalt={<SpielTip ctx={ctx} a={bezug} b={t} nr={d.st} />} ausrichtung="rechts"><span className="ssn-duell">ST {d.st}</span></Tz> : <span className="bl-m0">–</span>}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
