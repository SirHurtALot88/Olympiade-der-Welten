"use client";

import { useMemo, useState } from "react";

import "./netz-zeichnung.css";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import {
  NETZ_GRUPPEN,
  baueNetzFelder,
  eckenPunkt,
  NETZ_DISZIPLIN_IDS,
  eckWert,
  gruppenWert,
  netzPunkte,
  nebelBereichText,
  randStuecke,
  type NetzGruppe,
  type NetzGruppeId,
  type Punkt,
} from "@/lib/foundation/disziplin-netz-modell";
import { spanneMitte, type Spanne } from "@/lib/scouting/scout-spanne";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { maxEignungJeDisziplin } from "@/lib/foundation/disziplin-max-potenzial";
import { medianWert } from "@/lib/foundation/spielerprofil-start-modell";
import { stufe7GrenzenAusFeld, stufeFuer, type StufenSkala } from "@/lib/foundation/stufen-farbe";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { zahl } from "../bausteine";
import type { StartFelder } from "./start-felder";

/**
 * DISZIPLIN-NETZ (Chris, 20.12.: „bau das so“, Mockup „Im Profil“): zweite Ansicht der Kachel „Disziplinen“ neben den Balken.
 * Acht Ecken im Uhrzeigersinn, der Eckwert ist der Schnitt der Disziplinen der Gruppe (`lib/foundation/disziplin-netz-modell.ts`).
 * REINE ANZEIGE. Kästchen folgen dem Farbkonzept (`WertKaestchen`), die Bereichsfarbe steht nur als Streifen und Rand.
 * Nebel: statt der Linie ein Band, die Ecken rechnen aus den schon verdeckten Untergrenzen der Disziplinen (nie aus den wahren Werten).
 */

const BREITE = 393;
/** Zeichenfläche = Körper der Kachel bei 1920x1080 in px (Mockup: 656 x 262 abzüglich Rand); alles skaliert mit dem Seitenmaß. */
const HOEHE = 262;
const MITTE: Punkt = [BREITE / 2, HOEHE / 2];
const RADIUS = 86;
const ECK_ABSTAND = 13;
const BALKEN_MAX = 90;
export const BEREICH_FARBE: Record<AchseId, string> = {
  pow: "var(--bereich-pow)",
  spe: "var(--bereich-spe)",
  men: "var(--bereich-men)",
  soc: "var(--bereich-soc)",
};

export type NetzAnsicht = "balken" | "netz";

/* ------------------------------------------------------------------ Spielerdaten des Netzes */

export type Seite = {
  id: string;
  name: string;
  /** Eignungswert je Disziplin (wahr; im Nebel wird nur die Untergrenze benutzt). */
  werte: Map<string, number | null>;
  /** 0 = exakt, sonst Breite der Nebel-Bereiche. */
  breite: 0 | 5 | 10;
  /** Scouting-Spannen je Disziplin; dann gelten diese statt `werte` und `breite`. */
  spannen?: Record<string, Spanne> | null;
};

export type Ecke = {
  gruppe: NetzGruppe;
  index: number;
  /** Eckwert: exakt, im Nebel die Untergrenze. */
  wert: number | null;
  /** Nur im Nebel: Breite des Bandes (bei Spannen beliebig). */
  breite: number;
  /** Scouting-Spanne: Kästchen nach der Mitte gefärbt. */
  mitteFarbe?: boolean;
};

/** Die acht Ecken eines Spielers aus seinen Disziplinwerten (Nebel: Untergrenzen, nie die wahren Werte). */
export function eckenFuer(seite: Pick<Seite, "werte" | "breite" | "spannen">): Ecke[] {
  const spannen = seite.spannen;
  return NETZ_GRUPPEN.map((gruppe, index) => {
    if (!spannen) return { gruppe, index, wert: eckWert(gruppe, (id) => seite.werte.get(id), seite.breite), breite: seite.breite };
    // Scouting-Spannen: die Ecke reicht vom Schnitt der Untergrenzen bis zum Schnitt der Obergrenzen.
    const von = gruppenWert(gruppe, (id) => spannen[id]?.von);
    const bis = gruppenWert(gruppe, (id) => spannen[id]?.bis);
    const weite = von != null && bis != null ? Math.round(bis) - Math.round(von) : 0;
    return { gruppe, index, wert: von == null ? null : Math.round(von), breite: weite > 0 ? weite + 1 : 0, mitteFarbe: true };
  });
}

