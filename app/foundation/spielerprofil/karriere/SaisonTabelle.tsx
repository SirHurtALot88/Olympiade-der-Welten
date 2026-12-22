"use client";

import { useMemo, useState, type ReactNode } from "react";

import { AwardZeichen, MedailleZeichen, VerletztZeichen } from "@/app/foundation/spielerprofil/start/Zeichen";
import { PassendText } from "@/components/foundation/PassendText";
import { kaestchenKlasse, type StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import {
  bestwert,
  disziplinSummen,
  platzStufe,
  ppJeEinsatz,
  schnittJeSaison,
  spieltageHinter,
  summe,
  type Platzfeld,
  type Teilsumme,
} from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { PLATZ_ERKLAERUNG } from "@/lib/foundation/spielerprofil-leistung-modell";
import { gehaltJeSpieltag, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import type { KarriereDaten, KarriereZeile } from "@/lib/foundation/spielerprofil-karriere-typen";
import type { SichtZeile } from "./sicht";
import { de, DiszZeichen, Liste, Nix, spieltageText, Tipp, type Eintrag } from "./teile";

type Ctx = {
  daten: KarriereDaten;
  zeilen: SichtZeile[];
  vorige: Map<string, SichtZeile | null>;
};

type Fuss = { inhalt: ReactNode; hover?: ReactNode };

type Spalte = {
  k: string;
  kopf: ReactNode;
  /** Breite im Verhältnis (wie das Raster des Mockups). */
  breite: number;
  seite?: "li" | "mi";
  /** Erste Spalte einer Gruppe bekommt Abstand. */
  neu?: boolean;
  erklaerung: string;
  sort: (z: SichtZeile) => number | string | null;
  best?: { wert: (z: SichtZeile) => number | null; richtung: 1 | -1 };
  zelle: (z: SichtZeile, c: Ctx) => ReactNode;
  laufbahn?: (c: Ctx) => Fuss | null;
  schnitt?: (c: Ctx) => ReactNode;
};

const BEREICH: Record<AchseId, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const MEDAILLE_FELD: Record<Platzfeld, string> = { gold: "Gold", silber: "Silber", bronze: "Bronze", top10: "Top 10", top25: "Top 25", top50: "Top 50", sds: "Spieler des Spiels" };

const saisonKurz = (z: KarriereZeile) => `S${z.saisonNr}`;
const zaehler = (x: number | null) => (x == null || x === 0 ? x === 0 ? <span className="kr-nix">0</span> : <Nix /> : x);

/** Kästchen eines Platzes. */
export function PlatzKasten({ erg, children }: { erg: StufenErgebnis | null; children: ReactNode }) {
  return <span className={`wk ${kaestchenKlasse(erg)}`}>{children}</span>;
}

/** Hinweis an einer Teilsumme. */
const mindestens = (t: Teilsumme) => (t.wert != null && t.fehlt > 0 ? `Mindestens: ${t.fehlt} ${t.fehlt === 1 ? "Saison ist" : "Saisons sind"} dafür nicht erfasst.` : null);
export const teilText = (t: Teilsumme, stellen = 0): ReactNode =>
  t.wert == null ? <Nix /> : (
    <span className="kr-zahl">
      {de(t.wert, stellen)}
      {t.fehlt > 0 ? <sup className="kr-mind">+</sup> : null}
    </span>
  );

/* ---------------------------------------------------------------- Hover-Inhalte */

export function platzEintraege(z: KarriereZeile, feld: Platzfeld, daten: KarriereDaten): Eintrag[] {
  return z.disziplinen
    .filter((d) => (d[feld] ?? 0) > 0)
    .sort((a, b) => b[feld]! - a[feld]!)
    .map((d) => {
      const label = daten.disziplinen[d.id]?.label ?? d.id;
      const tage = spieltageHinter(d, feld);
      return { vor: <DiszZeichen id={d.id} label={label} />, text: label, rechts: tage.length > 0 && tage.length <= 6 ? spieltageText(tage) : `${d[feld]}×` };
    });
}

/** Höchstens so viele Einzelspiele listet ein Laufbahn-Hover; darüber steht die Anzahl je Disziplin. */
const EINZELN_BIS = 16;

export function laufbahnPlatzEintraege(zeilen: KarriereZeile[], feld: Platzfeld, daten: KarriereDaten): Eintrag[] {
  // Wenige und alle mit bekanntem Spieltag: jedes Spiel einzeln, neuestes zuerst.
  const spiele = zeilen.flatMap((z) => z.disziplinen.flatMap((d) => spieltageHinter(d, feld).map((tag) => ({ nr: z.saisonNr, id: d.id, tag }))));
  const gesamt = zeilen.reduce((s, z) => s + z.disziplinen.reduce((n, d) => n + (d[feld] ?? 0), 0), 0);
  if (spiele.length === gesamt && gesamt <= EINZELN_BIS) {
    return spiele
      .sort((a, b) => b.nr - a.nr || b.tag - a.tag)
      .map(({ nr, id, tag }) => {
        const label = daten.disziplinen[id]?.label ?? id;
        return { vor: <DiszZeichen id={id} label={label} />, text: label, rechts: `S${nr} · ST ${tag}` };
      });
  }
  return disziplinSummen(zeilen)
    .filter((d) => (d[feld] ?? 0) > 0)
    .sort((a, b) => b[feld]! - a[feld]!)
    .map((d) => {
      const label = daten.disziplinen[d.id]?.label ?? d.id;
      return { vor: <DiszZeichen id={d.id} label={label} />, text: label, rechts: `${d[feld]}×` };
    });
}

export const awardEintraege = (zeilen: KarriereZeile[]): Eintrag[] =>
  zeilen.flatMap((z) => (z.awards ?? []).map((a) => ({ vor: saisonKurz(z), text: a.label, rechts: a.stufe === 1 ? "Gold" : a.stufe === 2 ? "Silber" : a.stufe === 3 ? "Bronze" : null })));

export const verletzungsEintraege = (daten: KarriereDaten, filter: (v: KarriereDaten["verletzungen"][number]) => boolean): Eintrag[] =>
  daten.verletzungen.filter(filter).map((v) => ({
    vor: `S${v.saisonNr}${v.spieltag != null ? ` · ST ${v.spieltag}` : ""}`,
    text: v.diagnose ?? (v.ausland ? "Verletzung im Ausland" : "Verletzung"),
    rechts: `${v.dauer} ST`,
  }));

const vorErfassung = "Für diese Saison nicht gespeichert.";
const imAusland = "Im Ausland wird nicht über beide Welten gerankt.";

function platzHover(z: SichtZeile, feld: Platzfeld, c: Ctx): ReactNode {
  const x = z[feld];
  const titel = `${MEDAILLE_FELD[feld]} · ${saisonKurz(z)}`;
  if (z.ort === "ausland") return <Liste titel={titel} hinweis={imAusland} />;
  if (x == null) {
    const podium = (feld === "silber" || feld === "bronze") && z.podium > 0;
    return <Liste titel={titel} hinweis={podium ? `${z.podium}× Platz 2 oder 3; diese Saison trennt Silber und Bronze noch nicht.` : vorErfassung} />;
  }
  if (x === 0) return <Liste titel={titel} hinweis="Keinmal." />;
  const eintraege = platzEintraege(z, feld, c.daten);
  return <Liste titel={titel} schild={`${x}×`} eintraege={eintraege} hinweis={eintraege.length === 0 ? "Welche Disziplinen, ist für diese Saison nicht gespeichert." : undefined} />;
}

function platzSpalte(feld: Platzfeld, kopf: ReactNode, breite: number, erklaerung: string, neu = false): Spalte {
  return {
    k: feld,
    kopf,
    breite,
    seite: feld === "gold" || feld === "silber" || feld === "bronze" ? "mi" : undefined,
    neu,
    erklaerung,
    sort: (z) => z[feld],
    best: { wert: (z) => z[feld], richtung: 1 },
    zelle: (z, c) => <Tipp inhalt={platzHover(z, feld, c)}>{zaehler(z[feld])}</Tipp>,
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z[feld], true);
      return { inhalt: teilText(t), hover: <Liste titel={`${MEDAILLE_FELD[feld]} · Laufbahn`} schild={t.wert == null ? undefined : `${t.wert}×`} eintraege={laufbahnPlatzEintraege(c.zeilen, feld, c.daten)} hinweis={mindestens(t)} /> };
    },
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z[feld])),
  };
}

