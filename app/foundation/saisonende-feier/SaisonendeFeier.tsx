"use client";

/**
 * SAISONENDE-FEIER, RUECKBLICK UND ERINNERUNGSFOTOS (29.11.). Vorlage: public/mockups/saisonende-feier-29-11.html,
 * Erklaerung docs/design/saisonende-feier-29-11.md, Bau und Abgleich docs/design/saisonende-feier-bau-29-11.md.
 *
 * Eine Komponente, drei Ansichten: Feier (Siegerehrung je Liga, Mannschaftsfoto), Rueckblick (Tabellen, Auszeichnungen, Auf- und Absteiger,
 * Medaillen, eigenes Team) und das Album der Erinnerungsfotos in der Historie. Keine zweite Seitenueberschrift: Dach, Reiter und Kennzahlen
 * stehen in einer schmalen Kopfzeile (Muster `.spm-kopf`).
 *
 * Mehrspieler: das Betrachter-Team ist `viewerTeamId` (= `activeManagerTeamId`), nie „das erste menschliche Team“. Die Siegerehrungen sind fuer
 * alle gleich; jedes menschliche Team hat sein eigenes Mannschaftsfoto, das eigene steht zuerst. Die „gesehen“-Marke gehoert dem Manager.
 */
import { saisonAnzeige } from "@/lib/season/season-label";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { FeierSzene, legendeZeilen } from "@/app/foundation/saisonende-feier/FeierSzene";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zaehleFiguren } from "@/lib/feier/erinnerungsfoto";
import {
  alleErinnerungsfotos,
  ermittleFeierAnsicht,
  feierVorstand,
  type FeierAnsicht,
  type RueckblickZeile,
  type SpielerAuszeichnung,
} from "@/lib/feier/feier-ansicht";
import { feierBesitzerFuerTeam, hatFeierGesehen } from "@/lib/feier/feier-gesehen";
import type { ErinnerungsFoto } from "@/lib/feier/feier-typen";
import { resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { ligaGroesseFuer } from "@/lib/season/league-split";
import { formkartenAbzugFuer, formkartenAbzugSatz } from "@/lib/season/formkarten-abzug-hinweis";
import { aufAbGrenzen, playoffPaarungenAusErgebnis } from "@/lib/season/auf-abstieg";
import { sortiereZeilen, type SortRichtung, type SortWert } from "@/lib/ui/tabellen-sortierung";

import "./saisonende-feier.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type SaisonendeFeierAnsicht = "feier" | "rueckblick" | "galerie";

export type SaisonendeFeierProps = {
  gameState: GameState;
  /** Welche Ansicht beim Oeffnen: die Feier (View `saisonFeier`) oder das Album (View `erinnerungsfotos`). */
  start: "feier" | "galerie";
  /** Team des Betrachters (`activeManagerTeamId`). */
  viewerTeamId: string | null;
  /** Welcher Reiter der Feier zuerst offen ist (Standard: die Feier selbst). */
  startReiter?: "feier" | "rueckblick";
  /** Foto, das im Album vorgewaehlt sein soll (Sprung aus der Feier). */
  fotoWunsch?: string | null;
  onOpenAlbum: (fotoId?: string) => void;
  onOpenFeier: () => void;
  onOpenTeam?: (teamId: string) => void;
  /** Meldet der Shell, dass dieser Manager die Feier der Saison gesehen hat (Schreibweg `/api/season/feier-gesehen`). */
  onFeierGesehen?: (teamId: string, seasonId: string) => void;
};

const de = (x: number | null | undefined, dez = 1) =>
  x == null || !Number.isFinite(x) ? "–" : x.toLocaleString("de-DE", { minimumFractionDigits: dez, maximumFractionDigits: dez });
const eur = (x: number | null | undefined) => (x == null ? "–" : `${de(x, 1)} C`);
/** Punktestände: Komma, ohne erzwungene Nachkommastelle („69“, „46,5“). */
const pkt = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? "–" : x.toLocaleString("de-DE", { maximumFractionDigits: 1 }));

const STUFE_FARBE = ["g0", "g1", "g2"] as const;

/** Ob ein Foto das Foto des Betrachters ist (sein Mannschaftsfoto). */
/** Startplatz; nach einem Ligawechsel mit der Liga davor („L2 1."). */
function startText(z: { startplatz: number | null; startLiga: number | null; liga: number | null }): string {
  if (z.startplatz == null) return "–";
  return z.startLiga != null && z.startLiga !== z.liga ? `L${z.startLiga} ${z.startplatz}.` : `${z.startplatz}.`;
}

function istEigenesFoto(f: ErinnerungsFoto, teamId: string | null): boolean {
  return f.art === "mannschaftsfoto" && f.gruppen[0]?.team === teamId;
}

/** Reihenfolge der Fotos einer Saison: Siegerehrung 1, Siegerehrung 2, eigenes Mannschaftsfoto, dann die anderen menschlichen Teams. */
function sortiereFotos(fotos: readonly ErinnerungsFoto[], teamId: string | null): ErinnerungsFoto[] {
  const rang = (f: ErinnerungsFoto) => (f.art === "siegerehrung" ? f.liga : istEigenesFoto(f, teamId) ? 3 : 4);
  return [...fotos].sort((a, b) => rang(a) - rang(b));
}

function fotoTitel(f: ErinnerungsFoto): string {
  const g = f.gruppen[0];
  return f.art === "siegerehrung" ? `Siegerehrung Liga ${f.liga}` : `Mannschaftsfoto ${g?.name ?? ""}`;
}

/** Eine Tabelle im Stil des Mockups: Kopf sortierbar, Zeilen auf einem Raster. */
type Spalte<T> = {
  k: string;
  t: ReactNode;
  w: string;
  r?: boolean;
  tip?: string;
  /** Standardrichtung beim ersten Klick (Rang und Namen aufsteigend, Zahlen absteigend). */
  std?: SortRichtung;
  wert?: (x: T) => SortWert;
  html: (x: T) => ReactNode;
};