/** Seite eines Spielers aus seinen Profildaten (Sichtbarkeit wie im Profil: im Nebel nur die dort bekannten Disziplinen). */
export function seiteAusProfil(data: PlayerDetailDrawerData, modell: Pick<SpielerprofilModell, "nebel" | "nebelBreite">): Seite {
  return {
    id: data.playerId,
    name: data.name,
    werte: new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.value] as const)),
    breite: modell.nebel && modell.nebelBreite > 0 ? (modell.nebelBreite as 5 | 10) : 0,
    spannen: data.scoutSpannen?.disziplinen ?? null,
  };
}

/** Bezugsdaten für Farben und Bereichsstreifen: Felder der gewählten Skala, Mitte der Liga, Bereich je Disziplin. */
export type NetzReferenz = {
  /** Achse (Bereich) je Disziplin, aus der Kategorie der Disziplin. */
  achseVon: (disziplinId: string) => AchseId;
  feldVon: (gruppe: NetzGruppeId) => number[] | undefined;
  mitteVon: (gruppe: NetzGruppeId) => number | null;
};

export type NetzDaten = NetzReferenz & {
  a: Seite;
  ecken: Ecke[];
  /** Eckwerte beim maximalen Potenzial (alle Obergrenzen erreicht); nur bei voll gescoutetem Spieler (Chris, 21.12.), sonst `null`. */
  maxWerte: Array<number | null> | null;
  /** Vergleichsspieler (Wahl oben im Profil); gesetzt, entfällt die Linie des maximalen Potenzials. */
  b: Seite | null;
  /** Stärkste Ecke des Spielers (Standardwahl). */
  staerksteEcke: NetzGruppeId;
};

export function useNetzReferenz(data: PlayerDetailDrawerData, modell: SpielerprofilModell, felder: StartFelder, aktiv: boolean): NetzReferenz | null {
  const kontext = useFoundationStateOptional();
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const gameState = modell.gameState;
  const bezugTeamId = data.teamId ?? betrachterTeamId;
  const netzFelder = useMemo(() => (aktiv && gameState ? baueNetzFelder(gameState, bezugTeamId) : null), [aktiv, gameState, bezugTeamId]);
  return useMemo(() => {
    if (!aktiv) return null;
    // Im Nebel kennt `data.disciplineValues` nur die stärksten Disziplinen: Namen und Bereich kommen aus dem Spielstand.
    const achsen = new Map<string, AchseId>([
      ...(gameState?.disciplines ?? []).map((d) => [d.id, achseVonKategorie(d.category)] as const),
      ...data.disciplineValues.map((zeile) => [zeile.id, achseVonKategorie(zeile.category)] as const),
    ]);
    const feldAuswahl = netzFelder?.liga;
    return {
      achseVon: (id) => achsen.get(id) ?? "pow",
      feldVon: (g) => feldAuswahl?.get(g),
      mitteVon: (g) => medianWert(netzFelder?.liga.get(g) ?? []),
    };
  }, [aktiv, data.disciplineValues, gameState, netzFelder]);
}

export function useNetzDaten(
  data: PlayerDetailDrawerData,
  modell: SpielerprofilModell,
  felder: StartFelder,
  aktiv: boolean,
  gegnerSeite: Seite | null = null,
): NetzDaten | null {
  const referenz = useNetzReferenz(data, modell, felder, aktiv);
  const gameState = modell.gameState;
  const maxJeDisziplin = useMemo(
    () => (aktiv && gameState && !modell.nebel && !gegnerSeite ? maxEignungJeDisziplin(gameState, data.playerId, data.attributeCeilingPreview ?? []) : null),
    [aktiv, gameState, modell.nebel, gegnerSeite, data.playerId, data.attributeCeilingPreview],
  );
  return useMemo(() => {
    if (!aktiv || !referenz) return null;
    const a = seiteAusProfil(data, modell);
    const ecken = eckenFuer(a);
    const staerkste = ecken.reduce((beste, e) => ((e.wert ?? -1) > (beste.wert ?? -1) ? e : beste), ecken[0]!);
    const maxWerte = maxJeDisziplin ? NETZ_GRUPPEN.map((gruppe) => eckWert(gruppe, (id) => maxJeDisziplin.get(id), 0)) : null;
    return { ...referenz, a, ecken, staerksteEcke: staerkste.gruppe.id, maxWerte, b: gegnerSeite };
  }, [aktiv, referenz, data, modell, maxJeDisziplin, gegnerSeite]);
}