function bereichSpalte(achse: AchseId, breite: number, neu = false): Spalte {
  const liste = (zeilen: KarriereZeile[], daten: KarriereDaten): Eintrag[] =>
    disziplinSummen(zeilen)
      .filter((d) => daten.disziplinen[d.id]?.achse === achse && d.pp != null)
      .sort((a, b) => b.pp! - a.pp!)
      .map((d) => ({ vor: <DiszZeichen id={d.id} label={daten.disziplinen[d.id]!.label} />, text: daten.disziplinen[d.id]!.label, rechts: `${de(d.pp)} PP` }));
  return {
    k: achse,
    kopf: (
      <>
        <i className="kr-streifen" style={{ background: `var(--spr-${achse})` }} />
        {achse.toUpperCase()}
      </>
    ),
    breite,
    neu,
    erklaerung: `Player Points aus den ${BEREICH[achse]}-Disziplinen`,
    sort: (z) => z[achse],
    best: { wert: (z) => z[achse], richtung: 1 },
    zelle: (z, c) => (
      <Tipp inhalt={<Liste titel={`${BEREICH[achse]}-PP · ${saisonKurz(z)}`} eintraege={liste([z], c.daten)} hinweis={z[achse] == null ? (z.ort === "ausland" ? "Im Ausland nicht nach Bereichen erfasst." : vorErfassung) : liste([z], c.daten).length === 0 ? "Keine Punkte in diesem Bereich." : undefined} />}>
        {z[achse] == null ? <Nix /> : de(z[achse])}
      </Tipp>
    ),
    laufbahn: (c) => {
      // Auslandsjahre haben PP, aber keine Aufteilung nach Bereichen: sie zählen hier als unbekannt.
      const t = summe(c.zeilen, (z) => z[achse]);
      return { inhalt: teilText(t, 1), hover: <Liste titel={`${BEREICH[achse]}-PP · Laufbahn`} eintraege={liste(c.zeilen, c.daten)} hinweis={mindestens(t)} /> };
    },
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z[achse])),
  };
}

