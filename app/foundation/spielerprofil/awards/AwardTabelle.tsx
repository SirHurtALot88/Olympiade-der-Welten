"use client";

import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  GRUPPEN_NAME,
  sortiereAwardZeilen,
  zahlText,
  type AwardsReiterModell,
  type AwardsSortSchluessel,
  type AwardsZusammenfassung,
  type AwardZeile,
  type ReiterSaison,
  type Zelle,
} from "@/lib/foundation/spielerprofil-awards-modell";
import { STUFEN_WORT, Tip, type TipInhalt } from "./hover";
import { AwardSymbol, KroneZeichen, MedaillenZahlen, PokalZeichen, SternZeichen } from "./zeichen";

/** So viele vergangene Saisons stehen nebeneinander; aeltere erreicht man mit den Pfeilen (kein Seitenscroll). */
export const SAISONS_IM_BILD = 8;

const nix = <span className="spa-nix">–</span>;

export type AwardsHoverKontext = {
  modell: AwardsReiterModell;
  spielerName: string;
  /** Alter heute in Jahren; `null`, solange es keins gibt. */
  alter: number | null;
};

function TeamZeichen({ gameState, saison }: { gameState: GameState | null; saison: ReiterSaison }) {
  const team = saison.teamId ? gameState?.teams.find((t) => t.teamId === saison.teamId) ?? null : null;
  const logo = team ? getTeamLogoModel(team).src : null;
  const kuerzel = <span className="spa-logo spa-logo--code">{saison.teamCode ?? ""}</span>;
  return logo ? <OptimizedMediaImage className="spa-logo" src={logo} alt="" fallbackLabel={saison.teamCode ?? undefined} loading="eager" fallback={kuerzel} /> : kuerzel;
}

function tipSaison(k: AwardsHoverKontext, s: ReiterSaison, laeuft: boolean): TipInhalt {
  const alter = k.alter != null ? k.alter - (k.modell.aktuell.nummer - s.nummer) : null;
  return {
    titel: `Saison ${s.nummer}`,
    zeilen: [
      { name: "Team", wert: s.teamName ?? "ohne Team" },
      ...(alter != null ? [{ name: "Alter", wert: alter }] : []),
      ...(laeuft ? [{ name: "Stand", wert: `Spieltag ${k.modell.gespielteSpieltage} von ${k.modell.spieltageGesamt}` }] : []),
    ],
  };
}

function platzZeile(z: AwardZeile, c: Zelle): string {
  if (z.id === "meister") return c.wertText ?? "–";
  return c.rang != null ? String(c.rang) : "–";
}

export function tipZelle(z: AwardZeile, s: ReiterSaison, c: Zelle): TipInhalt {
  const titel = `${z.label} · Saison ${s.nummer}`;
  const gewonnen = c.art === "gewonnen";
  return {
    titel,
    zeilen: [
      { name: "Gemessen wird", wert: z.misst },
      ...(c.team ? [{ name: "Team", wert: c.team }] : []),
      ...(c.art === "leer" ? [] : [{ name: z.art === "stern" ? "Rang in der Farbe" : "Platz", wert: platzZeile(z, c) }]),
      ...(gewonnen && z.art === "stern" && c.stufe ? [{ name: "Team der Saison", wert: c.stufe === 1 ? "First Team" : c.stufe === 2 ? "Second Team" : "Third Team" }] : []),
      ...(gewonnen && z.art === "medaille" && c.stufe ? [{ name: "Medaille", wert: STUFEN_WORT[c.stufe as 1 | 2 | 3] }] : []),
      ...(c.wertText && z.id !== "meister" ? [{ name: "Wert", wert: c.wertText }] : []),
      ...(c.vergleich
        ? [{ name: `${c.vergleich.rang === 1 ? "Erster" : "Zweiter"}: ${c.vergleich.name}${c.vergleich.team ? ` (${c.vergleich.team})` : ""}`, wert: c.vergleich.wert ?? "" }]
        : []),
      ...(c.wirkung && (c.wirkung.moral || c.wirkung.werbewert) ? [{ name: "Wirkung", wert: `Moral +${c.wirkung.moral} · Werbewert +${c.wirkung.werbewert}` }] : []),
    ],
    fuss: c.begruendung ?? c.grund ?? undefined,
  };
}