/* ------------------------------------------------------------------ Kästchen einer Ecke */

export function EckKaestchen({
  wert,
  breite,
  feld,
  felder,
  klasse,
  mitteFarbe = false,
  ohneHover = false,
}: {
  /** Scouting-Spanne: gefärbt nach der Mitte statt nach der Untergrenze. */
  mitteFarbe?: boolean;
  wert: number | null;
  breite: number;
  feld: readonly number[] | undefined;
  felder: { skala: StufenSkala; feldName: string };
  klasse?: string;
  /** Der Aufrufer legt selbst eine Hover-Karte um das Kästchen. */
  ohneHover?: boolean;
}) {
  if (wert == null) return <span className={`wk wk-leer${klasse ? ` ${klasse}` : ""}`}>{breite > 0 ? "?" : "—"}</span>;
  if (breite > 0) {
    return (
      <WertKaestchen
        wert={mitteFarbe ? wert + (breite - 1) / 2 : wert}
        skala={felder.skala}
        grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
        feldName={felder.feldName}
        nebel
        ohneHover={ohneHover}
        className={klasse}
        text={nebelBereichText(wert, breite)}
      />
    );
  }
  return <WertKaestchen wert={wert} skala={felder.skala} feld={feld} feldName={felder.feldName} ohneHover={ohneHover} className={klasse} text={zahl(wert, 0)} />;
}

/* ------------------------------------------------------------------ Die Zeichnung (Profil und Spieler-Vergleich) */

/** Zeichenfläche und Radius des Netzes: Profil und Vergleich rechnen mit denselben Maßen. */
export const NETZ_FLAECHE = { breite: BREITE, hoehe: HOEHE, mitte: MITTE, radius: RADIUS, eckAbstand: ECK_ABSTAND } as const;

export type NetzForm = {
  ecken: Ecke[];
  /** Unsicher (Nebel oder Scouting-Spanne): breites Band statt Linie. */
  alsBand: boolean;
};

/** Band von der Untergrenze zur Obergrenze. Unbekannte Ecke: über die ganze Länge (nichts bekannt), nie auf null gezogen. */
function bandPfad(ecken: Ecke[]): string {
  const pfad = (werte: ReadonlyArray<number>) => `M${netzPunkte(werte, RADIUS, MITTE).split(" ").join("L")}Z`;
  const unten = ecken.map((e) => e.wert ?? 0);
  const oben = ecken.map((e) => (e.wert == null ? 100 : Math.min(100, e.wert + e.breite)));
  return `${pfad(oben)} ${pfad(unten)}`;
}