const delta = (jetzt: number | null, vorher: number | null | undefined) => {
  if (jetzt == null || vorher == null) return null;
  const x = Math.round((jetzt - vorher) * 10) / 10;
  return <span className={`kr-dl ${x > 0 ? "is-plus" : x < 0 ? "is-minus" : "is-stumm"}`}>{x > 0 ? "▲ +" : x < 0 ? "▼ −" : "± "}{de(Math.abs(x))}</span>;
};

const karten = (k: { gelb: number; zeit: number; rot: number } | null) =>
  !k ? <Nix /> : k.gelb + k.zeit + k.rot === 0 ? <span className="kr-nix">0</span> : (
    <span className="kr-karten">
      {k.gelb > 0 ? <><i className="kr-kt g" />{k.gelb}</> : null}
      {k.zeit > 0 ? <><i className="kr-kt z" />{k.zeit}</> : null}
      {k.rot > 0 ? <><i className="kr-kt r" />{k.rot}</> : null}
    </span>
  );
const kartenEintraege = (k: { gelb: number; zeit: number; rot: number }): Eintrag[] => [
  { vor: <i className="kr-kt g" />, text: "Gelbe Karten", rechts: k.gelb },
  { vor: <i className="kr-kt z" />, text: "Zeitstrafen", rechts: k.zeit },
  { vor: <i className="kr-kt r" />, text: "Rote Karten", rechts: k.rot },
];

export function summeKarten(zeilen: ReadonlyArray<KarriereZeile>) {
  const mit = zeilen.filter((z) => z.karten);
  if (mit.length === 0) return null;
  return mit.reduce((s, z) => ({ gelb: s.gelb + z.karten!.gelb, zeit: s.zeit + z.karten!.zeit, rot: s.rot + z.karten!.rot }), { gelb: 0, zeit: 0, rot: 0 });
}

const teamHover = (z: SichtZeile) => (
  <Liste
    titel={z.teamName ?? "Kein Team"}
    schild={saisonKurz(z)}
    eintraege={(z.teamTeile ?? []).map((t) => ({ text: t.name, rechts: `${t.einsaetze} Eins. · ${de(t.pp)} PP` }))}
    hinweis={z.ort === "ausland" ? "Saison bei einem Auslandsklub." : z.ort === "frei" ? "Ohne Verein." : z.ort === "unbekannt" ? "Wo er in dieser Saison war, ist nicht gespeichert." : z.teamTeile ? "Wechsel in der Saison." : undefined}
  />
);

/* ---------------------------------------------------------------- Spalten */