export function tipJetzt(k: AwardsHoverKontext, z: AwardZeile): TipInhalt {
  const j = z.jetzt;
  const n = k.modell.aktuell.nummer;
  if (j.art !== "rang") {
    return { titel: `${z.label} · Saison ${n}`, zeilen: [{ name: "Gemessen wird", wert: z.misst }, { name: "Stand", wert: j.art === "verdeckt" ? "verdeckt" : "nicht im Rennen" }], fuss: j.grund ?? undefined };
  }
  const nach = `Nach ${k.modell.gespielteSpieltage} von ${k.modell.spieltageGesamt} Spieltagen. Der Stand wird nach jedem Spieltag neu gerechnet.`;
  if (z.art === "krone" || z.art === "pokal") {
    return {
      titel: `${z.label} · Zwischenstand Saison ${n}`,
      zeilen: [{ name: "Gemessen wird", wert: z.misst }, { name: `Rang nach ${k.modell.gespielteSpieltage} Spieltagen`, wert: j.rang }],
      fuss: j.grund ?? "Dieser Award hat nur einen Sieger.",
    };
  }
  const fmt = (v: number) => (z.id === "mip" ? `+${zahlText(v, z.stellen)}` : `${zahlText(v, z.stellen)}${z.einheit}`);
  return {
    titel: `${z.label} · ${j.gebucht ? "Saison" : "Zwischenstand Saison"} ${n}`,
    zeilen: [
      { name: "Gemessen wird", wert: z.misst },
      ...(j.fuehrt ? [{ name: `1. ${j.fuehrt.name}${j.fuehrt.team ? ` (${j.fuehrt.team})` : ""}`, wert: j.fuehrt.wertText ?? "" }] : []),
      ...(j.grenze != null ? [{ name: `${j.plaetze}. Platz`, wert: fmt(j.grenze) }] : []),
      { name: <b className="spa-gold">{`${j.rang}. ${k.spielerName}`}</b>, wert: <b className="spa-gold">{j.wertText ?? "–"}</b> },
      ...(j.drin
        ? j.vorsprung != null
          ? [{ name: `Vorsprung auf Platz ${j.plaetze + 1}`, wert: `+${zahlText(j.vorsprung, z.stellen)}${z.einheit}` }]
          : []
        : j.fehlt != null
          ? [{ name: `Fehlt bis Platz ${j.plaetze}`, wert: j.fehlt > 0 ? `${zahlText(j.fehlt, z.stellen)}${z.einheit}` : "gleichauf, Zweitwertung", summe: true }]
          : []),
      ...(!j.drin && j.grenzeVerdeckt ? [{ name: `Abstand bis Platz ${j.plaetze}`, wert: "verdeckt" }] : []),
    ],
    fuss: nach,
  };
}

/** „drin“, „fehlt x“ oder „gleichauf“. */
export function Abstand({ z }: { z: AwardZeile }) {
  const j = z.jetzt;
  if (j.art !== "rang" || z.art === "krone" || z.art === "pokal") return nix;
  if (j.drin) return <span className="spa-dl spa-auf">drin</span>;
  if (j.fehlt == null) return nix;
  return (
    <span className="spa-dl spa-ab">
      {j.fehlt > 0 ? `fehlt ${zahlText(j.fehlt, z.stellen)}` : "gleichauf"}
      {/* Die Spalte heisst „bis Platz 3“; beim All-Star-Team zaehlt Platz 6. */}
      {j.plaetze !== 3 ? <span className="spa-bis"> bis {j.plaetze}.</span> : null}
    </span>
  );
}

export function RangKaestchen({ rang, feld }: { rang: number; feld: number }) {
  const pool = feld > 0 ? Array.from({ length: Math.max(feld, rang) }, (_, i) => i + 1) : undefined;
  return <WertKaestchen wert={rang} skala="absolut" feld={pool} wenigerIstBesser ohneHover text={String(rang)} />;
}