function Tafel<T>({
  cols,
  rows,
  sort,
  onSort,
  klasse,
  max,
}: {
  cols: Array<Spalte<T>>;
  rows: T[];
  /** Nur die ersten `max` Zeilen NACH dem Sortieren zeigen (der Rest bleibt per Sortierung erreichbar). */
  max?: number;
  sort: { k: string; dir: SortRichtung };
  onSort: (k: string, std: SortRichtung) => void;
  klasse?: (x: T) => string;
}) {
  const akt = cols.find((c) => c.k === sort.k);
  const sortiert = akt?.wert ? sortiereZeilen(rows, { wert: akt.wert }, sort.dir) : rows;
  const sichtbar = max ? sortiert.slice(0, max) : sortiert;
  const raster = cols.map((c) => c.w).join(" ");
  return (
    <div className="sfe-tf" style={{ ["--sp" as string]: raster, ["--zeilen" as string]: Math.max(max ? Math.min(max, rows.length) : rows.length, 1) }} role="table">
      <div className="sfe-tz sfe-kopfz" role="row">
        {cols.map((c) => (
          <span key={c.k} className={c.r ? "sfe-r" : undefined} title={c.tip} role="columnheader">
            {c.wert ? (
              <button type="button" className={c.k === sort.k ? "sfe-so" : undefined} onClick={() => onSort(c.k, c.std ?? "ab")}>
                {c.t}
                {c.k === sort.k ? (sort.dir === "ab" ? " ▼" : " ▲") : ""}
              </button>
            ) : (
              c.t
            )}
          </span>
        ))}
      </div>
      {sichtbar.map((x, i) => (
        <div key={i} className={`sfe-tz ${klasse ? klasse(x) : ""}`} role="row">
          {cols.map((c) => (
            <span key={c.k} className={c.r ? "sfe-r" : undefined} role="cell">
              {c.html(x)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function useSortierung(start: { k: string; dir: SortRichtung }) {
  const [s, setS] = useState(start);
  const klick = useCallback((k: string, std: SortRichtung) => setS((alt) => (alt.k === k ? { k, dir: alt.dir === "auf" ? "ab" : "auf" } : { k, dir: std })), []);
  return [s, klick] as const;
}

export default function SaisonendeFeier(props: SaisonendeFeierProps) {
  const { gameState, start, viewerTeamId } = props;
  const feier = useMemo(() => ermittleFeierAnsicht(gameState), [gameState]);
  const alle = useMemo(() => alleErinnerungsfotos(gameState), [gameState]);

  const logoFuer = useMemo(() => {
    const teams = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
    return (teamId: string, code: string) => {
      const t = teams.get(teamId);
      // Das Banner zeigt das Wappen gross, deshalb die grosse Datei.
      return (t ? getTeamLogoModel(t, { variant: "full" }).src : null) ?? `/team-logos/${code}.jpg`;
    };
  }, [gameState.teams]);

  const [ansicht, setAnsicht] = useState<"feier" | "rueckblick">(props.startReiter ?? "feier");
  const galerie = start === "galerie";

  // Gesehen: sobald die Feier dieser Saison fuer diesen Manager sichtbar ist, merkt sich der Server das (einmal, idempotent).
  const gemeldet = useRef<string | null>(null);
  useEffect(() => {
    if (galerie || !feier || !viewerTeamId || !props.onFeierGesehen) return;
    const schluessel = `${viewerTeamId}|${feier.seasonId}`;
    if (gemeldet.current === schluessel) return;
    const besitzer = feierBesitzerFuerTeam(gameState, viewerTeamId);
    if (!besitzer || hatFeierGesehen(gameState, besitzer, feier.seasonId)) {
      gemeldet.current = schluessel;
      return;
    }
    gemeldet.current = schluessel;
    props.onFeierGesehen(viewerTeamId, feier.seasonId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galerie, feier?.seasonId, viewerTeamId]);

  const kopfReiter = (
    <nav className="sfe-reiter" aria-label="Ansicht" data-testid="feier-reiter">
      <button type="button" className={!galerie && ansicht === "feier" ? "sfe-an" : undefined} onClick={() => (galerie ? props.onOpenFeier() : setAnsicht("feier"))} data-testid="feier-reiter-feier">
        Feier
      </button>
      <button type="button" className={!galerie && ansicht === "rueckblick" ? "sfe-an" : undefined} onClick={() => { setAnsicht("rueckblick"); if (galerie) props.onOpenFeier(); }} data-testid="feier-reiter-rueckblick">
        Rückblick
      </button>
      <button type="button" className={galerie ? "sfe-an" : undefined} onClick={() => props.onOpenAlbum()} data-testid="feier-reiter-fotos">
        Erinnerungsfotos
      </button>
    </nav>
  );

  if (galerie) {
    return (
      <Album
        {...props}
        feier={feier}
        fotos={alle}
        logoFuer={logoFuer}
      />
    );
  }

  if (!feier) {
    return (
      <div className="bc sfe" data-testid="saisonende-feier" data-leer="1">
        <header className="sfe-kopf">
          <span className="sfe-dach">Saisonende › Feier</span>
          {kopfReiter}
        </header>
        <div className="sfe-koerper">
          <div className="sfe-seite" style={{ placeItems: "center" }}>
            <p style={{ color: "var(--bc-leise)", fontSize: "calc(1.1 * var(--spu))", textAlign: "center", maxWidth: "calc(40 * var(--spu))" }}>
              Die Feier öffnet sich nach dem letzten Spieltag. Alle Erinnerungsfotos früherer Saisons liegen im Album.
            </p>
            <button type="button" className="sfe-knopf sfe-haupt" onClick={() => props.onOpenAlbum()}>Zum Album</button>
          </div>
        </div>
      </div>
    );
  }

  return ansicht === "feier" ? (
    <FeierAnsichtSeite {...props} feier={feier} logoFuer={logoFuer} kopfReiter={kopfReiter} onRueckblick={() => setAnsicht("rueckblick")} />
  ) : (
    <Rueckblick {...props} feier={feier} logoFuer={logoFuer} kopfReiter={kopfReiter} />
  );
}

type Innen = SaisonendeFeierProps & { feier: FeierAnsicht; logoFuer: (teamId: string, code: string) => string; kopfReiter: ReactNode };

/** Figuren-Slug des Fotos -> Spieler-ID (`player-0001-umbros` -> `umbros`), fürs Anklicken. */
function slugZuId(spieler: GameState["players"]): ReadonlyMap<string, string> {
  return new Map(spieler.map((p) => [p.id.replace(/^player-\d+-/, ""), p.id] as const));
}

function Kopf({ dach, kpis, reiter }: { dach?: ReactNode; kpis: ReactNode; reiter?: ReactNode }) {
  return (
    <header className="sfe-kopf">
      {dach ? <span className="sfe-dach">{dach}</span> : null}
      {reiter ?? <span className="sfe-sp" />}
      <div className="sfe-kpis">{kpis}</div>
    </header>
  );
}

function Kpi({ titel, wert, sub, haus }: { titel: string; wert: ReactNode; sub?: ReactNode; haus?: boolean }) {
  return (
    <div>
      <small>{titel}</small>
      <strong className={haus ? "sfe-haus" : "sfe-t"}>{wert}</strong>
      {sub != null ? <span>{sub}</span> : null}
    </div>
  );
}

function ligaMeister(feier: FeierAnsicht, liga: number): RueckblickZeile | null {
  return feier.zeilen.find((z) => z.liga === liga && z.rank === 1) ?? null;
}

function besitzerLabel(gameState: GameState, teamId: string): string {
  const besitzer = feierBesitzerFuerTeam(gameState, teamId);
  if (!besitzer) return "KI";
  const label = resolveOwnerDisplayLabel(besitzer) ?? besitzer;
  // Unbekannte Besitzer-IDs wie `franky_local` heissen im Bild „Franky“.
  return label === besitzer && /_local$/.test(label) ? label.replace(/_local$/, "").replace(/^./, (c) => c.toUpperCase()).replace(/^User$/, "Chris") : label;
}

/* ============================== 1. Feier ============================== */
function FeierAnsichtSeite({ gameState, feier, logoFuer, kopfReiter, viewerTeamId, onOpenAlbum, onRueckblick }: Innen & { onRueckblick: () => void }) {
  const fotos = useMemo(() => sortiereFotos(feier.fotos, viewerTeamId), [feier.fotos, viewerTeamId]);
  const idVonSlug = useMemo(() => slugZuId(gameState.players), [gameState.players]);
  const [wahl, setWahl] = useState<string | null>(null);
  const [abspielen, setAbspielen] = useState(0);
  const foto = fotos.find((f) => f.id === wahl) ?? fotos[0]!;
  const zahlen = zaehleFiguren(foto);
  const m1 = ligaMeister(feier, 1);
  const m2 = ligaMeister(feier, 2);
  const mein = viewerTeamId ? feier.zeilen.find((z) => z.teamId === viewerTeamId) ?? null : null;
  const vorstand = mein ? feierVorstand(gameState, mein.teamId, feier.seasonId) : null;
  const kader = foto.gruppen[0]!.figuren.slice().sort((a, b) => b.pp - a.pp).slice(0, 14);
  const ligaZeilen = foto.art === "siegerehrung" ? feier.zeilen.filter((z) => z.liga === foto.liga && z.rank != null && z.rank <= 3).sort((a, b) => a.rank! - b.rank!) : [];
  const gesamtPP = foto.gruppen[0]!.figuren.reduce((s, q) => s + q.pp, 0);
  // Formkarten-Abzug: nur für die Saison, die der Spielstand gerade abschließt.
  const meinAbzug = mein && feier.seasonId === gameState.season.id ? formkartenAbzugFuer(gameState, mein.teamId) : null;
  const meinMedaillen = mein && feier.medaillen ? (feier.medaillen[mein.teamId] ?? [0, 0, 0]) : null;
  const fotoZeile = foto.gruppen[0] ? feier.zeilen.find((z) => z.teamId === foto.gruppen[0]!.team) ?? null : null;

  return (
    <div className="bc sfe" data-testid="saisonende-feier" data-ansicht="feier" data-quelle={feier.quelle}>
      <Kopf
        dach={`${saisonAnzeige(feier.label)} › Saisonende › Feier`}
        reiter={kopfReiter}
        kpis={
          <>
            <Kpi titel="Meister Liga 1" haus wert={m1 ? <TeamLink id={m1.teamId}>{m1.teamName}</TeamLink> : "–"} sub={m1 ? `${pkt(m1.points)} P.` : undefined} />
            <Kpi titel="Meister Liga 2" haus wert={m2 ? <TeamLink id={m2.teamId}>{m2.teamName}</TeamLink> : "–"} sub={m2 ? `${pkt(m2.points)} P.` : undefined} />
            {mein ? <Kpi titel="Dein Team" wert={`${mein.rank ?? "–"}.`} sub={<span title={meinAbzug ? formkartenAbzugSatz(meinAbzug) : undefined} data-testid={meinAbzug ? "feier-abzug" : undefined}>{`Liga ${mein.liga ?? "–"}${mein.aufstieg ? " · Aufstieg" : mein.abstieg ? " · Abstieg" : ""}`}{meinAbzug ? <b className="sfe-abzug">{meinAbzug.gebucht ? ` · −${de(meinAbzug.punkte, 0)} P. Formkarten` : ` · noch −${de(meinAbzug.punkte, 0)} P. Formkarten`}</b> : null}</span>} /> : null}
          </>
        }
      />
      <div className="sfe-koerper">
        <div className="sfe-seite sfe-fei">
          <div className="sfe-links">
            <div className="sfe-szrahmen">
            <FeierSzene foto={foto} logoFuer={logoFuer} abspielen={abspielen} id="sfe-hauptszene">
              <div className="sfe-wahl">
                {fotos.map((f) => {
                  const g = f.gruppen[0]!;
                  const aktiv = f.id === foto.id;
                  return (
                    <a key={f.id} className={aktiv ? "sfe-an" : undefined} onClick={() => setWahl(f.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setWahl(f.id); }} data-testid={`feier-wahl-${f.id}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <TeamLink id={g.team} als="span" className="sfe-bl"><img src={logoFuer(g.team, g.code)} alt="" /></TeamLink>
                      <span>
                        <small>{f.art === "siegerehrung" ? `Liga ${f.liga}` : istEigenesFoto(f, viewerTeamId) ? "Dein Team" : g.name}</small>
                        <b>{f.art === "siegerehrung" ? "Siegerehrung" : "Mannschaftsfoto"}</b>
                      </span>
                    </a>
                  );
                })}
              </div>
            </FeierSzene>
            </div>
            <div className="sfe-pan">
              <div className="sfe-unten">
                <div className="sfe-legende">
                  {legendeZeilen(foto).map((z) => (
                    <p key={z.rang + z.name} title={`${z.name}: ${z.hinten} / ${z.vorn}`}>
                      <i>{z.rang}. {z.name}</i>
                      {z.hinten ? (<><b>Hinten v. l.:</b> {z.hinten}{z.vorn ? " · " : ""}</>) : null}
                      {z.vorn ? (<><b>Vorn v. l.:</b> {z.vorn}</>) : null}
                    </p>
                  ))}
                </div>
                <div className="sfe-knoepfe">
                  <a className="sfe-knopf" onClick={() => setAbspielen((n) => n + 1)} role="button" tabIndex={0} data-testid="feier-abspielen">▶ Feier abspielen</a>
                  <a className="sfe-knopf" onClick={() => onOpenAlbum(foto.id)} role="button" tabIndex={0}>Im Album ansehen</a>
                  <a className="sfe-knopf sfe-haupt" onClick={onRueckblick} role="button" tabIndex={0} data-testid="feier-zum-rueckblick">Zum Rückblick</a>
                </div>
                <div className="sfe-leiste">
                  {kader.slice(0, 7).map((q) => (
                    <div key={q.s} title={`${q.n} · ${de(q.pp)} PP`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <SpielerLink id={idVonSlug.get(q.s)} className="sfe-bl sfe-blraster">
                        <img src={`/portraits/${q.p ?? q.s}.jpg`} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                      </SpielerLink>
                      <b><SpielerLink id={idVonSlug.get(q.s)}>{q.n}</SpielerLink></b>
                      <small>{de(q.pp)} PP</small>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="sfe-rechts2">
            {foto.art === "siegerehrung" ? (
              <div className="sfe-pan">
                <div className="sfe-pk">
                  <h2>Siegerehrung Liga {foto.liga}</h2>
                  <span className="sfe-sp" />
                  <span className="sfe-tag sfe-go">{foto.liga === 1 ? "Pokal" : "Meisterschale"}</span>
                </div>
                <div className="sfe-pod">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="sfe-p" src="/sprites/feier/podest.png" alt="" />
                  {foto.gruppen.map((g, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <TeamLink key={g.team} id={g.team}>
                      <img className={`sfe-w sfe-r${i + 1}`} src={logoFuer(g.team, g.code)} alt="" />
                    </TeamLink>
                  ))}
                </div>
                {ligaZeilen.map((z, i) => (
                  <div key={z.teamId} className={`sfe-sr${z.teamId === viewerTeamId ? " sfe-ich" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="sfe-emb" src={`/sprites/awards/meister-${["gold", "silber", "bronze"][i]}.png`} alt="" />
                    <span className="sfe-nm">
                      <b><TeamLink id={z.teamId}>{z.teamName}</TeamLink></b>
                      <small>
                        <span className={`sfe-tag${besitzerLabel(gameState, z.teamId) === "KI" ? "" : " sfe-go"}`}>{besitzerLabel(gameState, z.teamId)}</span>
                        {z.startplatz != null ? <> · Start {startText(z)}</> : null}
                        {z.aufstieg ? <> · <span className="sfe-plus">▲ steigt auf</span></> : null}
                      </small>
                    </span>
                    <span className="sfe-pz"><b className="sfe-t">{pkt(z.points)}</b><small>Punkte</small></span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sfe-pan">
                <div className="sfe-pk">
                  <h2>Mannschaftsfoto</h2>
                  <span className="sfe-sp" />
                  <span className="sfe-tag sfe-go">{besitzerLabel(gameState, foto.gruppen[0]!.team)}</span>
                </div>
                <p className="sfe-hin" style={{ paddingTop: "calc(.6 * var(--spu))" }}>
                  Jedes <b>menschliche Team</b> bekommt am Saisonende sein eigenes Mannschaftsfoto, egal auf welchem Platz. Pokal oder Schale gibt es nur als Meister, auf Platz 2 und 3 das Silber- oder Bronze-Emblem, sonst nichts. Ein Aufstieg bekommt Konfetti.
                </p>
                <div className="sfe-dt2">
                  <div><span>Im Kader</span><b className="sfe-t">{foto.gruppen[0]!.figuren.length}</b></div>
                  <div><span>PP gesamt</span><b className="sfe-t">{de(gesamtPP, 0)}</b></div>
                  <div><span>Platz</span><b className="sfe-t">{fotoZeile?.rank ?? "–"}. <small>Liga {foto.liga}</small></b></div>
                </div>
              </div>
            )}
            {mein ? (
              <div className="sfe-pan">
                <div className="sfe-pk">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <TeamLink id={mein.teamId} className="sfe-bl"><img className="sfe-wap" src={logoFuer(mein.teamId, mein.teamCode)} alt="" /></TeamLink>
                  <h2><TeamLink id={mein.teamId}>{mein.teamName}</TeamLink></h2>
                  <span className="sfe-sp" />
                  {mein.aufstieg ? <span className="sfe-tag sfe-g">▲ Aufstieg</span> : mein.abstieg ? <span className="sfe-tag sfe-w">▼ Abstieg</span> : null}
                </div>
                <div className="sfe-dt2">
                  <div><span>Platz · Liga {mein.liga ?? "–"}</span><b className="sfe-t">{mein.rank ?? "–"}. <small>{pkt(mein.points)} P.</small></b></div>
                  <div className={mein.rankDiff != null && mein.rankDiff > 0 ? "sfe-gut" : mein.rankDiff != null && mein.rankDiff < 0 ? "sfe-warn" : undefined}>
                    <span>Start</span>
                    <b className="sfe-t">{startText(mein)} <small>{mein.rankDiff ? `${mein.rankDiff > 0 ? "+" : ""}${mein.rankDiff} Plätze` : "gehalten"}</small></b>
                  </div>
                  <div><span>Vorstand</span><b className="sfe-t">{de(vorstand?.vertrauen)} <small>{vorstand?.freigabeProzent != null ? `${vorstand.freigabeProzent} %` : vorstand?.vorlaeufig ? "vorläufig" : ""}</small></b></div>
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="sfe-pan">
              <div className="sfe-pk">
                <h2>Wer im Bild steht</h2>
                <span className="sfe-sp" />
                <small className="sfe-u">{zahlen.figur + zahlen.aufsteller} Spieler</small>
              </div>
              <div className="sfe-imb">
                <div className="sfe-fbal sfe-t">
                  <span className="sfe-f" style={{ flex: Math.max(zahlen.figur, 0.0001) }}>{zahlen.figur} mit Figur</span>
                  {zahlen.aufsteller ? <span className="sfe-p" style={{ flex: zahlen.aufsteller }}>{zahlen.aufsteller} als Aufsteller</span> : null}
                </div>
                {foto.gruppen.map((g) => {
                  const mit = g.figuren.filter((q) => zaehleFiguren({ gruppen: [{ ...g, figuren: [q] }] }).figur > 0).length;
                  return (
                    <div className="sfe-imz" key={g.team}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <TeamLink id={g.team} className="sfe-bl"><img className="sfe-wap" src={logoFuer(g.team, g.code)} alt="" /></TeamLink>
                      <span>{g.rang}. <TeamLink id={g.team}>{g.name}</TeamLink></span>
                      <small className="sfe-t">{mit} von {g.figuren.length} Figuren{foto.art === "siegerehrung" && g !== foto.gruppen[0] ? " · Abordnung" : ""}</small>
                    </div>
                  );
                })}
                <p className="sfe-hin" style={{ padding: 0, marginTop: "auto" }}>
                  {zahlen.aufsteller ? (<><b>Aufsteller = Spieler ohne eigene Spielfigur.</b> Sie stehen als Aufsteller mit im Bild.</>) : (<b>Alle Spieler stehen als echte Figur im Bild.</b>)}
                  {meinMedaillen ? <> Deine Disziplin-Medaillen: {meinMedaillen.join(" / ")}.</> : null}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================== 2. Rueckblick ============================== */
function Rueckblick({ gameState, feier, logoFuer, kopfReiter, viewerTeamId, onOpenAlbum, onOpenTeam }: Innen) {
  const [s1, k1] = useSortierung({ k: "rang", dir: "auf" });
  const [s2, k2] = useSortierung({ k: "rang", dir: "auf" });
  const [sm, km] = useSortierung({ k: "med", dir: "ab" });
  const [mliga, setMliga] = useState<number>(() => (viewerTeamId ? (feier.zeilen.find((z) => z.teamId === viewerTeamId)?.liga ?? 1) : 1));
  const mvp = feier.auszeichnungen.find((a) => a.id === "mvp")?.platz[0] ?? null;
  const mein = viewerTeamId ? feier.zeilen.find((z) => z.teamId === viewerTeamId) ?? null : null;
  const vorstand = mein ? feierVorstand(gameState, mein.teamId, feier.seasonId) : null;
  const wappen = (ids: string[]) => ids.map((id) => feier.zeilen.find((z) => z.teamId === id)).filter((z): z is RueckblickZeile => !!z);

  const ligaTafel = (l: number, zs: ReturnType<typeof useSortierung>[0], onSort: ReturnType<typeof useSortierung>[1]) => {
    const rows = feier.zeilen.filter((z) => z.liga === l).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    const cols: Array<Spalte<RueckblickZeile>> = [
      { k: "rang", t: "#", w: "calc(1.5 * var(--spu))", r: true, std: "auf", wert: (t) => t.rank, html: (t) => <b className={`sfe-t ${t.rank && t.rank <= 3 ? `sfe-g${t.rank - 1}` : ""}`}>{t.rank ?? "–"}</b> },
      { k: "mk", t: "", w: "calc(1 * var(--spu))", html: (t) => (t.meister ? <span className="sfe-mk sfe-m" title="Meister">★</span> : t.aufstieg ? <span className="sfe-mk sfe-auf" title="Aufsteiger">▲</span> : t.abstieg ? <span className="sfe-mk sfe-ab" title="Absteiger">▼</span> : null) },
      {
        k: "team", t: "Team", w: "minmax(0,1fr)", std: "auf", wert: (t) => t.teamName,
        html: (t) => (
          <span className="sfe-tn" title={t.teamName}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <TeamLink id={t.teamId} className="sfe-bl"><img className="sfe-wap" src={logoFuer(t.teamId, t.teamCode)} alt="" /></TeamLink>
            <b><TeamLink id={t.teamId}>{t.teamName}</TeamLink></b>
          </span>
        ),
      },
      { k: "pk", t: "Punkte", w: "calc(2.9 * var(--spu))", r: true, wert: (t) => t.points, html: (t) => <b className="sfe-t sfe-pk2">{pkt(t.points)}</b> },
      ...(["pow", "spe", "men", "soc"] as const).map((a, i): Spalte<RueckblickZeile> => ({
        k: a, t: a.toUpperCase(), w: "calc(2.1 * var(--spu))", r: true, tip: `Punkte in den Disziplinen der Farbe ${a.toUpperCase()}`, wert: (t) => t[a], html: (t) => <span className={`sfe-t sfe-ax sfe-ac${i}`}>{t[a] != null ? de(t[a], 0) : "–"}</span>,
      })),
      {
        k: "diff", t: "±", w: "calc(2.8 * var(--spu))", r: true, tip: "Plätze gegen den Start der Saison (grün: besser als der Startplatz)", wert: (t) => t.rankDiff,
        html: (t) => <b className={`sfe-t ${t.rankDiff && t.rankDiff > 0 ? "sfe-plus" : t.rankDiff && t.rankDiff < 0 ? "sfe-minus" : "sfe-null"}`} title={t.startplatz != null ? `Start ${startText(t)}, geworden ${t.rank}.` : undefined}>{t.rankDiff ? `${t.rankDiff > 0 ? "+" : ""}${t.rankDiff}` : "0"}</b>,
      },
    ];
    return (
      <div className="sfe-pan" data-testid={`rueckblick-liga-${l}`}>
        <div className="sfe-pk"><h2>Abschlusstabelle Liga {l}</h2><span className="sfe-sp" /><small className="sfe-u">{gameState.season.matchdayIds?.length ?? 20} Spieltage</small></div>
        <Tafel cols={cols} rows={rows} sort={zs} onSort={onSort} klasse={(t) => `${t.teamId === viewerTeamId ? "sfe-ich" : ""}`} />
        <div className="sfe-tfuss">
          <span><b className="sfe-g0">★</b> Meister</span>
          {l === 2
            ? <span><b className="sfe-plus">▲</b> Platz 1 bis {aufAbGrenzen(ligaGroesseFuer(gameState), feier.playoff != null).aufstiegBis} steigen auf{feier.playoff ? ", dazu die Playoff-Sieger" : ""}</span>
            : <span><b className="sfe-minus">▼</b> Platz {aufAbGrenzen(ligaGroesseFuer(gameState), feier.playoff != null).abstiegVon} bis {ligaGroesseFuer(gameState)} steigen ab{feier.playoff ? ", dazu die Playoff-Verlierer" : ""}</span>}
          <span className="sfe-sp" />
          <span>± = Plätze gegen den Start</span>
        </div>
      </div>
    );
  };

  const awardZeile = (a: SpielerAuszeichnung) => {
    const w = a.platz[0];
    return (
      <div className="sfe-aw" key={a.id} title={`${a.titel}: ${a.kriterium}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="sfe-emb" src={`/sprites/awards/${a.id}-gold.png`} alt="" />
        {w ? (<SpielerLink id={w.playerId} className="sfe-bl"><img className="sfe-por" src={gameState.players.find((p) => p.id === w.playerId)?.portraitUrl ?? `/portraits/${w.playerId.replace(/^player-\d+-/, "")}.jpg`} alt="" /></SpielerLink>) : <span />}
        <span className="sfe-wi">
          <em>{a.titel}</em>
          <b><span><SpielerLink id={w?.playerId}>{w?.name ?? "–"}</SpielerLink></span></b>
          <small>
            {a.platz[1] ? (<><span className="sfe-g1">2.</span> <SpielerLink id={a.platz[1].playerId}>{a.platz[1].name}</SpielerLink>{a.platz[2] ? <> · <span className="sfe-g2">3.</span> <SpielerLink id={a.platz[2].playerId}>{a.platz[2].name}</SpielerLink></> : null}</>) : a.kriterium}
          </small>
        </span>
        <span className="sfe-wt"><b className="sfe-t">{w ? de(w.wert) : "–"}</b><small>PP</small></span>
      </div>
    );
  };

  const medRows = feier.zeilen.filter((z) => z.liga === mliga).map((t) => ({ t, m: feier.medaillen?.[t.teamId] ?? [0, 0, 0] }));
  const medCols: Array<Spalte<(typeof medRows)[number]>> = [
    { k: "team", t: "Team", w: "minmax(0,1fr)", std: "auf", wert: (x) => x.t.teamName, html: (x) => (<span className="sfe-tn" title={x.t.teamName}>{/* eslint-disable-next-line @next/next/no-img-element */}<TeamLink id={x.t.teamId} className="sfe-bl"><img className="sfe-wap" src={logoFuer(x.t.teamId, x.t.teamCode)} alt="" /></TeamLink><b><TeamLink id={x.t.teamId}>{x.t.teamName}</TeamLink></b></span>) },
    { k: "med", t: "Gold", w: "calc(2.7 * var(--spu))", r: true, wert: (x) => x.m[0] * 10000 + x.m[1] * 100 + x.m[2], html: (x) => <b className="sfe-t sfe-g0" style={{ opacity: x.m[0] ? 1 : 0.28 }}>{x.m[0]}</b> },
    { k: "s", t: "Silber", w: "calc(2.7 * var(--spu))", r: true, wert: (x) => x.m[1], html: (x) => <b className="sfe-t sfe-g1" style={{ opacity: x.m[1] ? 1 : 0.28 }}>{x.m[1]}</b> },
    { k: "b", t: "Bronze", w: "calc(2.7 * var(--spu))", r: true, wert: (x) => x.m[2], html: (x) => <b className="sfe-t sfe-g2" style={{ opacity: x.m[2] ? 1 : 0.28 }}>{x.m[2]}</b> },
  ];
  const medBegrenzt = medRows.slice().sort((a, b) => (a.t.rank ?? 99) - (b.t.rank ?? 99)).slice(0, ligaGroesseFuer(gameState));

  const neueSaison = gameState.season.id !== feier.seasonId;
  const meinDuell = mein ? feier.playoff?.find((d) => d.liga1TeamId === mein.teamId || d.liga2TeamId === mein.teamId) ?? null : null;
  const meinAbzug = mein && !neueSaison ? formkartenAbzugFuer(gameState, mein.teamId) : null;
  const fazit = mein
    ? [
        meinDuell ? `Playoff ${meinDuell.siegerTeamId === mein.teamId ? "gewonnen" : "verloren"}.` : null,
        mein.aufstieg ? "Der Aufstieg in Liga 1 ist geschafft." : mein.abstieg ? "Der Abstieg in Liga 2 ist besiegelt." : `Das Team bleibt in Liga ${mein.liga ?? ""}.`,
        mein.startplatz != null ? `Gestartet als ${startText(mein)}, Endplatz ${mein.rank}. in Liga ${mein.liga}${mein.rankDiff ? ` (${mein.rankDiff > 0 ? `${mein.rankDiff} Plätze gutgemacht` : `${-mein.rankDiff} Plätze verloren`})` : ""}.` : `Endplatz ${mein.rank}. in Liga ${mein.liga}.`,
        meinAbzug ? formkartenAbzugSatz(meinAbzug) : null,
        vorstand?.freigabeProzent != null ? `Für die neue Saison gibt der Vorstand ${vorstand.freigabeProzent} % des Budgets frei.` : "Die Freigabe des Vorstands steht nach dem Saisonabschluss fest.",
      ].join(" ")
    : "";
  const meinMed = mein ? feier.medaillen?.[mein.teamId] ?? [0, 0, 0] : null;

  return (
    <div className="bc sfe" data-testid="saisonende-feier" data-ansicht="rueckblick" data-quelle={feier.quelle}>
      <Kopf
        dach={`${saisonAnzeige(feier.label)} › Saisonende › Rückblick`}
        reiter={kopfReiter}
        kpis={
          <>
            <Kpi titel="MVP der Saison" haus wert={mvp ? <SpielerLink id={mvp.playerId}>{mvp.name}</SpielerLink> : "–"} sub={mvp ? `${de(mvp.wert)} PP` : undefined} />
            <Kpi titel="Aufsteiger" wert={<span className="sfe-wl">{wappen(feier.aufsteiger).map((z) => (<TeamLink key={z.teamId} id={z.teamId}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoFuer(z.teamId, z.teamCode)} alt={z.teamName} title={z.teamName} /></TeamLink>))}</span>} />
            <Kpi titel="Absteiger" wert={<span className="sfe-wl">{wappen(feier.absteiger).map((z) => (<TeamLink key={z.teamId} id={z.teamId}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoFuer(z.teamId, z.teamCode)} alt={z.teamName} title={z.teamName} /></TeamLink>))}</span>} />
          </>
        }
      />
      <div className="sfe-koerper">
        <div className="sfe-seite sfe-rue">
          {ligaTafel(1, s1, k1)}
          {ligaTafel(2, s2, k2)}
          <div className="sfe-sp2 sfe-a">
            <div className="sfe-pan" data-testid="rueckblick-auszeichnungen">
              <div className="sfe-pk"><h2>Auszeichnungen der Saison</h2></div>
              {feier.auszeichnungen.map(awardZeile)}
            </div>
            {feier.playoff && feier.playoff.length > 0 ? (
              <div className="sfe-pan" data-testid="rueckblick-playoff">
                <div className="sfe-pk"><h2>Auf-/Abstiegs-Playoff</h2><span className="sfe-sp" /><small className="sfe-u">Best of 3, ausgelost</small></div>
                <div className="sfe-po">
                  {playoffPaarungenAusErgebnis(feier.playoff).map((p) => {
                    const seite = (teamId: string, liga: number, rang: number) => {
                      const z = feier.zeilen.find((x) => x.teamId === teamId);
                      return (
                        <span className={`sfe-po-team${p.ergebnis?.siegerTeamId === teamId ? " sfe-po-sieger" : ""}${teamId === viewerTeamId ? " sfe-po-ich" : ""}`} title={z?.teamName}>
                          <TeamLink id={teamId} className="sfe-bl">
                            <OptimizedMediaImage className="sfe-wap" src={logoFuer(teamId, z?.teamCode ?? teamId)} alt="" fallbackLabel={z?.teamCode ?? teamId} />
                          </TeamLink>
                          <span><b><TeamLink id={teamId}>{z?.teamName ?? teamId}</TeamLink></b><small>Liga {liga} · {rang}.</small></span>
                        </span>
                      );
                    };
                    return (
                      <div className="sfe-po-duell" key={p.nr} data-testid="rueckblick-playoff-duell">
                        <div className="sfe-po-par">
                          {seite(p.liga1TeamId, 1, p.liga1Rang)}
                          <b className="sfe-t sfe-po-stand">{p.ergebnis?.siegeLiga1}:{p.ergebnis?.siegeLiga2}</b>
                          {seite(p.liga2TeamId, 2, p.liga2Rang)}
                        </div>
                        <div className="sfe-po-spiele">
                          {p.ergebnis?.spiele.map((s) => (
                            <span key={s.disziplinId}>
                              {gameState.disciplines.find((d) => d.id === s.disziplinId)?.name ?? s.disziplinId} <b>{s.siegerTeamId ? (feier.zeilen.find((x) => x.teamId === s.siegerTeamId)?.teamCode ?? s.siegerTeamId) : "Remis"}</b>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="sfe-po-folge" data-testid="rueckblick-playoff-folge">
                  {([["Auf", "sfe-plus", feier.aufsteiger], ["Ab", "sfe-minus", feier.absteiger], ["Gerettet", "", feier.playoff.filter((d) => d.siegerTeamId === d.liga1TeamId).map((d) => d.liga1TeamId)]] as const).map(([titel, farbe, ids]) => (
                    <p key={titel}>
                      <span className={farbe}>{titel}</span>
                      {ids.length === 0 ? <small>niemand</small> : null}
                      {wappen([...ids]).map((z) => (
                        <b key={z.teamId} className={z.teamId === viewerTeamId ? "sfe-po-ich" : undefined} title={z.teamName}><TeamLink id={z.teamId}>{z.teamCode}</TeamLink></b>
                      ))}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
            <div className="sfe-pan" data-testid="rueckblick-auf-ab">
              <div className="sfe-pk"><h2>Auf- und Absteiger</h2><span className="sfe-sp" /><small className="sfe-u">Liga-Format 2 × {ligaGroesseFuer(gameState)}</small></div>
              <div className="sfe-aa">
                {([["auf", "▲ Steigen auf in Liga 1", "sfe-plus", feier.aufsteiger], ["ab", "▼ Steigen ab in Liga 2", "sfe-minus", feier.absteiger]] as const).map(([k, titel, farbe, ids]) => (
                  <div key={k}>
                    <h4 className={farbe}>{titel}</h4>
                    {wappen([...ids]).map((z) => (
                      <div className="sfe-z" key={z.teamId}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <TeamLink id={z.teamId} className="sfe-bl"><img className="sfe-wap" src={logoFuer(z.teamId, z.teamCode)} alt="" /></TeamLink>
                        <span><b><TeamLink id={z.teamId}>{z.teamName}</TeamLink></b><small>{z.rank}. in Liga {z.liga} · {pkt(z.points)} P.</small></span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            )}
          </div>
          <div className="sfe-sp2 sfe-b">
            <div className="sfe-pan" style={{ height: "calc(21.5 * var(--spu))" }} data-testid="rueckblick-medaillen">
              <div className="sfe-pk">
                <h2>Medaillenspiegel</h2>
                <span className="sfe-sp" />
                <span className="sfe-umsch">
                  {[1, 2].map((l) => (<a key={l} className={mliga === l ? "sfe-an" : undefined} onClick={() => setMliga(l)} role="button" tabIndex={0}>Liga {l}</a>))}
                </span>
              </div>
              <Tafel cols={medCols} rows={medBegrenzt} max={8} sort={sm} onSort={km} klasse={(x) => (x.t.teamId === viewerTeamId ? "sfe-ich" : "")} />
              <div className="sfe-tfuss">
                {feier.medaillen ? <span>Disziplin-Medaillen der Saison (Platz 1, 2, 3) · beste 8 von {medBegrenzt.length}, Kopf sortiert</span> : <span title="Die Vergabe der Disziplin-Medaillen läuft im Saisonabschluss; in Saisons ohne Medaillen-Regel gibt es keine.">Noch keine Medaillen gebucht{neueSaison ? " (Saison ohne Medaillen-Regel)" : " (kommen im Saisonabschluss)"}</span>}
              </div>
            </div>
            {mein ? (
              <div className="sfe-pan sfe-mein">
                <div className="sfe-pk"><h2>Dein Team</h2><span className="sfe-sp" /><span className="sfe-tag sfe-go">{besitzerLabel(gameState, mein.teamId)}</span></div>
                <div className="sfe-kopf2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoFuer(mein.teamId, mein.teamCode)} alt="" />
                  <span>
                    <b>{mein.teamName}</b>
                    <small>{mein.aufstieg ? <span className="sfe-tag sfe-g">▲ Aufstieg in Liga 1</span> : mein.abstieg ? <span className="sfe-tag sfe-w">▼ Abstieg in Liga 2</span> : <span className="sfe-tag">bleibt in Liga {mein.liga}</span>}</small>
                  </span>
                </div>
                <div className="sfe-dt2">
                  <div><span>Platz · Liga {mein.liga ?? "–"}</span><b className="sfe-t">{mein.rank ?? "–"}. <small>{pkt(mein.points)} Punkte</small></b></div>
                  <div className={mein.rankDiff && mein.rankDiff > 0 ? "sfe-gut" : mein.rankDiff && mein.rankDiff < 0 ? "sfe-warn" : undefined}><span>Start</span><b className="sfe-t">{startText(mein)} <small>{mein.rankDiff ? `${mein.rankDiff > 0 ? "+" : ""}${mein.rankDiff}` : "gehalten"}</small></b></div>
                  <div><span>Vertrauen Vorstand</span><b className="sfe-t">{de(vorstand?.vertrauen)} <small>von 10</small></b></div>
                  <div><span>Freigabe neue Saison</span><b className="sfe-t">{vorstand?.freigabeProzent != null ? `${vorstand.freigabeProzent} %` : "–"}</b></div>
                  <div><span>Kasse</span><b className="sfe-t">{eur(mein.kasse)}</b></div>
                  <div><span>Kaderwert</span><b className="sfe-t">{eur(mein.kaderwert)}</b></div>
                  <div><span>Disziplin-Ränge 1 / 2 / 3</span><b>{meinMed ? <span className="sfe-gsb">{meinMed.map((n, i) => (<i key={i} className={`sfe-${STUFE_FARBE[i]}${n ? "" : " sfe-n0"}`}>{n}</i>))}</span> : "–"}</b></div>
                  <div style={{ gridColumn: "span 2" }}><span>Bester Spieler</span><b style={{ font: "400 calc(1.1 * var(--spu))/1.3 var(--bc-haus)", overflow: "hidden", textOverflow: "ellipsis" }}>{feier.auszeichnungen.find((a) => a.id === "mvp")?.platz.find((p) => p.teamId === mein.teamId)?.name ?? "–"}</b></div>
                </div>
                <div className="sfe-vs"><em>Fazit der Saison</em>{fazit}</div>
                <div className="sfe-fu">
                  <a className="sfe-knopf sfe-haupt" onClick={() => onOpenAlbum(feier.fotos.find((f) => istEigenesFoto(f, viewerTeamId))?.id)} role="button" tabIndex={0}>Mannschaftsfoto</a>
                  <a className="sfe-knopf" onClick={() => onOpenAlbum()} role="button" tabIndex={0}>Album</a>
                  {onOpenTeam ? <a className="sfe-knopf" onClick={() => onOpenTeam(mein.teamId)} role="button" tabIndex={0}>Team</a> : null}
                </div>
              </div>
            ) : (
              <div />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================== 3. Album (Historie) ============================== */
function Album({ gameState, feier, fotos, logoFuer, viewerTeamId, fotoWunsch, onOpenFeier }: SaisonendeFeierProps & { feier: FeierAnsicht | null; fotos: ErinnerungsFoto[]; logoFuer: (teamId: string, code: string) => string }) {
  const saisons = useMemo(() => {
    const nachSaison = new Map<string, ErinnerungsFoto[]>();
    for (const f of fotos) nachSaison.set(f.saison, [...(nachSaison.get(f.saison) ?? []), f]);
    return Array.from(nachSaison.entries()).map(([id, liste]) => ({ id, nr: liste[0]?.nr ?? null, fotos: sortiereFotos(liste, viewerTeamId) }));
  }, [fotos, viewerTeamId]);
  const [wahl, setWahl] = useState<string | null>(fotoWunsch ?? null);
  const [gross, setGross] = useState(false);
  const sel = fotos.find((f) => f.id === wahl) ?? saisons[0]?.fotos.find((f) => istEigenesFoto(f, viewerTeamId)) ?? saisons[0]?.fotos[0] ?? null;
  const spalten = Math.max(2, ...saisons.map((s) => s.fotos.length));
  const idVonSlug = useMemo(() => slugZuId(gameState.players), [gameState.players]);

  useEffect(() => {
    if (!gross) return;
    const zu = (ev: KeyboardEvent) => { if (ev.key === "Escape") setGross(false); };
    window.addEventListener("keydown", zu);
    return () => window.removeEventListener("keydown", zu);
  }, [gross]);

  return (
    <div className="bc sfe" data-testid="saisonende-feier" data-ansicht="galerie">
      {/* Eine Reiterzeile: „Erinnerungsfotos“ steht schon im Historie-Band der Shell; hier nur Kennzahlen ohne zweite Reiterzeile und Brotkrumen. */}
      <Kopf
        kpis={
          <>
            <Kpi titel="Fotos im Album" wert={fotos.length} sub={`aus ${saisons.length} ${saisons.length === 1 ? "Saison" : "Saisons"}`} />
          </>
        }
      />
      <div className="sfe-koerper">
        {!sel ? (
          <div className="sfe-seite" style={{ placeItems: "center" }}>
            <p style={{ color: "var(--bc-leise)", fontSize: "calc(1.1 * var(--spu))", textAlign: "center", maxWidth: "calc(44 * var(--spu))" }}>
              Noch keine Erinnerungsfotos. Sie entstehen am Ende jeder Saison: je eine Siegerehrung für Liga 1 und Liga 2 und das Mannschaftsfoto jedes menschlichen Teams.
            </p>
            {feier ? <button type="button" className="sfe-knopf sfe-haupt" onClick={onOpenFeier}>Zur Feier</button> : null}
          </div>
        ) : (
          <div className="sfe-seite sfe-gal">
            <div className="sfe-pan">
              <div className="sfe-pk"><h2>Album</h2><span className="sfe-sp" /><small className="sfe-u">Je Saison: Siegerehrung Liga 1 · Siegerehrung Liga 2 · Mannschaftsfotos</small></div>
              <div className="sfe-wand" data-testid="album-wand">
                {saisons.map((s) => (
                  <div className="sfe-sa" key={s.id} style={{ gridTemplateColumns: `calc(6.2 * var(--spu)) repeat(${spalten}, minmax(0, 1fr))` }}>
                    <div className="sfe-jahr"><small>Saison</small><b>{s.nr ?? "?"}</b></div>
                    {s.fotos.map((f) => {
                      const g = f.gruppen[0]!;
                      return (
                        <a key={f.id} className={`sfe-fo${f.id === sel.id ? " sfe-an" : ""}`} onClick={() => setWahl(f.id)} onDoubleClick={() => { setWahl(f.id); setGross(true); }} role="button" tabIndex={0} title={`${fotoTitel(f)} · Saison ${f.nr ?? ""}`} data-testid={`album-foto-${f.id}`}>
                          <span className="sfe-zo"><FeierSzene foto={f} logoFuer={logoFuer} klein /></span>
                          <span className="sfe-ut">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <TeamLink id={g.team} als="span" className="sfe-bl"><img src={logoFuer(g.team, g.code)} alt="" /></TeamLink>
                            <b><TeamLink id={g.team} als="span">{f.art === "siegerehrung" ? `Liga ${f.liga} · ${g.name}` : `${istEigenesFoto(f, viewerTeamId) ? "Dein Team" : g.name} · ${g.rang}. Liga ${f.liga}`}</TeamLink></b>
                            <span className="sfe-sp" />
                            {f.art === "siegerehrung" ? "Siegerehrung" : "Mannschaftsfoto"}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="sfe-pan sfe-det">
              <div className="sfe-pk"><h2>Auf dem Foto</h2></div>
              <div className="sfe-vor"><FeierSzene foto={sel} logoFuer={logoFuer} klein style={{ width: "100%", height: "100%" }} /></div>
              <h3>{fotoTitel(sel)} · Saison {sel.nr ?? ""}</h3>
              <div className="sfe-tg">
                {(() => { const n = zaehleFiguren(sel); return (<><span className="sfe-tag">{n.figur} Figuren</span>{n.aufsteller ? <span className="sfe-tag">{n.aufsteller} Aufsteller</span> : null}<span className="sfe-tag">{sel.requisiten.length} Requisiten</span></>); })()}
              </div>
              <div className="sfe-leute" data-testid="album-leute">
                {sel.gruppen.map((g) => (
                  <section key={g.team}>
                    <h4><span>{g.rang}. <TeamLink id={g.team}>{g.name}</TeamLink></span><small className="sfe-t">{pkt(g.punkte)} P.</small></h4>
                    <ul>
                      {g.figuren.slice().sort((x, y) => y.pp - x.pp).map((q) => (
                        <li key={q.s}><span><SpielerLink id={idVonSlug.get(q.s)}>{q.n}</SpielerLink></span><b className="sfe-t">{de(q.pp)}</b></li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              <div className="sfe-fu">
                <a className="sfe-knopf sfe-haupt" onClick={() => setGross(true)} role="button" tabIndex={0} data-testid="album-gross">Groß ansehen</a>
                {feier && feier.seasonId === sel.saison ? <a className="sfe-knopf" onClick={onOpenFeier} role="button" tabIndex={0}>Zur Feier</a> : null}
              </div>
            </div>
          </div>
        )}
        {sel && gross ? (
          <div className="sfe-gross" data-testid="album-gross-ansicht">
            <div className="sfe-szrahmen"><FeierSzene foto={sel} logoFuer={logoFuer} id="sfe-grossszene" /></div>
            <div className="sfe-fuss">
              <p><b>{fotoTitel(sel)} · Saison {sel.nr ?? ""}.</b> {sel.gruppen.map((g) => `${g.rang}. ${g.name} (${pkt(g.punkte)} P.)`).join(" · ")}</p>
              <a className="sfe-knopf" onClick={() => setGross(false)} role="button" tabIndex={0}>Schließen</a>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