/** Der Inhalt des Netz-SVG: Ringe, Achsen, farbige Randstücke, der Spieler und höchstens EIN zweites Netz darüber. */
export function NetzZeichnung({
  achseVon,
  ecken,
  alsBand,
  gegner = null,
  mittel = null,
  max = null,
  aktivId = null,
}: NetzForm & {
  achseVon: (disziplinId: string) => AchseId;
  /** Zweiter Spieler, violett gestrichelt darübergelegt. */
  gegner?: NetzForm | null;
  mittel?: ReadonlyArray<number | null> | null;
  max?: ReadonlyArray<number | null> | null;
  aktivId?: NetzGruppeId | null;
}) {
  const ringe = [20, 40, 60, 80, 100];
  return (
    <>
      {ecken.map((e) => {
        const V = eckenPunkt(e.index, RADIUS, MITTE);
        const Mp = mitteZwischen(eckenPunkt((e.index + 7) % 8, RADIUS, MITTE), V);
        const Mn = mitteZwischen(V, eckenPunkt((e.index + 1) % 8, RADIUS, MITTE));
        const punkte = [MITTE, Mp, V, Mn].map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
        return <polygon key={e.gruppe.id} points={punkte} className="sps-nz__keil" fillOpacity={aktivId === e.gruppe.id ? 0.1 : 0} />;
      })}
      {ringe.map((r) => (
        <polygon key={r} points={netzPunkte(Array(8).fill(r), RADIUS, MITTE)} className="sps-nz__ring" strokeOpacity={r === 100 ? 0.75 : 0.28} />
      ))}
      {ecken.map((e) => {
        const p = eckenPunkt(e.index, RADIUS, MITTE);
        return <line key={e.gruppe.id} x1={MITTE[0]} y1={MITTE[1]} x2={p[0]} y2={p[1]} className="sps-nz__achse" />;
      })}
      {ecken.map((e) =>
        randStuecke(e.index, e.gruppe.disziplinen.length, RADIUS + 8, MITTE).map((s, j) => (
          <polyline
            key={`${e.gruppe.id}-${j}`}
            points={s.punkte}
            className="sps-nz__rand"
            style={{ stroke: BEREICH_FARBE[achseVon(e.gruppe.disziplinen[j]!)] }}
          />
        )),
      )}
      {mittel ? <polygon points={netzPunkte(mittel, RADIUS, MITTE)} className="sps-nz__mitte" /> : null}
      {alsBand ? <path d={bandPfad(ecken)} className="sps-nz__band" fillRule="evenodd" data-testid="spielerprofil-netz-band" /> : null}
      {max ? <polygon points={netzPunkte(max, RADIUS, MITTE)} className="sps-nz__linie-max" data-testid="spielerprofil-netz-max" /> : null}
      {gegner ? (
        gegner.alsBand ? (
          <path d={bandPfad(gegner.ecken)} className="sps-nz__band-b" fillRule="evenodd" data-testid="spielerprofil-netz-gegner" />
        ) : (
          <polygon points={netzPunkte(gegner.ecken.map((e) => e.wert), RADIUS, MITTE)} className="sps-nz__linie-b" data-testid="spielerprofil-netz-gegner" />
        )
      ) : null}
      {!alsBand ? <polygon points={netzPunkte(ecken.map((e) => e.wert), RADIUS, MITTE)} className="sps-nz__linie-a" /> : null}
      {!alsBand
        ? ecken.map((e) => {
            if (e.wert == null) return null;
            const p = eckenPunkt(e.index, (RADIUS * Math.min(100, e.wert)) / 100, MITTE);
            return <circle key={e.gruppe.id} cx={p[0]} cy={p[1]} r={4.5} className="sps-nz__punkt" />;
          })
        : null}
    </>
  );
}

/* ------------------------------------------------------------------ Das Netz */