const SPALTEN: Spalte[] = [
  {
    k: "s",
    kopf: "Saison",
    breite: 4.4,
    seite: "li",
    erklaerung: "Saison; die laufende ist golden markiert",
    sort: (z) => z.saisonNr,
    zelle: (z) => (
      <>
        {saisonKurz(z)}
        {z.laeuft ? <span className="kr-lauf">läuft</span> : null}
      </>
    ),
    laufbahn: () => ({ inhalt: "Laufbahn" }),
    schnitt: () => "Ø je Saison",
  },
  { k: "alter", kopf: "Alter", breite: 2.3, erklaerung: "Alter in dieser Saison", sort: (z) => z.alter, zelle: (z) => z.alter ?? <Nix /> },
  {
    k: "team",
    kopf: "Team",
    breite: 8.6,
    seite: "li",
    erklaerung: "Verein der Saison",
    sort: (z) => z.teamName,
    zelle: (z) => (
      <Tipp inhalt={teamHover(z)} klasse="kr-team" ausrichtung="links">
        {z.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="kr-wappen" src={z.logoUrl} alt="" />
        ) : null}
        <PassendText as="span" mindest={0.7} className="kr-passt">
          {z.teamName ?? (z.ort === "frei" ? "ohne Verein" : "–")}
          {z.teamTeile ? <small> +{z.teamTeile.length - 1}</small> : null}
        </PassendText>
      </Tipp>
    ),
  },
  { k: "welt", kopf: "Welt", breite: 5.2, seite: "li", erklaerung: "In welcher Welt: unsere Olympiade oder ein Auslandskontinent", sort: (z) => z.welt, zelle: (z) => z.welt ?? <Nix /> },
  { k: "liga", kopf: "Liga", breite: 2.3, seite: "mi", erklaerung: "Liga 1 oder 2 der jeweiligen Welt", sort: (z) => z.liga, zelle: (z) => z.liga ?? <Nix /> },
  {
    k: "platz",
    kopf: "Platz",
    breite: 2.7,
    erklaerung: "Tabellenplatz des Vereins in seiner Liga",
    sort: (z) => z.platz,
    best: { wert: (z) => z.platz, richtung: -1 },
    zelle: (z) => (z.platz == null ? <Nix /> : `${z.platz}.`),
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.platz, "mittel")),
  },
  {
    k: "eins",
    kopf: "Eins.",
    breite: 2.8,
    neu: true,
    erklaerung: "Einsätze: gespielte Disziplinen",
    sort: (z) => z.einsaetze,
    best: { wert: (z) => z.einsaetze, richtung: 1 },
    zelle: (z, c) => (
      <Tipp
        inhalt={
          <Liste
            titel={`Einsätze · ${saisonKurz(z)}`}
            eintraege={[...z.disziplinen]
              .filter((d) => (d.starts ?? 0) > 0)
              .sort((a, b) => b.starts! - a.starts!)
              .map((d) => ({ vor: <DiszZeichen id={d.id} label={c.daten.disziplinen[d.id]?.label ?? d.id} />, text: c.daten.disziplinen[d.id]?.label ?? d.id, rechts: `${d.starts}×` }))}
            hinweis={z.einsaetze == null ? vorErfassung : z.einsaetze === 0 ? "Kein Einsatz." : z.ort === "ausland" ? "Im Ausland nicht je Disziplin gespeichert." : undefined}
          />
        }
      >
        {z.einsaetze ?? <Nix />}
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z.einsaetze);
      return { inhalt: teilText(t), hover: <Liste titel="Einsätze · Laufbahn" eintraege={c.zeilen.map((z) => ({ vor: saisonKurz(z), text: z.teamName ?? "–", rechts: z.einsaetze ?? "–" }))} hinweis={mindestens(t)} /> };
    },
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.einsaetze)),
  },
  {
    k: "pp",
    kopf: "PP",
    breite: 3.6,
    erklaerung: "Player Points der Saison",
    sort: (z) => z.pp,
    best: { wert: (z) => z.pp, richtung: 1 },
    zelle: (z, c) => (
      <Tipp
        inhalt={
          <Liste
            titel={`Player Points · ${saisonKurz(z)}`}
            eintraege={[...z.disziplinen]
              .filter((d) => d.pp != null)
              .sort((a, b) => b.pp! - a.pp!)
              .map((d) => ({ vor: <DiszZeichen id={d.id} label={c.daten.disziplinen[d.id]?.label ?? d.id} />, text: c.daten.disziplinen[d.id]?.label ?? d.id, rechts: `${de(d.pp)} PP` }))}
            hinweis={z.pp == null ? vorErfassung : z.ort === "ausland" ? "Punkte aus der Auslandswertung." : undefined}
          />
        }
      >
        <b>{z.pp == null ? <Nix /> : de(z.pp)}</b>
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z.pp);
      return { inhalt: <b>{teilText(t, 1)}</b>, hover: <Liste titel="Player Points · Laufbahn" eintraege={c.zeilen.map((z) => ({ vor: saisonKurz(z), text: z.teamName ?? "–", rechts: z.pp == null ? "–" : `${de(z.pp)} PP` }))} hinweis={mindestens(t)} /> };
    },
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.pp)),
  },
  {
    k: "ppe",
    kopf: "Ø PP",
    breite: 3.0,
    erklaerung: "Player Points je Einsatz",
    sort: (z) => ppJeEinsatz(z.pp, z.einsaetze),
    best: { wert: (z) => ppJeEinsatz(z.pp, z.einsaetze), richtung: 1 },
    zelle: (z) => {
      const x = ppJeEinsatz(z.pp, z.einsaetze);
      return x == null ? <Nix /> : de(x, 2);
    },
    laufbahn: (c) => {
      const mit = c.zeilen.filter((z) => z.pp != null && z.einsaetze != null);
      const x = ppJeEinsatz(summe(mit, (z) => z.pp).wert, summe(mit, (z) => z.einsaetze).wert);
      return { inhalt: x == null ? <Nix /> : de(x, 2) };
    },
  },
  {
    k: "pprang",
    kopf: "PP-Rang",
    breite: 5.3,
    erklaerung: "Platz nach Player Points unter allen Spielern mit Punkten, beide Ligen",
    sort: (z) => z.ppRang,
    best: { wert: (z) => z.ppRang, richtung: -1 },
    zelle: (z) => (
      <Tipp
        inhalt={<Liste titel={`PP-Rang · ${saisonKurz(z)}`} hinweis={z.ppRang == null ? (z.ort === "ausland" ? imAusland : z.einsaetze === 0 ? "Ohne Einsatz kein Platz." : vorErfassung) : `Platz ${z.ppRang} von ${z.ppRangVon} Spielern mit Punkten, beide Ligen.`} />}
      >
        {z.ppRang == null ? <Nix /> : (
          <>
            <PlatzKasten erg={platzStufe(z.ppRang, z.ppRangVon)}>{z.ppRang}</PlatzKasten>
            <small>/ {z.ppRangVon}</small>
          </>
        )}
      </Tipp>
    ),
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.ppRang, "mittel"), 0),
  },
  {
    k: "mvs",
    kopf: "MVS",
    breite: 2.9,
    erklaerung: "Punktewert aus den Saisonplatzierungen (je höher, desto wertvoller)",
    sort: (z) => z.mvs,
    best: { wert: (z) => z.mvs, richtung: 1 },
    zelle: (z) => <Tipp inhalt={<Liste titel={`MVS · ${saisonKurz(z)}`} hinweis={z.mvs == null ? (z.ort === "ausland" ? imAusland : vorErfassung) : "Punktewert aus den Saisonplatzierungen, über beide Ligen."} />}>{z.mvs == null ? <Nix /> : de(z.mvs, z.mvs < 100 ? 1 : 0)}</Tipp>,
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.mvs, "mittel")),
  },
  {
    k: "mvsrang",
    kopf: "Rang",
    breite: 3.2,
    erklaerung: "Platz nach MVS",
    sort: (z) => z.mvsRang,
    best: { wert: (z) => z.mvsRang, richtung: -1 },
    zelle: (z) => (
      <Tipp inhalt={<Liste titel={`MVS-Rang · ${saisonKurz(z)}`} hinweis={z.mvsRang == null ? (z.ort === "ausland" ? imAusland : vorErfassung) : `Platz ${z.mvsRang} von ${z.mvsRangVon}.`} />}>
        {z.mvsRang == null ? <Nix /> : <PlatzKasten erg={platzStufe(z.mvsRang, z.mvsRangVon)}>{z.mvsRang}</PlatzKasten>}
      </Tipp>
    ),
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => z.mvsRang, "mittel"), 0),
  },
  platzSpalte("gold", <MedailleZeichen stufe="gold" />, 2.5, "Gold: Platz 1 in einer Disziplin an einem Spieltag, über beide Ligen", true),
  platzSpalte("silber", <MedailleZeichen stufe="silber" />, 2.2, "Silber: Platz 2 in einer Disziplin an einem Spieltag"),
  platzSpalte("bronze", <MedailleZeichen stufe="bronze" />, 2.2, "Bronze: Platz 3 in einer Disziplin an einem Spieltag"),
  platzSpalte("top10", "Top 10", 2.9, PLATZ_ERKLAERUNG),
  platzSpalte("top25", "Top 25", 2.9, PLATZ_ERKLAERUNG),
  platzSpalte("top50", "Top 50", 2.9, PLATZ_ERKLAERUNG),
  platzSpalte("sds", "SdS", 2.5, "Spieler des Spiels: die meisten PP im Duell, beide Teams zusammen"),
  {
    k: "awards",
    kopf: "Awards",
    breite: 3.3,
    seite: "mi",
    erklaerung: "Auszeichnungen am Saisonende",
    sort: (z) => z.awards?.length ?? null,
    best: { wert: (z) => z.awards?.length ?? null, richtung: 1 },
    zelle: (z) => (
      <Tipp inhalt={<Liste titel={`Awards · ${saisonKurz(z)}`} eintraege={awardEintraege([z])} hinweis={z.awards == null ? vorErfassung : z.awards.length === 0 ? (z.laeuft ? "Werden am Saisonende vergeben." : "Keine Auszeichnung.") : undefined} />}>
        {z.awards == null ? <Nix /> : z.awards.length === 0 ? <span className="kr-nix">0</span> : (
          <span className="kr-pokal">
            <AwardZeichen />
            {z.awards.length}
          </span>
        )}
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z.awards?.length);
      return {
        inhalt: t.wert == null ? <Nix /> : <span className="kr-pokal"><AwardZeichen />{teilText(t)}</span>,
        hover: <Liste titel="Awards · Laufbahn" eintraege={awardEintraege(c.zeilen)} hinweis={mindestens(t) ?? (t.wert === 0 ? "Noch keine Auszeichnung." : undefined)} />,
      };
    },
  },
  bereichSpalte("pow", 2.8, true),
  bereichSpalte("spe", 2.9),
  bereichSpalte("men", 2.9),
  bereichSpalte("soc", 2.8),
  {
    k: "staerke",
    kopf: "Stärke",
    breite: 6.3,
    neu: true,
    erklaerung: "Stärke am Saisonende auf unserer Liga-Skala (der Beste unserer Liga steht bei 100), mit Veränderung zur Vorsaison",
    sort: (z) => z.staerke,
    best: { wert: (z) => z.staerke, richtung: 1 },
    zelle: (z, c) => (
      <Tipp
        inhalt={
          <Liste
            titel={`Stärke · ${saisonKurz(z)}`}
            hinweis={z.staerkeVerdeckt ? "Erst nach dem Scouting sichtbar." : z.staerke == null ? vorErfassung : `Auf der Skala unserer Liga: der Beste steht bei 100. ${z.laeuft ? "Stand heute." : "Stand am Saisonende."}`}
          />
        }
      >
        {z.staerke == null ? <Nix /> : (
          <>
            <span className={`wk ${kaestchenKlasse(z.staerkeStufe)}`}>{de(z.staerke)}</span>
            {delta(z.staerke, c.vorige.get(z.key)?.staerke) ?? <span className="kr-dl" />}
          </>
        )}
      </Tipp>
    ),
    schnitt: (c) => de(schnittJeSaison(c.zeilen, (z) => (z as SichtZeile).staerke, "mittel")),
  },
  {
    k: "mw",
    kopf: "Marktwert",
    breite: 6.8,
    erklaerung: "Marktwert am Saisonende bzw. heute, mit Veränderung zur Vorsaison",
    sort: (z) => z.marktwert,
    best: { wert: (z) => (z.mwSpanne ? null : z.marktwert), richtung: 1 },
    zelle: (z, c) => {
      const vor = c.vorige.get(z.key);
      return (
        <Tipp inhalt={<Liste titel={`Marktwert · ${saisonKurz(z)}`} hinweis={z.marktwert == null ? vorErfassung : z.mwSpanne ? "Fremder Spieler: nur die Spanne." : z.laeuft ? "Stand heute." : "Stand am Saisonende."} />}>
          {z.mwText ?? <Nix />}
          {z.mwSpanne || vor?.mwSpanne ? null : delta(z.marktwert, vor?.marktwert)}
        </Tipp>
      );
    },
    schnitt: (c) => {
      const x = c.zeilen.some((z) => z.mwSpanne) ? null : schnittJeSaison(c.zeilen, (z) => (z as SichtZeile).marktwert, "mittel");
      return x == null ? <Nix /> : `${de(x)} C`;
    },
  },
  {
    k: "gehalt",
    kopf: "Gehalt",
    breite: 4.1,
    erklaerung: "Gehalt je Saison",
    sort: (z) => z.gehalt,
    zelle: (z) => (
      <Tipp inhalt={<Liste titel={`Gehalt · ${saisonKurz(z)}`} hinweis={z.gehalt == null ? ((z as SichtZeile).gehaltVerdeckt ? "Nicht aufgedeckt." : z.ort === "frei" ? "Ohne Verein kein Gehalt." : vorErfassung) : `${de(z.gehalt, 2)} C je Saison · ${de(gehaltJeSpieltag(z.gehalt), 2)} C je Spieltag`} />}>
        {z.gehalt == null ? <Nix /> : `${de(z.gehalt, 2)} C`}
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => (z.ort === "frei" ? 0 : z.gehalt));
      return { inhalt: t.wert == null ? <Nix /> : <>{de(t.wert, 1)} C{t.fehlt > 0 ? <sup className="kr-mind">+</sup> : null}</>, hover: <Liste titel="Gehalt · Laufbahn" hinweis={mindestens(t) ?? "Summe aller Saisongehälter."} /> };
    },
    schnitt: (c) => {
      const x = schnittJeSaison(c.zeilen, (z) => z.gehalt, "mittel");
      return x == null ? <Nix /> : `${de(x, 2)} C`;
    },
  },
  {
    k: "verl",
    kopf: "Verl.",
    breite: 2.6,
    neu: true,
    erklaerung: "Verletzungen der Saison",
    sort: (z) => z.verletzungen,
    zelle: (z, c) => (
      <Tipp inhalt={<Liste titel={`Verletzungen · ${saisonKurz(z)}`} eintraege={verletzungsEintraege(c.daten, (v) => v.saisonNr === z.saisonNr && v.ausland === (z.ort === "ausland"))} hinweis={z.verletzungen == null ? vorErfassung : z.verletzungen === 0 ? "Ohne Ausfall." : undefined} />}>
        {z.verletzungen == null ? <Nix /> : z.verletzungen === 0 ? <span className="kr-nix">0</span> : (
          <span className="kr-kreuz">
            <VerletztZeichen />
            {z.verletzungen}
          </span>
        )}
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z.verletzungen);
      return {
        inhalt: t.wert == null ? <Nix /> : <span className="kr-kreuz"><VerletztZeichen />{teilText(t)}</span>,
        hover: <Liste titel="Verletzungen · Laufbahn" eintraege={verletzungsEintraege(c.daten, () => true)} hinweis={mindestens(t)} />,
      };
    },
  },
  {
    k: "vp",
    kopf: "verpasst",
    breite: 3.4,
    erklaerung: "Durch Verletzung verpasste Spieltage",
    sort: (z) => z.verpasst,
    zelle: (z, c) => (
      <Tipp inhalt={<Liste titel={`Verpasst · ${saisonKurz(z)}`} eintraege={verletzungsEintraege(c.daten, (v) => v.saisonNr === z.saisonNr && v.ausland === (z.ort === "ausland"))} hinweis={z.verpasst == null ? vorErfassung : z.verpasst === 0 ? "Keinen Spieltag verpasst." : undefined} />}>
        {z.verpasst == null ? <Nix /> : z.verpasst === 0 ? <span className="kr-nix">0</span> : `${z.verpasst} ST`}
      </Tipp>
    ),
    laufbahn: (c) => {
      const t = summe(c.zeilen, (z) => z.verpasst);
      return { inhalt: t.wert == null ? <Nix /> : <>{teilText(t)} ST</>, hover: <Liste titel="Verpasste Spieltage · Laufbahn" eintraege={verletzungsEintraege(c.daten, () => true)} hinweis={mindestens(t)} /> };
    },
    schnitt: (c) => {
      const x = schnittJeSaison(c.zeilen, (z) => z.verpasst);
      return x == null ? <Nix /> : `${de(x)} ST`;
    },
  },
  {
    k: "karten",
    kopf: "Karten",
    breite: 4.6,
    erklaerung: "Schiedsrichter: Gelb, Zeitstrafe, Rot",
    sort: (z) => (z.karten ? z.karten.gelb + 2 * z.karten.zeit + 5 * z.karten.rot : null),
    zelle: (z) => (
      <Tipp inhalt={<Liste titel={`Karten · ${saisonKurz(z)}`} eintraege={z.karten ? kartenEintraege(z.karten) : []} hinweis={z.karten ? "Rot oder 5 Gelbe (Zeitstrafen zählen mit) sperren für einen Spieltag." : z.ort === "ausland" ? "Im Ausland gibt es keine Karten." : "In dieser Saison gab es noch keine Schiedsrichter-Wertung."} />}>
        {karten(z.karten)}
      </Tipp>
    ),
    laufbahn: (c) => {
      const k = summeKarten(c.zeilen);
      return { inhalt: karten(k), hover: <Liste titel="Karten · Laufbahn" eintraege={c.zeilen.filter((z) => z.karten && z.karten.gelb + z.karten.zeit + z.karten.rot > 0).map((z) => ({ vor: saisonKurz(z), text: `Gelb ${z.karten!.gelb} · Zeitstrafe ${z.karten!.zeit} · Rot ${z.karten!.rot}` }))} hinweis={k ? undefined : "Noch keine Schiedsrichter-Wertung."} /> };
    },
  },
  {
    k: "beste",
    kopf: "Beste Disziplin",
    breite: 6.4,
    seite: "li",
    neu: true,
    erklaerung: "Disziplin mit dem stärksten Einzelauftritt der Saison",
    sort: (z) => z.beste?.label ?? null,
    zelle: (z) =>
      z.beste ? (
        <span className="kr-zsp">
          <DiszZeichen id={z.beste.id} label={z.beste.label} />
          <PassendText as="span" mindest={0.7} className="kr-passt">{z.beste.label}</PassendText>
        </span>
      ) : <Nix />,
    laufbahn: (c) => {
      const beste = disziplinSummen(c.zeilen).filter((d) => d.pp != null).sort((a, b) => b.pp! - a.pp!)[0];
      const label = beste ? c.daten.disziplinen[beste.id]?.label ?? beste.id : null;
      return beste && label ? { inhalt: <span className="kr-zsp"><DiszZeichen id={beste.id} label={label} /><PassendText as="span" mindest={0.7} className="kr-passt">{label}</PassendText></span>, hover: <Liste titel="Beste Disziplin · Laufbahn" hinweis={`Die meisten Player Points: ${de(beste.pp)} PP.`} /> } : { inhalt: <Nix /> };
    },
  },
];

