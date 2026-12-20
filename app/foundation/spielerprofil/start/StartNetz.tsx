"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import {
  NETZ_GRUPPEN,
  baueNetzFelder,
  eckenPunkt,
  NETZ_DISZIPLIN_IDS,
  eignungVon,
  gruppenUntergrenzeNebel,
  gruppenWert,
  netzPunkte,
  nebelBereichText,
  randStuecke,
  type NetzGruppe,
  type NetzGruppeId,
  type Punkt,
} from "@/lib/foundation/disziplin-netz-modell";
import { DEBUG_FORCE_PLAYER_VISIBILITY } from "@/lib/foundation/debug-player-visibility";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { medianWert } from "@/lib/foundation/spielerprofil-start-modell";
import { stufe7GrenzenAusFeld, stufeFuer } from "@/lib/foundation/stufen-farbe";
import { getEffectiveRevealConfidence } from "@/lib/scouting/scouting-reveal-state";
import { leseZuletztAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";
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
const BEREICH_FARBE: Record<AchseId, string> = {
  pow: "var(--bereich-pow)",
  spe: "var(--bereich-spe)",
  men: "var(--bereich-men)",
  soc: "var(--bereich-soc)",
};

export type NetzAnsicht = "balken" | "netz";

/* ------------------------------------------------------------------ Spielerdaten der beiden Netze */

type Seite = {
  id: string;
  name: string;
  kurz: string;
  /** Eignungswert je Disziplin (wahr; im Nebel wird nur die Untergrenze benutzt). */
  werte: Map<string, number | null>;
  /** 0 = exakt, sonst Breite der Nebel-Bereiche. */
  breite: 0 | 5 | 10;
};

function kurzName(name: string): string {
  return name.length > 12 ? (name.split(" ")[0] ?? name) : name;
}

/** Zweiter Spieler: Sichtbarkeit wie im Profil (eigener Kader exakt, sonst Nebel nach Aufdeckung, `hatNebel`/`nebelBreite`). */
function gegnerSeite(
  modell: SpielerprofilModell,
  betrachterTeamId: string | null,
  gegnerId: string | null,
  ids: readonly string[],
): Seite | null {
  const gs = modell.gameState;
  if (!gs || !gegnerId) return null;
  const spieler = gs.players.find((p) => p.id === gegnerId);
  if (!spieler) return null;
  const eintrag = gs.rosters.find((r) => r.playerId === gegnerId);
  const eigen = Boolean(eintrag && betrachterTeamId && eintrag.teamId === betrachterTeamId);
  let breite: 0 | 5 | 10 = 0;
  // Entwickler-Schalter „alles exakt“ gilt wie im Profil (`resolveAttributeVisibility`), sonst säße der zweite Spieler im Nebel, der erste nicht.
  if (!eigen && betrachterTeamId && !DEBUG_FORCE_PLAYER_VISIBILITY) {
    const aufgedeckt = Math.round(getEffectiveRevealConfidence(gs, betrachterTeamId, gegnerId));
    if (aufgedeckt < 100) breite = aufgedeckt >= 40 ? 5 : 10;
  }
  return {
    id: gegnerId,
    name: spieler.name,
    kurz: kurzName(spieler.name),
    werte: new Map(ids.map((id) => [id, eignungVon(spieler, id)] as const)),
    breite,
  };
}

type Ecke = {
  gruppe: NetzGruppe;
  index: number;
  /** Eckwert: exakt, im Nebel die Untergrenze. */
  wert: number | null;
  /** Nur im Nebel: Breite des Bandes. */
  breite: 0 | 5 | 10;
  wertB: number | null;
  breiteB: 0 | 5 | 10;
};

function eckenFuer(a: Seite, b: Seite | null): Ecke[] {
  const eck = (s: Seite, g: NetzGruppe) =>
    s.breite > 0 ? gruppenUntergrenzeNebel(g, (id) => s.werte.get(id), s.breite) : gruppenWert(g, (id) => s.werte.get(id));
  return NETZ_GRUPPEN.map((gruppe, index) => ({
    gruppe,
    index,
    wert: eck(a, gruppe),
    breite: a.breite,
    wertB: b ? eck(b, gruppe) : null,
    breiteB: b ? b.breite : 0,
  }));
}

export type NetzDaten = {
  a: Seite;
  b: Seite | null;
  ecken: Ecke[];
  /** Achse (Bereich) je Disziplin, aus der Kategorie der Disziplin. */
  achseVon: (disziplinId: string) => AchseId;
  feldVon: (gruppe: NetzGruppeId) => number[] | undefined;
  mitteVon: (gruppe: NetzGruppeId) => number | null;
  /** Stärkste Ecke des Spielers (Standardwahl). */
  staerksteEcke: NetzGruppeId;
};

export function useNetzDaten(
  data: PlayerDetailDrawerData,
  modell: SpielerprofilModell,
  felder: StartFelder,
  aktiv: boolean,
  gegnerId: string | null,
): NetzDaten | null {
  const kontext = useFoundationStateOptional();
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const gameState = modell.gameState;
  const bezugTeamId = data.teamId ?? betrachterTeamId;
  const netzFelder = useMemo(() => (aktiv && gameState ? baueNetzFelder(gameState, bezugTeamId) : null), [aktiv, gameState, bezugTeamId]);
  return useMemo(() => {
    if (!aktiv) return null;
    // Im Nebel kennt `data.disciplineValues` nur die stärksten Disziplinen: Namen, Bereich und Gegner-Werte kommen aus dem Spielstand.
    const ids = NETZ_DISZIPLIN_IDS;
    const achsen = new Map<string, AchseId>([
      ...(gameState?.disciplines ?? []).map((d) => [d.id, achseVonKategorie(d.category)] as const),
      ...data.disciplineValues.map((zeile) => [zeile.id, achseVonKategorie(zeile.category)] as const),
    ]);
    const a: Seite = {
      id: data.playerId,
      name: data.name,
      kurz: kurzName(data.name),
      werte: new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.value] as const)),
      breite: modell.nebel && modell.nebelBreite > 0 ? (modell.nebelBreite as 5 | 10) : 0,
    };
    const b = gegnerId && gegnerId !== data.playerId ? gegnerSeite(modell, betrachterTeamId, gegnerId, ids) : null;
    const ecken = eckenFuer(a, b);
    const staerkste = ecken.reduce((beste, e) => ((e.wert ?? -1) > (beste.wert ?? -1) ? e : beste), ecken[0]!);
    const feldAuswahl = felder.skala === "absolut" ? netzFelder?.absolut : netzFelder?.liga;
    return {
      a,
      b,
      ecken,
      achseVon: (id) => achsen.get(id) ?? "pow",
      feldVon: (g) => feldAuswahl?.get(g),
      mitteVon: (g) => medianWert(netzFelder?.liga.get(g) ?? []),
      staerksteEcke: staerkste.gruppe.id,
    };
  }, [aktiv, data, modell, gameState, felder.skala, netzFelder, gegnerId, betrachterTeamId]);
}

