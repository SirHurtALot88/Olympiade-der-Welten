"use client";

import type { ReactNode } from "react";

import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { offeneAbrechnung, type GehaltsFeld, type LeistungFuersGeld, type VertragsZeit } from "@/lib/foundation/spielerprofil-vertrag-modell";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { saisonAnzeige } from "@/lib/season/season-label";
import { pronomen } from "@/lib/text/pronomen";
import { GehaltAusLage } from "../GehaltAusLage";
import { geld, zahl } from "../bausteine";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { Tipp, type TippDaten } from "./Tipp";

const c = (w: number | null | undefined, s = 1) => geld(w, s);
const fest = (w: number) => formatNlNumber(w, 1, 1);
const mittel = (w: number[]) => (w.length ? w.reduce((a, x) => a + x, 0) / w.length : 0);

/** Drei Bahnen auf einer Geld-Achse: unser Kader, die Liga je Klub, das Marktuebliche. */
export function GehaltsBahnen({
  feld,
  kaderNamen,
  ich,
  meinTeamId,
  markt,
  grenze,
  marktTip,
  rangText,
}: {
  feld: GehaltsFeld;
  kaderNamen: Array<{ name: string; gehalt: number; ich: boolean }>;
  ich: number | null;
  meinTeamId: string | null;
  markt: number | null;
  grenze: number | null;
  marktTip: TippDaten | null;
  rangText: string | null;
}) {
  const alle = [...feld.kader, ...feld.liga.map((k) => k.jeSpieler), ich ?? 0, markt ?? 0, grenze ?? 0];
  const hoch = Math.max(4, ...alle);
  const schritt = hoch > 30 ? 10 : hoch > 14 ? 4 : hoch > 7 ? 3 : 2;
  const max = Math.ceil((hoch * 1.06) / schritt) * schritt;
  const x = (w: number) => `${((Math.max(0, w) / max) * 100).toFixed(2)}%`;
  const ticks = Array.from({ length: Math.floor(max / schritt) + 1 }, (_, i) => i * schritt);
  const ligaSchnitt = mittel(feld.liga.map((k) => k.jeSpieler));
  const wir = feld.liga.find((k) => k.teamId === meinTeamId) ?? null;
  /** Rang 1 = guenstigster Kader (Rangregel: bei Kosten ist das guenstigste Team Erster). */
  const platz = wir ? feld.liga.filter((k) => k.jeSpieler < wir.jeSpieler).length + 1 : null;
  const kaderMittel = mittel(feld.kader);
  return (
    <div className="vtg-gv" data-testid="spielerprofil-gehalt-kader">
      <div className="vtg-gv__gl">
        Im Kader<small>{feld.kader.length} Spieler</small>
      </div>
      <Tipp daten={{ titel: "Gehalt im Kader · je Saison", zeilen: [...[...kaderNamen].sort((a, b) => b.gehalt - a.gehalt).map((k): [ReactNode, ReactNode] => [k.ich ? <em className="vtg-gold">{k.name}</em> : k.name, c(k.gehalt)]), ["Schnitt", c(kaderMittel)]] }}>
        {(p) => (
          <div {...p} className="vtg-gv__bahn">
            {kaderNamen.filter((k) => !k.ich).map((k) => (
              <i key={k.name} style={{ left: x(k.gehalt) }} />
            ))}
            <i className="mittel" style={{ left: x(kaderMittel) }} />
            {ich != null ? <i className="ich" style={{ left: x(ich) }} /> : null}
          </div>
        )}
      </Tipp>
      <div className="vtg-gv__gw">
        {rangText ?? c(kaderMittel)}
        <small>{rangText ? `Schnitt ${c(kaderMittel)}` : "Schnitt je Spieler"}</small>
      </div>

      <div className="vtg-gv__gl">
        Liga<small>je Spieler</small>
      </div>
      <Tipp
        daten={{
          titel: "Liga · Gehalt je Spieler",
          zeilen: [
            ["Günstigster Kader", c(feld.liga[0]?.jeSpieler)],
            ["Schnitt der Liga", c(ligaSchnitt)],
            ...(wir && platz != null ? [[wir.name, `${c(wir.jeSpieler)} · Platz ${platz}`] as [ReactNode, ReactNode]] : []),
            ["Teuerster Kader", c(feld.liga[feld.liga.length - 1]?.jeSpieler)],
          ],
          hinweis: "Jeder Strich ist ein Klub: seine Gehälter geteilt durch seine Spieler. Was einzelne fremde Spieler verdienen, ist verdeckt.",
        }}
      >
        {(p) => (
          <div {...p} className="vtg-gv__bahn">
            {feld.liga.map((k) => (
              <i key={k.teamId} className={`t${k.teamId === meinTeamId ? " wir" : ""}`} style={{ left: x(k.jeSpieler) }} />
            ))}
            <i className="mittel" style={{ left: x(ligaSchnitt) }} />
          </div>
        )}
      </Tipp>
      <div className="vtg-gv__gw">
        Schnitt {c(ligaSchnitt)}
        <small>{ich != null ? `${ich >= ligaSchnitt ? "+" : "−"}${zahl(Math.abs(ich - ligaSchnitt), 1)} C ${ich >= ligaSchnitt ? "darüber" : "darunter"}` : wir ? `wir ${c(wir.jeSpieler)}` : ""}</small>
      </div>

      <div className="vtg-gv__gl">
        Marktüblich<small>{markt != null ? "Forderung heute" : "bei uns"}</small>
      </div>
      <Tipp daten={marktTip}>
        {(p) => (
          <div {...p} className="vtg-gv__bahn">
            {markt != null && grenze != null ? <i className="band" style={{ left: x(Math.min(markt, grenze)), width: x(Math.abs(markt - grenze)) }} /> : null}
            {markt != null ? <i className="markt" style={{ left: x(markt) }} /> : null}
          </div>
        )}
      </Tipp>
      <div className="vtg-gv__gw">
        {markt != null ? c(markt) : <span className="vtg-vd">verdeckt</span>}
        <small style={markt != null && ich != null && markt !== ich ? { color: markt > ich ? "var(--richtung-schlecht)" : "var(--richtung-gut)" } : undefined}>{markt != null && ich != null ? `${markt >= ich ? "+" : "−"}${zahl(Math.abs(markt - ich), 1)} C zu heute` : markt != null ? "" : "zeigt sich im Gespräch"}</small>
      </div>

      <div className="vtg-gv__ax">
        {ticks.map((w) => (
          <span key={w} style={{ left: x(w) }}>
            {w} C
          </span>
        ))}
      </div>
      {ich != null ? <i className="vtg-gv__lot" style={{ left: `calc(5.6em + .5em + (100% - 13em - 1em) * ${(ich / max).toFixed(4)})` }} /> : null}
    </div>
  );
}