const GRUPPEN: Array<{ name: string; spalten: number }> = [
  { name: "", spalten: 6 },
  { name: "Einsatz und Punkte", spalten: 6 },
  { name: "Plätze in den Disziplinen", spalten: 8 },
  { name: "PP je Bereich", spalten: 4 },
  { name: "Wert", spalten: 3 },
  { name: "Ausfälle", spalten: 3 },
  { name: "", spalten: 1 },
];

const BREITE = SPALTEN.reduce((s, sp) => s + sp.breite, 0);

/** Ab so vielen Zeilen scrollt nur die Tabelle; Kopf und Summen bleiben stehen (Chris: nie die Seite). */
export const TABELLE_VOLL_AB = 10;

export function SaisonTabelle({ daten, zeilen, verdecktStaerke }: { daten: KarriereDaten; zeilen: SichtZeile[]; verdecktStaerke: boolean }) {
  const [sort, setSort] = useState<{ k: string; auf: boolean }>({ k: "s", auf: false });
  const ctx = useMemo<Ctx>(() => {
    const vorige = new Map<string, SichtZeile | null>();
    for (const z of zeilen) vorige.set(z.key, [...zeilen].reverse().find((v) => v.saisonNr === z.saisonNr - 1) ?? null);
    return { daten, zeilen, vorige };
  }, [daten, zeilen]);

  const reihen = useMemo(() => {
    const sp = SPALTEN.find((s) => s.k === sort.k) ?? SPALTEN[0]!;
    const folge = new Map(zeilen.map((z, i) => [z.key, i] as const));
    return [...zeilen].sort((a, b) => {
      const x = sp.sort(a);
      const y = sp.sort(b);
      if (x == null || y == null) return x == null && y == null ? folge.get(b.key)! - folge.get(a.key)! : x == null ? 1 : -1;
      const r = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
      return (sort.auf ? r : -r) || folge.get(b.key)! - folge.get(a.key)!;
    });
  }, [zeilen, sort]);

  const bestwerte = useMemo(() => new Map(SPALTEN.filter((s) => s.best).map((s) => [s.k, bestwert(zeilen, (z) => s.best!.wert(z as SichtZeile), s.best!.richtung)] as const)), [zeilen]);

  const mehrere = zeilen.length > 1;
  const klasse = (s: Spalte) => [s.seite ? `is-${s.seite}` : "", s.neu ? "is-neu" : ""].filter(Boolean).join(" ") || undefined;
  const saisons = new Set(zeilen.map((z) => z.saisonNr)).size;
  const teams = new Set(zeilen.map((z) => z.teamId).filter(Boolean)).size;
  const fertig = new Set(zeilen.filter((z) => !z.laeuft).map((z) => z.saisonNr)).size;

  return (
    <div className={`kr-rolle${zeilen.length + daten.fruehere.length >= TABELLE_VOLL_AB ? " is-voll" : ""}`} data-testid="spielerprofil-karriere-saisons">
      <table className="kr-st">
        <colgroup>
          {SPALTEN.map((s) => (
            <col key={s.k} style={{ width: `${(s.breite / BREITE) * 100}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr className="kr-gruppen">
            {GRUPPEN.map((g, i) => (
              <th key={i} colSpan={g.spalten}>
                {g.name ? <span>{g.name}</span> : null}
              </th>
            ))}
          </tr>
          <tr>
            {SPALTEN.map((s) => (
              <th key={s.k} className={klasse(s)} aria-sort={sort.k === s.k ? (sort.auf ? "ascending" : "descending") : undefined}>
                <Tipp inhalt={<Liste titel={typeof s.kopf === "string" ? s.kopf : s.erklaerung.split(":")[0]!.split(" (")[0]!} hinweis={s.erklaerung} />} klasse="kr-th">
                  <button type="button" onClick={() => setSort((v) => ({ k: s.k, auf: v.k === s.k ? !v.auf : false }))} data-testid={`karriere-kopf-${s.k}`}>
                    {s.kopf}
                    {sort.k === s.k ? <i>{sort.auf ? "▴" : "▾"}</i> : null}
                  </button>
                </Tipp>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {reihen.map((z) => (
            <tr key={z.key} className={z.laeuft ? "is-aktiv" : undefined} data-testid={`karriere-zeile-${z.key}`}>
              {SPALTEN.map((s) => {
                const best = bestwerte.get(s.k);
                const istBest = !z.laeuft && best != null && s.best!.wert(z) === best;
                return (
                  <td key={s.k} className={[klasse(s), istBest ? "is-best" : ""].filter(Boolean).join(" ") || undefined}>
                    {s.zelle(z, ctx)}
                  </td>
                );
              })}
            </tr>
          ))}
          {daten.fruehere.map((f) => (
            <tr key={`leben-${f.leben}`} className="is-leben">
              <td colSpan={SPALTEN.length}>
                Früheres Leben {f.leben} · bis S{f.saisonNr}, {f.alterEnde} Jahre{f.teamName ? ` · ${f.teamName}` : ""} · Stärke {verdecktStaerke ? "–" : de(f.staerke)}
              </td>
            </tr>
          ))}
        </tbody>
        {mehrere ? (
          <tfoot>
            <tr className="is-summe">
              {SPALTEN.map((s) => {
                if (s.k === "welt" || s.k === "liga") return null;
                if (s.k === "team") return <td key={s.k} colSpan={3} className="is-li">{saisons} {saisons === 1 ? "Saison" : "Saisons"} · {teams} {teams === 1 ? "Team" : "Teams"}</td>;
                const f = s.laufbahn?.(ctx);
                return (
                  <td key={s.k} className={klasse(s)}>
                    {f ? <Tipp inhalt={f.hover ?? null}>{f.inhalt}</Tipp> : null}
                  </td>
                );
              })}
            </tr>
            <tr className="is-schnitt">
              {SPALTEN.map((s) => {
                if (s.k === "welt" || s.k === "liga") return null;
                if (s.k === "team") return <td key={s.k} colSpan={3} className="is-li">{fertig} abgeschlossene</td>;
                return (
                  <td key={s.k} className={klasse(s)}>
                    {s.schnitt?.(ctx)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