function NetzBild({
  daten,
  felder,
  aktivId,
  setHover,
  setFest,
  nebel,
  modellLigaName,
}: {
  daten: NetzDaten;
  felder: StartFelder;
  modellLigaName: string;
  aktivId: NetzGruppeId;
  setHover: (id: NetzGruppeId | null) => void;
  setFest: (id: NetzGruppeId) => void;
  nebel: boolean;
}) {
  const { ecken, a } = daten;
  const mittel = daten.ecken.map((e) => daten.mitteVon(e.gruppe.id));
  const hatMittel = !nebel && mittel.every((m) => m != null);
  const seiteVon = (i: number) => (i === 0 ? "o" : i === 4 ? "u" : i < 4 ? "r" : "l");
  return (
    <div className="sps-nz__netz" data-testid="spielerprofil-netz-bild">
      <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} className="sps-nz__svg" role="img" aria-label={`Netz mit acht Ecken für ${a.name}`}>
        <NetzZeichnung
          achseVon={daten.achseVon}
          ecken={ecken}
          alsBand={nebel}
          gegner={daten.b ? { ecken: eckenFuer(daten.b), alsBand: false } : null}
          mittel={hatMittel ? mittel : null}
          max={!nebel ? daten.maxWerte : null}
          aktivId={aktivId}
        />
      </svg>
      {hatMittel || daten.maxWerte || daten.b ? (
        <span className="sps-nz__legende">
          {hatMittel ? (
            <span>
              <u aria-hidden /> Mitte {modellLigaName}
            </span>
          ) : null}
          {daten.maxWerte ? (
            <span className="is-max" title="Eignung, wenn jedes Attribut seine Obergrenze erreicht (nur beim voll gescouteten Spieler)">
              <u aria-hidden /> Maximales Potenzial
            </span>
          ) : null}
          {daten.b ? (
            <span className="is-b">
              <u aria-hidden /> {daten.b.name}
            </span>
          ) : null}
        </span>
      ) : null}
      {ecken.map((e) => {
        const L = eckenPunkt(e.index, RADIUS + ECK_ABSTAND, MITTE);
        const seite = seiteVon(e.index);
        const feld = daten.feldVon(e.gruppe.id);
        return (
          <button
            key={e.gruppe.id}
            type="button"
            className={`sps-nz__ecke is-${seite}${e.index % 2 === 1 ? ` is-schraeg-${e.index === 1 || e.index === 7 ? "o" : "u"}` : ""}${aktivId === e.gruppe.id ? " is-aktiv" : ""}`}
            style={{ left: `${(L[0] / BREITE) * 100}%`, top: `${(L[1] / HOEHE) * 100}%` }}
            data-testid={`netz-ecke-${e.gruppe.id}`}
            aria-label={`${e.gruppe.name}: ${e.wert == null ? "kein Wert" : e.breite > 0 ? nebelBereichText(e.wert, e.breite) : zahl(e.wert, 0)}`}
            aria-pressed={aktivId === e.gruppe.id}
            onMouseEnter={() => setHover(e.gruppe.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(e.gruppe.id)}
            onBlur={() => setHover(null)}
            onClick={() => setFest(e.gruppe.id)}
          >
            <span className="sps-nz__eckname">
              <b>{e.gruppe.name}</b>
              <span className="sps-nz__streifen" aria-hidden>
                {e.gruppe.disziplinen.map((id) => (
                  <i key={id} style={{ background: BEREICH_FARBE[daten.achseVon(id)] }} />
                ))}
              </span>
            </span>
            <span className="sps-nz__eckwerte">
              <EckKaestchen wert={e.wert} breite={e.breite} mitteFarbe={e.mitteFarbe} feld={feld} felder={felder} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function mitteZwischen(p: Punkt, q: Punkt): Punkt {
  return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
}

/* ------------------------------------------------------------------ Disziplinen der gewählten Ecke */

function EckenBalken({
  daten,
  data,
  modell,
  felder,
  aktivId,
  onOpenDisziplin,
}: {
  daten: NetzDaten;
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  felder: StartFelder;
  aktivId: NetzGruppeId;
  onOpenDisziplin: (id: string) => void;
}) {
  const ecke = daten.ecken.find((e) => e.gruppe.id === aktivId) ?? daten.ecken[0]!;
  const { a } = daten;
  const nebel = a.breite > 0;
  const ligaName = modell.liga?.name ?? "Liga";
  const gameState = modell.gameState;
  const zeilen = ecke.gruppe.disziplinen.map((id) => {
    const zeile = data.disciplineValues.find((z) => z.id === id);
    if (zeile) return zeile;
    // Im Nebel unbekannt: Spalte bleibt stehen, ohne Wert (nichts erfinden).
    return { id, label: gameState?.disciplines.find((d) => d.id === id)?.name ?? id, value: null, seasonAppearances: null } as const;
  });
  const mitteEcke = daten.mitteVon(ecke.gruppe.id);
  const text = (w: number | null, breite: number) => (w == null ? "—" : breite > 0 ? nebelBereichText(w, breite) : zahl(w, 0));
  const unter = nebel
    ? `nur grob bekannt${mitteEcke != null ? ` · Mitte ${ligaName}: ${zahl(mitteEcke, 0)}` : ""}`
    : `Schnitt ${text(ecke.wert, 0)}${mitteEcke != null ? ` · Mitte ${ligaName}: ${zahl(mitteEcke, 0)}` : ""}`;
  return (
    <div className="sps-nz__fokus" data-testid="spielerprofil-netz-fokus" data-ecke={ecke.gruppe.id}>
      <div className="sps-nz__fkopf">
        <b>{ecke.gruppe.name}</b>
        <span className="sps-nz__streifen" aria-hidden>
          {ecke.gruppe.disziplinen.map((id) => (
            <i key={id} style={{ background: BEREICH_FARBE[daten.achseVon(id)] }} />
          ))}
        </span>
      </div>
      <div className="sps-nz__funter">{unter}</div>
      <div className="sps-nz__glieder">
        {zeilen.map((zeile) => {
          const feld = felder.disziplin(zeile.id);
          const wert = zeile.value;
          const spanne = a.spannen?.[zeile.id];
          const unten = spanne ? spanneMitte(spanne) : nebel && wert != null && a.breite > 0 ? Math.floor(wert / a.breite) * a.breite : wert;
          const erg = stufeFuer({ wert: unten, skala: felder.skala, grenzen: feld ? stufe7GrenzenAusFeld(feld) : null });
          const mitte = medianWert(modell.liga?.disziplinen.get(zeile.id) ?? []);
          const gepunktet = !nebel && (zeile.seasonAppearances ?? 0) > 0;
          const hoch = (w: number | null | undefined) => (w == null ? 0 : Math.min(100, Math.max(4, (w / BALKEN_MAX) * 100)));
          const rang = !nebel ? modell.raenge?.disziplinen.get(zeile.id)?.kaderRang : null;
          return (
            <div key={zeile.id} className="sps-nz__glied" data-disziplin={zeile.id}>
              <div className="sps-nz__stabraum">
                <button
                  type="button"
                  className={`sps-sa sps-nz__stab${erg ? ` wk-${erg.farbe}` : ""}`}
                  data-stufe={erg?.stufe ?? undefined}
                  title={`${zeile.label}${nebel || wert == null ? "" : ` ${zahl(wert, 1)}`}${mitte != null ? ` · Mitte ${ligaName} ${zahl(mitte, 0)}` : ""}${gepunktet ? " · schon gepunktet" : ""}`}
                  onClick={() => onOpenDisziplin(zeile.id)}
                >
                  <i style={{ height: `${hoch(unten)}%` }}>{gepunktet ? <b className="sps-punkt" /> : null}</i>
                </button>
                {mitte != null ? <u style={{ bottom: `${Math.min(100, (mitte / BALKEN_MAX) * 100)}%` }} /> : null}
              </div>
              <span className="sps-nz__zahlen">
                <EckKaestchen wert={spanne ? spanne.von : unten} mitteFarbe={Boolean(spanne)} breite={spanne ? (spanne.bis > spanne.von ? spanne.bis - spanne.von + 1 : 0) : nebel ? a.breite : 0} feld={feld} felder={felder} />
              </span>
              <span className="sps-nz__ik">
                <DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.35em" rand="0" />
              </span>
              <span className="sps-nz__dname">{zeile.label}</span>
              {rang != null ? <span className="sps-nz__dinfo">Nr. {rang} {modell.fremdesTeam ? `bei ${modell.fremdesTeam.kurz}` : "im Kader"}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Körper der Kachel */

export function NetzKoerper({
  daten,
  data,
  modell,
  felder,
  onOpenDisziplin,
}: {
  daten: NetzDaten;
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  felder: StartFelder;
  onOpenDisziplin: (id: string) => void;
}) {
  const [hover, setHover] = useState<NetzGruppeId | null>(null);
  const [fest, setFestWert] = useState<{ spieler: string; id: NetzGruppeId } | null>(null);
  // Immer eine Ecke gewählt (Standard die stärkste); beim Blättern zu einem anderen Spieler wieder die stärkste.
  const festId = fest && fest.spieler === data.playerId ? fest.id : daten.staerksteEcke;
  const aktivId = hover ?? festId;
  return (
    <div className="sps-nz" data-testid="spielerprofil-netz" data-nebel={daten.a.breite > 0 ? "ja" : "nein"}>
      <NetzBild
        daten={daten}
        felder={felder}
        aktivId={aktivId}
        setHover={setHover}
        setFest={(id) => setFestWert({ spieler: data.playerId, id })}
        nebel={daten.a.breite > 0}
        modellLigaName={modell.liga?.name ?? "Liga"}
      />
      <EckenBalken daten={daten} data={data} modell={modell} felder={felder} aktivId={aktivId} onOpenDisziplin={onOpenDisziplin} />
    </div>
  );
}