/** Kopfzeile einer Zwischenueberschrift in einer Tafel. */
export function Absatz({ titel, klein }: { titel: string; klein?: ReactNode }) {
  return (
    <div className="vtg-absatz">
      <span className="spr-gk">{titel}</span>
      {klein ? <small>{klein}</small> : null}
    </div>
  );
}

/** Kleine Tabelle mit Hover je Zeile. */
export function Tabelle({ spalten, kopf, zeilen, className }: { spalten: string; kopf: ReactNode[]; zeilen: Array<{ z: ReactNode[]; tip?: TippDaten | null; summe?: boolean; testId?: string }>; className?: string }) {
  return (
    <div className={`vtg-dt${className ? ` ${className}` : ""}`} style={{ gridTemplateColumns: spalten }}>
      <div className="vtg-dt__z is-kopf">
        {kopf.map((k, i) => (
          <span key={i}>{k}</span>
        ))}
      </div>
      {zeilen.map((zeile, i) => (
        <Tipp key={i} daten={zeile.tip}>
          {(p) => (
            <div {...p} className={`vtg-dt__z${zeile.summe ? " is-summe" : ""}`} data-testid={zeile.testId}>
              {zeile.z.map((wert, j) => (
                <span key={j}>{wert}</span>
              ))}
            </div>
          )}
        </Tipp>
      ))}
    </div>
  );
}

export function LeistungsTabelle({ name, l, saison }: { name: string; l: LeistungFuersGeld; saison: string }) {
  const n = l.zeilen.length;
  const rang = (r: number | null) => (r == null ? "–" : `${r}. von ${n}`);
  const pct = (w: number | null) => (w == null ? "–" : `${fest(w)} %`);
  const schnitt = n ? 100 / n : null;
  return (
    <>
      <Absatz titel="Leistung fürs Geld" klein={saison} />
      <Tabelle
        spalten="minmax(0,1fr) auto auto auto"
        kopf={["", name, "Kader Ø", "Rang im Kader"]}
        zeilen={[
          {
            z: ["Player Points je 1 C Gehalt", <b key="b">{l.ppJeC == null ? "–" : fest(l.ppJeC)}</b>, l.ppJeCSchnitt == null ? "–" : fest(l.ppJeCSchnitt), rang(l.ppJeCRang)],
            tip: { titel: "Player Points je 1 C Gehalt", zeilen: [["Player Points bisher", fest(l.ich.pp)], ["Bisher gezahltes Gehalt", c(l.ich.gezahlt)], ["Je 1 C", l.ppJeC == null ? "–" : fest(l.ppJeC)]], hinweis: l.ppJeC == null ? "Vor dem ersten gebuchten Spieltag gibt es noch keine Zahl." : l.abrechnung ?? undefined },
          },
          {
            z: ["Anteil an den Player Points", <b key="b">{pct(l.anteilPp)}</b>, pct(schnitt), rang(l.rangAnteilPp)],
            tip: { titel: "Anteil an den Player Points des Teams", zeilen: [[name, fest(l.ich.pp)], ["Anteil", pct(l.anteilPp)]] },
          },
          {
            z: ["Anteil am Gehaltstopf", <b key="b">{pct(l.anteilGehalt)}</b>, pct(schnitt), rang(l.rangAnteilGehalt)],
            tip: { titel: "Anteil am Gehaltstopf", zeilen: [["Gehalt je Saison", c(l.ich.gehalt)], ["Anteil", pct(l.anteilGehalt)]] },
          },
          {
            z: ["Gehalt gemessen am Marktwert", <b key="b">{l.gehaltZuMw == null ? "–" : `${zahl(l.gehaltZuMw, 0)} %`}</b>, l.gehaltZuMwSchnitt == null ? "–" : `${zahl(l.gehaltZuMwSchnitt, 0)} %`, ""],
            tip: { titel: "Gehalt gemessen am Marktwert", zeilen: [["Gehalt je Saison", c(l.ich.gehalt)], ["Marktwert", c(l.ich.marktwert)]], hinweis: "Zeigt, ob ein Spieler für seinen Wert teuer oder billig bezahlt wird." },
          },
        ]}
      />
    </>
  );
}