/** Balken bis zu den Marken „letzter Platz, der zaehlt“ (Bronze) und „Platz 1“ (Gold). */
export function Bahn({ z }: { z: AwardZeile }) {
  const j = z.jetzt;
  if (j.art !== "rang" || j.wert == null) return null;
  // Ohne eine einzige Vergleichsmarke waere der Balken immer voll und saehe nach „vorne“ aus.
  if (j.spitze == null && j.grenze == null) return nix;
  const max = Math.max(j.spitze ?? 0, j.grenze ?? 0, j.wert) * 1.06 || 1;
  const anteil = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <span className="spa-bahn">
      <i className={j.drin ? "is-drin" : undefined} style={{ width: anteil(j.wert) }} />
      {j.grenze != null ? <u style={{ left: anteil(j.grenze) }} /> : null}
      {j.spitze != null ? <u className="is-eins" style={{ left: anteil(j.spitze) }} /> : null}
    </span>
  );
}

function ZelleInhalt({ z, c }: { z: AwardZeile; c: Zelle }) {
  if (c.art === "gewonnen" && c.stufe) return <AwardSymbol art={z.art} stufe={c.stufe as 1 | 2 | 3} />;
  if (c.art === "rang" && c.rang != null) return <span className={`spa-rg${c.rang <= 10 ? " is-nah" : ""}`}>{c.rang}.</span>;
  return nix;
}

function JetztZelle({ z }: { z: AwardZeile }) {
  const j = z.jetzt;
  if (j.gebucht) return <AwardSymbol art={z.art} stufe={j.gebucht as 1 | 2 | 3} />;
  if (j.art !== "rang" || j.rang == null) return nix;
  return <span className={`spa-jetzt${j.rang > 10 ? " is-fern" : ""}`}>{j.rang}.</span>;
}

function Gewonnen({ z }: { z: AwardZeile }) {
  const g = z.gewonnen;
  if (z.art === "medaille") return <MedaillenZahlen gold={g.gold} silber={g.silber} bronze={g.bronze} />;
  if (g.gesamt === 0) return nix;
  return (
    <span className="spa-mz">
      <span>
        {z.art === "stern" ? <SternZeichen /> : z.art === "krone" ? <KroneZeichen /> : <PokalZeichen />}
        {g.gesamt}
      </span>
    </span>
  );
}

export type Sortierung = { k: AwardsSortSchluessel | null; umgekehrt: boolean };