/* ------------------------------------------------------------------ Kästchen einer Ecke */

function EckKaestchen({
  wert,
  breite,
  feld,
  felder,
  klasse,
}: {
  wert: number | null;
  breite: 0 | 5 | 10;
  feld: readonly number[] | undefined;
  felder: StartFelder;
  klasse?: string;
}) {
  if (wert == null) return <span className={`wk wk-leer${klasse ? ` ${klasse}` : ""}`}>{breite > 0 ? "?" : "—"}</span>;
  if (breite > 0) {
    return (
      <WertKaestchen
        wert={wert}
        skala={felder.skala}
        grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
        feldName={felder.feldName}
        nebel
        className={klasse}
        text={nebelBereichText(wert, breite)}
      />
    );
  }
  return <WertKaestchen wert={wert} skala={felder.skala} feld={feld} feldName={felder.feldName} className={klasse} text={zahl(wert, 0)} />;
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
  const { ecken, a, b } = daten;
  const werteA = ecken.map((e) => e.wert);
  const werteB = ecken.map((e) => e.wertB);
  const ringe = [20, 40, 60, 80, 100];
  const mittel = daten.ecken.map((e) => daten.mitteVon(e.gruppe.id));
  // Unbekannte Ecke im Nebel: das Band reicht über die ganze Länge (nichts bekannt), nie auf null gezogen.
  const bandUnten = ecken.map((e) => e.wert ?? 0);
  const bandOben = ecken.map((e) => (e.wert == null ? 100 : Math.min(100, e.wert + e.breite)));
  const hatMittel = !nebel && !b && mittel.every((m) => m != null);
  const pfad = (werte: ReadonlyArray<number | null>) => `M${netzPunkte(werte, RADIUS, MITTE).split(" ").join("L")}Z`;
  const seiteVon = (i: number) => (i === 0 ? "o" : i === 4 ? "u" : i < 4 ? "r" : "l");
  return (
    <div className="sps-nz__netz" data-testid="spielerprofil-netz-bild">
      <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} className="sps-nz__svg" role="img" aria-label={`Netz mit acht Ecken für ${a.name}`}>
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
              style={{ stroke: BEREICH_FARBE[daten.achseVon(e.gruppe.disziplinen[j]!)] }}
            />
          )),
        )}
        {hatMittel ? <polygon points={netzPunkte(mittel, RADIUS, MITTE)} className="sps-nz__mitte" /> : null}
        {nebel ? (
          <path
            d={`${pfad(bandOben)} ${pfad(bandUnten)}`}
            className="sps-nz__band"
            fillRule="evenodd"
            data-testid="spielerprofil-netz-band"
          />
        ) : null}
        {b ? <polygon points={netzPunkte(werteB, RADIUS, MITTE)} className="sps-nz__linie-b" /> : null}
        {!nebel ? <polygon points={netzPunkte(werteA, RADIUS, MITTE)} className={`sps-nz__linie-a${b ? " is-vergleich" : ""}`} /> : null}
        {!nebel
          ? ecken.map((e) => {
              if (e.wert == null) return null;
              const p = eckenPunkt(e.index, (RADIUS * Math.min(100, e.wert)) / 100, MITTE);
              return <circle key={e.gruppe.id} cx={p[0]} cy={p[1]} r={4.5} className="sps-nz__punkt" />;
            })
          : null}
      </svg>
      {hatMittel ? (
        <span className="sps-nz__legende">
          <u aria-hidden /> Mitte {modellLigaName}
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
            className={`sps-nz__ecke is-${seite}${aktivId === e.gruppe.id ? " is-aktiv" : ""}${b ? " is-vergleich" : ""}`}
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
              <EckKaestchen wert={e.wert} breite={e.breite} feld={feld} felder={felder} />
              {b ? <EckKaestchen wert={e.wertB} breite={e.breiteB} feld={feld} felder={felder} klasse="is-b" /> : null}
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
  const { a, b } = daten;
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
  const text = (w: number | null, breite: 0 | 5 | 10) => (w == null ? "—" : breite > 0 ? nebelBereichText(w, breite) : zahl(w, 0));
  const unter = nebel
    ? `nur grob bekannt${mitteEcke != null ? ` · Mitte ${ligaName}: ${zahl(mitteEcke, 0)}` : ""}`
    : b
      ? `${a.kurz} ${text(ecke.wert, 0)} · ${b.kurz} ${text(ecke.wertB, ecke.breiteB)}`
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
          const unten = nebel && wert != null && a.breite > 0 ? Math.floor(wert / a.breite) * a.breite : wert;
          const erg = stufeFuer({ wert: unten, skala: felder.skala, grenzen: feld ? stufe7GrenzenAusFeld(feld) : null });
          const mitte = medianWert(modell.liga?.disziplinen.get(zeile.id) ?? []);
          const gepunktet = !nebel && (zeile.seasonAppearances ?? 0) > 0;
          const hoch = (w: number | null | undefined) => (w == null ? 0 : Math.min(100, Math.max(4, (w / BALKEN_MAX) * 100)));
          const wertB = b?.werte.get(zeile.id) ?? null;
          const untenB = b && wertB != null && b.breite > 0 ? Math.floor(wertB / b.breite) * b.breite : wertB;
          const rang = !nebel && !b ? modell.raenge?.disziplinen.get(zeile.id)?.kaderRang : null;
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
                {b ? (
                  <span className="sps-nz__stab-b" aria-hidden>
                    <i style={{ height: `${hoch(untenB)}%` }} />
                  </span>
                ) : null}
                {mitte != null ? <u style={{ bottom: `${Math.min(100, (mitte / BALKEN_MAX) * 100)}%` }} /> : null}
              </div>
              <span className="sps-nz__zahlen">
                <EckKaestchen wert={unten} breite={nebel ? a.breite : 0} feld={feld} felder={felder} />
                {b ? <EckKaestchen wert={untenB} breite={b.breite} feld={feld} felder={felder} klasse="is-b" /> : null}
              </span>
              <span className="sps-nz__ik">
                <DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.35em" rand="0" />
              </span>
              <span className="sps-nz__dname">{zeile.label}</span>
              {rang != null ? <span className="sps-nz__dinfo">Nr. {rang} im Kader</span> : null}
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
    <div className="sps-nz" data-testid="spielerprofil-netz" data-nebel={daten.a.breite > 0 ? "ja" : "nein"} data-vergleich={daten.b ? "ja" : "nein"}>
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

/* ------------------------------------------------------------------ „Vergleichen“ im Kachelkopf */

type Wahlzeile = { id: string; name: string; unter: string; bild: string | null };

export function NetzVergleichsWahl({
  data,
  modell,
  gegnerId,
  setGegnerId,
  onOffen,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  gegnerId: string | null;
  setGegnerId: (id: string | null) => void;
  /** Meldet der Kachel, dass die Auswahl offen ist (Kachel darf dann nicht abschneiden). */
  onOffen: (offen: boolean) => void;
}) {
  const kontext = useFoundationStateOptional();
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const gameState = modell.gameState;
  const [offen, setOffen] = useState(false);
  const huelle = useRef<HTMLSpanElement | null>(null);
  const setze = (wert: boolean) => {
    setOffen(wert);
    onOffen(wert);
  };
  useEffect(() => {
    if (!offen) return;
    const beiKlick = (ereignis: MouseEvent) => {
      if (huelle.current && !huelle.current.contains(ereignis.target as Node)) {
        setOffen(false);
        onOffen(false);
      }
    };
    const beiTaste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape") {
        setOffen(false);
        onOffen(false);
      }
    };
    document.addEventListener("mousedown", beiKlick);
    document.addEventListener("keydown", beiTaste);
    return () => {
      document.removeEventListener("mousedown", beiKlick);
      document.removeEventListener("keydown", beiTaste);
    };
  }, [offen, onOffen]);

  const gruppen = useMemo(() => {
    if (!offen || !gameState) return [] as Array<{ titel: string; zeilen: Wahlzeile[] }>;
    const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
    const teamName = (spielerId: string) => {
      const eintrag = gameState.rosters.find((r) => r.playerId === spielerId);
      const team = eintrag ? gameState.teams.find((t) => t.teamId === eintrag.teamId) : null;
      return eintrag ? `${team?.name ?? "Team"}${eintrag.teamId === betrachterTeamId ? " · dein Team" : ""}` : "Vertragslos";
    };
    const zeile = (id: string): Wahlzeile | null => {
      const p = spielerVon.get(id);
      return p ? { id, name: p.name, unter: teamName(id), bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl ?? null, p.portraitPath ?? null) } : null;
    };
    const zuletzt = leseZuletztAngesehen(betrachterTeamId)
      .filter((id) => id !== data.playerId)
      .map(zeile)
      .filter((z): z is Wahlzeile => z != null)
      .slice(0, 4);
    const schonGenannt = new Set(zuletzt.map((z) => z.id));
    const karte = getCachedPlayerRatingContractMap(gameState);
    const kader = gameState.rosters
      .filter((r) => r.teamId === betrachterTeamId && r.playerId !== data.playerId && !schonGenannt.has(r.playerId))
      .map((r) => r.playerId)
      .sort((x, y) => (karte.get(y)?.ovrNormalized ?? 0) - (karte.get(x)?.ovrNormalized ?? 0))
      .map(zeile)
      .filter((z): z is Wahlzeile => z != null)
      .slice(0, 6);
    return [
      { titel: "Zuletzt angesehen", zeilen: zuletzt },
      { titel: "Aus deinem Kader", zeilen: kader },
    ].filter((g) => g.zeilen.length > 0);
  }, [offen, gameState, betrachterTeamId, data.playerId]);

  const gegnerName = gegnerId && gameState ? kurzName(gameState.players.find((p) => p.id === gegnerId)?.name ?? "") : "";
  if (!gameState) return null;
  return (
    <span className="sps-nz__wahl" ref={huelle}>
      {gegnerId && gegnerName ? (
        <>
          <button
            type="button"
            className="sps-nz__knopf is-b"
            onClick={() => setze(!offen)}
            aria-label="Anderen Spieler zum Vergleich wählen"
            data-testid="netz-gegner"
          >
            <u aria-hidden />
            {gegnerName}
          </button>
          <button
            type="button"
            className="sps-nz__knopf is-x"
            aria-label="Vergleich beenden"
            title="Vergleich beenden"
            data-testid="netz-vergleich-ende"
            onClick={() => {
              setGegnerId(null);
              setze(false);
            }}
          >
            ✕
          </button>
        </>
      ) : (
        <button type="button" className={`sps-nz__knopf${offen ? " is-an" : ""}`} onClick={() => setze(!offen)} data-testid="netz-vergleichen" aria-expanded={offen}>
          ⇄ Vergleichen
        </button>
      )}
      {offen ? (
        <div className="sps-nz__liste" role="listbox" aria-label="Spieler zum Vergleich" data-testid="netz-auswahl">
          {gruppen.length === 0 ? <span className="sps-nz__leer">Noch kein anderer Spieler zur Auswahl.</span> : null}
          {gruppen.map((gruppe) => (
            <div key={gruppe.titel} className="sps-nz__gruppe">
              <small>{gruppe.titel}</small>
              {gruppe.zeilen.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  role="option"
                  aria-selected={z.id === gegnerId}
                  className="sps-nz__zeile"
                  data-testid={`netz-gegner-${z.id}`}
                  onClick={() => {
                    setGegnerId(z.id);
                    setze(false);
                  }}
                >
                  {z.bild ? <img src={z.bild} alt="" /> : <span className="sps-nz__ohne" />}
                  <span>
                    <b>{z.name}</b>
                    <em>{z.unter}</em>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </span>
  );
}