const FORM_LABEL: Record<string, string> = { balanced: "gleichmäßig über die Laufzeit", front_loaded: "vorne schwer", back_loaded: "hinten schwer" };

export function GehaltStaffel({ data, zeit, grenze, forderung }: { data: PlayerDetailDrawerData; zeit: VertragsZeit; grenze: number | null; forderung: number | null }) {
  const pr = pronomen(data.gender);
  const gehalt = data.salary ?? 0;
  const jeSpieltag = gehaltJeSpieltag(gehalt) ?? 0;
  const gezahlt = jeSpieltag * zeit.bezahlt;
  const staffel = data.yearlySalarySchedule ?? [];
  const rest = gehalt - gezahlt + zeit.spaeter.reduce((a, s) => a + s.gehalt, 0);
  const abrechnung = offeneAbrechnung(zeit);
  const zeilen: Array<{ z: ReactNode[]; summe?: boolean; tip?: TippDaten }> = [
    {
      tip: { titel: "Diese Saison", zeilen: [["Gezahlt", c(gezahlt)], ["Offen", c(Math.max(0, gehalt - gezahlt))]], hinweis: abrechnung?.satz },
      z: [
        saisonAnzeige(staffel[0]?.label) || "Diese Saison",
        <span key="m">
          <i className="vtg-mb">
            <i style={{ width: `${Math.min(100, (gezahlt / Math.max(0.01, gehalt)) * 100)}%` }} />
          </i>
          <small>
            {c(gezahlt)} gezahlt, {c(Math.max(0, gehalt - gezahlt))} offen
          </small>
        </span>,
        <b key="b">{c(gehalt)}</b>,
        c(jeSpieltag, 2),
      ],
    },
    ...zeit.spaeter.map((s) => ({ z: [`Saison ${s.saisonNr}`, <span key="m"><i className="vtg-mb" /><small>kommt</small></span>, <b key="b">{c(s.gehalt)}</b>, c(gehaltJeSpieltag(s.gehalt), 2)] })),
  ];
  if (zeit.letztesJahr) {
    if (grenze != null) zeilen.push({ z: ["Untergrenze", <small key="m">darunter lehnt {pr.er} ab</small>, c(grenze), c(gehaltJeSpieltag(grenze), 2)] });
    if (forderung != null) zeilen.push({ summe: true, z: ["Bei Verlängerung", <small key="m">fordert {pr.er} heute</small>, <b key="b">{c(forderung)}</b>, c(gehaltJeSpieltag(forderung), 2)] });
  } else {
    zeilen.push({ summe: true, z: ["Restgehalt gesamt", "", <b key="b">{c(rest)}</b>, ""] });
  }
  return (
    <>
      <Absatz titel="Gehalt je Saison" klein={data.contractShape ? (FORM_LABEL[data.contractShape] ?? data.contractShape) : null} />
      <Tabelle spalten="auto minmax(0,1fr) auto auto" kopf={["Saison", "", "je Saison", "je Spieltag"]} zeilen={zeilen} />
    </>
  );
}

/** Forderungshover der Bahn „Marktueblich“, mit der bisherigen Rechnung „Gehalt aus der Lage“ darin. */
export function marktTippEigen(modell: SpielerprofilModell, data: PlayerDetailDrawerData, markt: number | null, grenze: number | null): TippDaten | null {
  if (markt == null) return null;
  return {
    titel: "Marktüblich",
    zeilen: [
      [`Das würde ${pronomen(data.gender).er} heute fordern`, c(markt)],
      ["Gehalt heute", c(data.salary)],
      ...(grenze != null ? [["Untergrenze beim eigenen Klub", c(grenze)] as [ReactNode, ReactNode]] : []),
    ],
    extra: <GehaltAusLage lage={modell.gehaltsLage} gehalt={data.salary} />,
    hinweis: "Das grüne Band ist der Raum zum Verhandeln.",
  };
}