export function AwardTabelle({
  kontext,
  zusammenfassung,
  gameState,
}: {
  kontext: AwardsHoverKontext;
  zusammenfassung: AwardsZusammenfassung;
  gameState: GameState | null;
}) {
  const m = kontext.modell;
  const [sortierung, setSortierung] = useState<Sortierung>({ k: null, umgekehrt: false });
  const [versatz, setVersatz] = useState(0);
  const sortiere = (k: AwardsSortSchluessel | null) => setSortierung((s) => ({ k, umgekehrt: k != null && s.k === k ? !s.umgekehrt : false }));

  // Mit Laufbahn (vergangene oder gebuchte Saisons) wie im Mockup; in der ersten Saison traegt der Zwischenstand die Seite.
  const mitLaufbahn = m.saisons.length > 0 || m.gebucht;
  const maxVersatz = Math.max(0, m.saisons.length - SAISONS_IM_BILD);
  const v = Math.min(versatz, maxVersatz);
  const ende = m.saisons.length - v;
  const von = Math.max(0, ende - SAISONS_IM_BILD);
  const sichtbar = m.saisons.slice(von, ende);
  const breiten = mitLaufbahn
    ? [11.5, ...sichtbar.map(() => 2.55), 2.55, 0.5, 5.6, 6.4, 0.5, 3.4, 5.6, 6.2, 11.5]
    : [13, 4.5, 8, 16, 7.5, 16];
  const stand = `Saison ${m.aktuell.nummer} · ${m.gebucht ? "vergeben" : `Zwischenstand nach ${m.gespielteSpieltage} Spieltagen`}${m.vergabeAktiv ? "" : " · ohne Vergabe"}`;

  const kopf = (k: AwardsSortSchluessel | null, text: string, klasse = "") => (
    <button
      type="button"
      key={k ?? "name"}
      className={[klasse, sortierung.k === k && k != null ? `is-sort${sortierung.umgekehrt ? " is-hoch" : ""}` : ""].filter(Boolean).join(" ") || undefined}
      onClick={() => sortiere(k)}
      data-testid={`awards-sort-${k ?? "name"}`}
    >
      {text}
    </button>
  );

  const zeile = (z: AwardZeile) => (
    <div className="spa-z" key={z.id} data-testid={`award-zeile-${z.id}`}>
      <Tip
        className="spa-zelle li spa-aw"
        inhalt={{
          titel: z.label,
          zeilen: [
            { name: "Gemessen wird", wert: z.misst },
            { name: "Vergeben an", wert: z.art === "stern" ? "sechs je Farbe, drei Teams" : z.art === "medaille" ? "Platz 1 bis 3" : "nur den Ersten" },
          ],
        }}
      >
        <span className="spa-kurz">{z.label}</span>
      </Tip>
      {mitLaufbahn ? (
        <>
          {sichtbar.map((s, i) => {
            const c = z.zellen[von + i]!;
            return (
              <Tip key={s.seasonId} className="spa-zelle mi" inhalt={tipZelle(z, s, c)} testId={`award-${z.id}-s${s.nummer}`}>
                <ZelleInhalt z={z} c={c} />
              </Tip>
            );
          })}
          <Tip className="spa-zelle mi spa-lauf" inhalt={tipJetzt(kontext, z)}>
            <JetztZelle z={z} />
          </Tip>
          <span className="spa-lk" />
          <span className="spa-zelle mi">
            <Gewonnen z={z} />
          </span>
          <span className="spa-zelle">
            {z.best ? (
              <>
                <b>{z.best.text}</b>
                <small>{z.best.saison}</small>
              </>
            ) : (
              nix
            )}
          </span>
          <span className="spa-lk" />
        </>
      ) : null}
      <Tip className="spa-zelle spa-lauf" inhalt={tipJetzt(kontext, z)} testId={`award-${z.id}-jetzt`}>
        {z.jetzt.rang != null ? <RangKaestchen rang={z.jetzt.rang} feld={z.gruppe === "team" ? gameState?.teams.length ?? 0 : m.feld} /> : nix}
      </Tip>
      <span className="spa-zelle spa-lauf">{z.jetzt.wertText ? <b>{z.jetzt.wertText.replace(z.einheit, "") || z.jetzt.wertText}</b> : nix}</span>
      {mitLaufbahn ? null : (
        <Tip className="spa-zelle li spa-lauf" inhalt={tipJetzt(kontext, z)}>
          <Bahn z={z} />
        </Tip>
      )}
      <Tip className="spa-zelle spa-lauf" inhalt={tipJetzt(kontext, z)}>
        <Abstand z={z} />
      </Tip>
      <Tip className="spa-zelle li spa-lauf" inhalt={tipJetzt(kontext, z)}>
        <span className="spa-fuehrt">
          {z.jetzt.art === "rang" && z.jetzt.fuehrt ? (
            <>
              <b>{z.jetzt.fuehrt.name}</b> {z.jetzt.fuehrt.wertText?.replace(z.einheit, "") ?? ""}
            </>
          ) : (
            z.jetzt.grund ?? ""
          )}
        </span>
      </Tip>
    </div>
  );

  const sortiert = sortierung.k ? sortiereAwardZeilen(m.zeilen, sortierung.k, sortierung.umgekehrt) : null;
  const drin = m.zeilen.filter((z) => z.jetzt.drin);

  return (
    <section className="spa-tafel spa-gross" data-testid="awards-tabelle">
      <header>
        <h2>Award für Award</h2>
        <small>{mitLaufbahn ? "Medaille = Platz 1 bis 3 · Zahl = Rang ohne Award" : "Vergeben wird am Saisonende"}</small>
        <span className="wk-schild spa-schild">Beide Ligen · {m.feld.toLocaleString("de-DE")} Spieler</span>
      </header>
      <div
        className={`spa-st${mitLaufbahn ? "" : " spa-st--erste"}`}
        style={{ gridTemplateColumns: breiten.map((b) => `minmax(0, ${b}fr)`).join(" ") }}
      >
        <div className="spa-gr">
          <span className="is-leer" />
          {mitLaufbahn ? (
            <>
              <span style={{ gridColumn: `span ${sichtbar.length + 1}` }}>
                {maxVersatz > 0 ? (
                  <button type="button" aria-label="Ältere Saisons" title="Ältere Saisons" disabled={v >= maxVersatz} onClick={() => setVersatz(v + 1)} data-testid="awards-aelter">‹</button>
                ) : null}
                {sichtbar.length > 1 ? "Saison für Saison" : "Saison"}
                {maxVersatz > 0 ? (
                  <button type="button" aria-label="Neuere Saisons" title="Neuere Saisons" disabled={v <= 0} onClick={() => setVersatz(v - 1)} data-testid="awards-neuer">›</button>
                ) : null}
              </span>
              <span className="is-leer" />
              <span style={{ gridColumn: "span 2" }}>Laufbahn</span>
              <span className="is-leer" />
              <span style={{ gridColumn: "span 4" }}>{stand}</span>
            </>
          ) : (
            <span style={{ gridColumn: "span 5" }}>{stand}</span>
          )}
        </div>
        <div className="spa-kp">
          {kopf(null, "Award", "li")}
          {mitLaufbahn ? (
            <>
              {sichtbar.map((s) => (
                <Tip key={s.seasonId} className="spa-sn" inhalt={tipSaison(kontext, s, false)}>
                  <TeamZeichen gameState={gameState} saison={s} />
                  {s.kurz}
                </Tip>
              ))}
              <Tip className="spa-sn is-lauf" inhalt={tipSaison(kontext, m.aktuell, !m.gebucht)}>
                <TeamZeichen gameState={gameState} saison={m.aktuell} />
                {m.aktuell.kurz}
              </Tip>
              <span className="spa-lk" />
              {kopf("gewonnen", "Gewonnen", "mi")}
              {kopf("best", "Bestwert")}
              <span className="spa-lk" />
            </>
          ) : null}
          {kopf("rang", "Rang")}
          {kopf("wert", "Wert")}
          {mitLaufbahn ? null : <span className="spa-leg-kopf">Stand bis Platz 3 und Platz 1</span>}
          {kopf("fehlt", "bis Platz 3")}
          {kopf("fuehrt", "Es führt", "li")}
        </div>
        {sortiert
          ? sortiert.map(zeile)
          : (["liga", "rueckblick", "team"] as const).flatMap((g) => [
              <div className="spa-z spa-grp" key={g}>
                <span>{GRUPPEN_NAME[g]}</span>
              </div>,
              ...m.zeilen.filter((z) => z.gruppe === g).map(zeile),
            ])}
        <div className="spa-z is-summe" data-testid="awards-summe">
          <span className="spa-zelle li">{mitLaufbahn ? "Auszeichnungen je Saison" : "Gerade drin"}</span>
          {mitLaufbahn ? (
            <>
              {sichtbar.map((s) => {
                const eintraege = zusammenfassung.jeSaison.find((x) => x.kurz === s.kurz)?.eintraege ?? [];
                return (
                  <Tip
                    key={s.seasonId}
                    className="spa-zelle mi"
                    inhalt={{
                      titel: `Saison ${s.nummer}: ${eintraege.length} ${eintraege.length === 1 ? "Auszeichnung" : "Auszeichnungen"}`,
                      zeilen: eintraege.map((e) => ({ name: e.label, wert: e.art === "medaille" ? STUFEN_WORT[e.stufe] : e.art === "stern" ? "im Team" : "Sieger" })),
                    }}
                  >
                    {eintraege.length ? eintraege.length : nix}
                  </Tip>
                );
              })}
              <Tip
                className="spa-zelle mi spa-lauf"
                inhalt={{ titel: `Saison ${m.aktuell.nummer}: ${drin.length} mal drin`, zeilen: drin.map((z) => ({ name: z.label, wert: `${z.jetzt.rang}.` })) }}
              >
                {drin.length || nix}
              </Tip>
              <span className="spa-lk" />
              <span className="spa-zelle mi">
                <MedaillenZahlen gold={zusammenfassung.liga.gold} silber={zusammenfassung.liga.silber} bronze={zusammenfassung.liga.bronze} />
              </span>
              <span className="spa-zelle" />
              <span className="spa-lk" />
              <span className="spa-zelle" />
              <span className="spa-zelle" />
              <span className="spa-zelle" />
              <span className="spa-zelle" />
            </>
          ) : (
            <>
              <span className="spa-zelle">{drin.length || nix}</span>
              <span className="spa-zelle" />
              <span className="spa-zelle" />
              <span className="spa-zelle" />
              <span className="spa-zelle li">
                <span className="spa-fuehrt">{drin.map((z) => z.label).join(", ")}</span>
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
