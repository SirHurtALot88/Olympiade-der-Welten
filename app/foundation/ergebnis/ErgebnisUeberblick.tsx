"use client";

/**
 * ERGEBNIS, REITER „ÜBERBLICK“ (Skizze seiten-skizzen-02-01/06-ergebnis, Chris 02.01.): oben je Disziplin eine Karte mit Grund und der
 * eigene Platz, darunter die Tabelle mit beiden Disziplinen und Formkarten, „Der Spieltag“ und „Deine Leute“. Reine Anzeige aus
 * `baueErgebnisModell`; Details beim Drüberfahren, jeder Spieler und Klub ist ein Link.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaZonen, type ErgebnisLiga, type ErgebnisModell, type ErgebnisZeile, type ErgebnisZelle } from "@/lib/foundation/ergebnis/ergebnis-modell";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { formatPunkte } from "@/lib/standings/punkte-format";
import "./ergebnis.css";

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const FARBNAME: Record<string, string> = { red: "Rot", green: "Grün", blue: "Blau", yellow: "Gelb" };
const BEREICH: Record<string, string> = {
  power: "var(--bereich-pow-hell)",
  speed: "var(--bereich-spe-hell)",
  mental: "var(--bereich-men-hell)",
  social: "var(--bereich-soc-hell)",
};
const AUSGANG = { s: ["S", "gut", "Sieg"], u: ["U", "mittel", "Remis"], n: ["N", "schlecht", "Niederlage"] } as const;
const vz = (n: number) => (n > 0 ? `+${ZAHL.format(n)}` : n < 0 ? `−${ZAHL.format(Math.abs(n))}` : "±0");
const ligaName = (l: ErgebnisLiga | null) => (l === "liga2" ? "Liga 2" : l === "liga1" ? "Liga 1" : "");

type Spalte = "rang" | "name" | "d1" | "d2" | "heute" | "pkt";

function Wappen({ id, klasse = "erg-wp" }: { id: string; klasse?: string }) {
  return <OptimizedMediaImage src={getStaticTeamLogoUrl(id) ?? undefined} alt="" className={klasse} fallback={<span className={`${klasse} erg-wp--leer`} />} />;
}

function Zeichen({ id, name }: { id: string; name: string }) {
  const src = getDisciplineIconSrc(id, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="erg-zeichen" src={src} alt="" /> : null;
}

function Karten({ karten }: { karten: ErgebnisZelle["karten"] }) {
  return (
    <span className="erg-karten">
      {karten.map((k, i) => (
        <i key={i} className={`erg-karte erg-karte--${k.farbe}${k.wert > 0 ? " is-plus" : ""}`} title={`${k.wert > 0 ? "Pluskarte" : "Minuskarte"} ${FARBNAME[k.farbe] ?? ""} von ${k.spieler}`}>
          {vz(k.wert)}
        </i>
      ))}
    </span>
  );
}

function Bewegung({ zeile }: { zeile: Pick<ErgebnisZeile, "rang" | "vor"> }) {
  if (zeile.rang == null || zeile.vor == null) return <i className="erg-bew" />;
  const d = zeile.vor - zeile.rang;
  return (
    <i className={`erg-bew ${d > 0 ? "erg-gut" : d < 0 ? "erg-schlecht" : "erg-still"}`} title={d ? `vorher Platz ${zeile.vor}` : "Platz gehalten"}>
      {d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : "–"}
    </i>
  );
}

function Kacheln({ modell }: { modell: ErgebnisModell }) {
  const ich = modell.eigene;
  return (
    <div className="erg-oben">
      {modell.kacheln.map((k) => {
        const a = k.zelle.ausgang ? AUSGANG[k.zelle.ausgang] : null;
        const ton = a ? a[1] : k.zelle.platz != null && k.zelle.punkte != null ? (k.zelle.punkte > 0 ? "gut" : "schlecht") : "offen";
        return (
          <section key={k.disziplin.id} className={`erg-kachel erg-kachel--${ton}`} data-testid={`erg-kachel-${k.disziplin.seite}`}>
            <Zeichen id={k.disziplin.id} name={k.disziplin.name} />
            <div className="erg-kachel__tx">
              <h2>
                {k.disziplin.name}
                <small>
                  {k.gegnerName && k.zelle.gegnerId ? <>gegen <TeamLink id={k.zelle.gegnerId} als="span">{k.gegnerName}</TeamLink></> : k.zelle.platz != null ? "vier Teams" : ""}
                </small>
              </h2>
              <div className="erg-urteil">
                <b>{k.zelle.platz != null ? `Platz ${k.zelle.platz}` : a ? a[2] : "offen"}</b>
                {k.zelle.stand ? <strong>{k.zelle.stand.eigen} : {k.zelle.stand.gegen}</strong> : null}
                <Karten karten={k.zelle.karten} />
              </div>
              {k.grund ? <p title={k.grund}>{k.grund}</p> : null}
            </div>
            <div className="erg-kachel__punkte">
              <b>{k.zelle.punkte == null ? "–" : `${k.zelle.punkte > 0 ? "+" : ""}${formatPunkte(k.zelle.punkte)}`}</b>
              <small>{k.zelle.punkte === 1 ? "Punkt" : "Punkte"}</small>
            </div>
          </section>
        );
      })}
      {ich ? (
        <section className="erg-kachel erg-kachel--platz" data-testid="erg-platz">
          <b className="erg-platz__rang">{ich.rang != null ? `${ich.rang}.` : "–"}</b>
          <div className="erg-kachel__tx">
            <h3>{ich.punkte == null ? "Platz wird gerechnet" : `${formatPunkte(ich.punkte)} Punkte`}</h3>
            {modell.abstandText ? <p>{modell.abstandText}</p> : null}
            <p className="erg-still">
              heute {formatPunkte(ich.heute)} von {modell.max} {ich.vor != null && ich.rang !== ich.vor ? <Bewegung zeile={ich} /> : null}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Zelle({ zeile, i, modell, nameVon }: { zeile: ErgebnisZeile; i: 0 | 1; modell: ErgebnisModell; nameVon: Map<string, string> }) {
  const z = zeile.d[i];
  const d = modell.disziplinen[i];
  const a = z.ausgang ? AUSGANG[z.ausgang] : null;
  const titel = [
    d.name,
    z.gegnerId ? `gegen ${nameVon.get(z.gegnerId) ?? ""}` : null,
    z.platz != null ? `Platz ${z.platz}` : a ? a[2] : "noch nicht gewertet",
    z.punkte != null ? `${formatPunkte(z.punkte)} Punkte` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <span className="erg-dz" title={titel}>
      {z.platz != null ? (
        <b className="erg-dz__platz">{z.platz}.</b>
      ) : (
        <>
          <i className={`erg-sn ${a ? `erg-${a[1]}` : "erg-still"}`}>{a ? a[0] : "–"}</i>
          <span className="erg-dz__stand">{z.stand ? `${z.stand.eigen}:${z.stand.gegen}` : ""}</span>
        </>
      )}
      <Karten karten={z.karten} />
    </span>
  );
}

function Tabelle({ modell, gameState, matchdayId }: { modell: ErgebnisModell; gameState: GameState; matchdayId: string }) {
  const [ligaWahl, setLigaWahl] = useSeitenStand<ErgebnisLiga | null>("ergebnis:liga", null);
  const [sort, setSort] = useState<{ spalte: Spalte; dir: 1 | -1 }>({ spalte: "rang", dir: 1 });
  const liga: ErgebnisLiga | null = modell.mitLigen ? (ligaWahl ?? modell.eigene?.liga ?? "liga1") : null;
  const teams = modell.zeilen.filter((z) => !modell.mitLigen || z.liga === liga);
  const nameVon = useMemo(() => new Map(modell.zeilen.map((z) => [z.teamId, z.name] as const)), [modell.zeilen]);
  const wert: Record<Spalte, (z: ErgebnisZeile) => number | string> = {
    rang: (z) => z.rang ?? z.vor ?? 999,
    name: (z) => z.name,
    d1: (z) => -(z.d[0].punkte ?? -1),
    d2: (z) => -(z.d[1].punkte ?? -1),
    heute: (z) => -z.heute,
    pkt: (z) => -(z.punkte ?? 0),
  };
  const sortiert = [...teams].sort((a, b) => {
    const x = wert[sort.spalte](a);
    const y = wert[sort.spalte](b);
    return ((typeof x === "string" ? x.localeCompare(y as string, "de") : x - (y as number)) || (a.rang ?? 999) - (b.rang ?? 999)) * sort.dir;
  });
  const zonen = ligaZonen(gameState, matchdayId, liga, teams.length);
  const zonenZeigen = sort.spalte === "rang" && sort.dir === 1;
  const kopf = (spalte: Spalte, inhalt: ReactNode, klasse = "") => (
    <button
      type="button"
      className={`${klasse}${sort.spalte === spalte ? " is-an" : ""}`}
      aria-pressed={sort.spalte === spalte}
      onClick={() => setSort((s) => (s.spalte === spalte ? { spalte, dir: s.dir === 1 ? -1 : 1 } : { spalte, dir: 1 }))}
    >
      {inhalt}
      {sort.spalte === spalte ? (sort.dir > 0 ? " ▾" : " ▴") : ""}
    </button>
  );
  const marke = (rang: number): string | null => {
    if (!zonenZeigen) return null;
    if (zonen.aufstiegBis === rang) return "erg-marke-auf";
    if (zonen.abstiegVon === rang + 1) return "erg-marke-ab";
    if (zonen.playoff && (zonen.playoff[1] === rang || zonen.playoff[0] === rang + 1)) return "erg-marke-po";
    return null;
  };

  return (
    <section className="erg-pan erg-tab" data-testid="erg-tabelle">
      <header>
        <h2>Tabelle {ligaName(liga)}</h2>
        {modell.mitLigen ? (
          <span className="erg-umsch" role="group" aria-label="Liga wählen">
            {(["liga1", "liga2"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={liga === l} onClick={() => setLigaWahl(l)}>
                {ligaName(l)}
              </button>
            ))}
          </span>
        ) : null}
      </header>
      <div className="erg-zl erg-tk">
        {kopf("rang", "#")}
        <span />
        {kopf("name", "Klub")}
        {kopf("d1", <><Zeichen id={modell.disziplinen[0].id} name={modell.disziplinen[0].name} />{modell.disziplinen[0].name}</>, "erg-kd")}
        {kopf("d2", <><Zeichen id={modell.disziplinen[1].id} name={modell.disziplinen[1].name} />{modell.disziplinen[1].name}</>, "erg-kd")}
        {kopf("heute", "Heute", "erg-mi")}
        {kopf("pkt", "Punkte", "erg-re")}
      </div>
      <div className="erg-rows" style={{ "--n": sortiert.length } as CSSProperties}>
        {sortiert.map((z) => (
          <div key={z.teamId} className={`erg-zl erg-row${z.istEigen ? " is-ich" : ""} ${z.rang != null ? (marke(z.rang) ?? "") : ""}`} data-testid={`erg-zeile-${z.teamId}`}>
            <span className="erg-rg">{z.rang ?? "…"}</span>
            <Bewegung zeile={z} />
            <span className="erg-team">
              <TeamLink id={z.teamId} als="span">
                <Wappen id={z.teamId} />
              </TeamLink>
              <TeamLink id={z.teamId} als="span">{z.name}</TeamLink>
              {z.mensch && !z.istEigen ? (
                <TeamLink id={z.teamId} als="span" titel={`Klub von ${z.mensch} öffnen`}>
                  <small className="erg-mensch">{z.mensch}</small>
                </TeamLink>
              ) : null}
            </span>
            <Zelle zeile={z} i={0} modell={modell} nameVon={nameVon} />
            <Zelle zeile={z} i={1} modell={modell} nameVon={nameVon} />
            <span className="erg-heute">
              <b className={z.heute > 0 ? (z.heute >= modell.max ? "is-voll" : "is-teil") : "is-null"}>{formatPunkte(z.heute)}</b>
            </span>
            <span className="erg-pkt" title={z.bilanz ? `Bilanz ${z.bilanz} (3P-2P-U-N)` : undefined}>{z.punkte == null ? "–" : formatPunkte(z.punkte)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DerSpieltag({ modell, gameState }: { modell: ErgebnisModell; gameState: GameState }) {
  const bild = (id: string) => {
    const p = gameState.players.find((x) => x.id === id);
    const medien = p ? getPlayerPortraitMediaModel(p) : null;
    return medien?.thumbSrc ?? medien?.src ?? undefined;
  };
  const mover = (z: ErgebnisZeile) => (
    <div className="erg-mover" key={z.teamId} title={`${z.name}: Platz ${z.vor} → ${z.rang}`}>
      <TeamLink id={z.teamId} als="span">
        <Wappen id={z.teamId} />
      </TeamLink>
      <span>
        <TeamLink id={z.teamId} als="span">{z.name}</TeamLink>
      </span>
      <Bewegung zeile={z} />
    </div>
  );
  const u = modell.ueberraschung;
  return (
    <section className="erg-pan erg-tag" data-testid="erg-spieltag">
      <header>
        <h2>Der Spieltag</h2>
      </header>
      {modell.auf.length || modell.ab.length ? (
        <div className="erg-movers">
          <div>{modell.auf.map(mover)}</div>
          <div>{modell.ab.map(mover)}</div>
        </div>
      ) : null}
      <div className="erg-highlights">
        {modell.highlights.map((h) => (
          <div className="erg-hl" key={h.art} title={h.satz}>
            <header>
              <span>{h.art}</span>
              <small>{h.satz}</small>
            </header>
            <div>
              <TeamLink id={h.heim.teamId} als="span" titel={h.heim.name}>
                <Wappen id={h.heim.teamId} klasse="erg-wp erg-wp--gross" />
              </TeamLink>
              <b title="Punkte heute">{formatPunkte(h.heim.heute)} : {formatPunkte(h.gast.heute)}</b>
              <TeamLink id={h.gast.teamId} als="span" titel={h.gast.name}>
                <Wappen id={h.gast.teamId} klasse="erg-wp erg-wp--gross" />
              </TeamLink>
            </div>
          </div>
        ))}
      </div>
      {u ? (
        <div className="erg-sens" data-testid="erg-ueberraschung">
          <SpielerLink id={u.playerId} als="span">
            <OptimizedMediaImage src={bild(u.playerId)} alt="" className="erg-pt" fallback={<span className="erg-pt erg-wp--leer">{getPlayerPortraitInitials(u.name)}</span>} />
          </SpielerLink>
          <span className="erg-sens__tx">
          <small>{u.titel}</small>
          <b>
            <SpielerLink id={u.playerId} als="span">{u.name}</SpielerLink>
          </b>
          <span>
            {u.platz}. von {u.feld} im {u.disziplinName}
          </span>
          </span>
        </div>
      ) : null}
    </section>
  );
}

function DeineLeute({ modell, gameState }: { modell: ErgebnisModell; gameState: GameState }) {
  const spieler = useMemo(() => new Map(gameState.players.map((p) => [p.id, p] as const)), [gameState.players]);
  const hoechste = Math.max(1, ...modell.leute.map((l) => l.pp ?? 0));
  const [warumId, setWarumId] = useState<string | null>(null);
  const gewaehlt = modell.leute.find((l) => l.playerId === warumId && l.warum) ?? null;
  const ton = (n: number | null) => (n == null || n === 0 ? "erg-still" : n > 0 ? "erg-gut" : "erg-schlecht");
  return (
    <section className="erg-pan erg-leute" data-testid="erg-leute">
      <header className="erg-lz">
        <h2>Deine Leute</h2>
        <span>Punkte</span>
        <span>Form</span>
        <span>Moral</span>
      </header>
      <ul style={{ "--n": Math.max(modell.leute.length, 6) } as CSSProperties}>
        {modell.leute.map((l) => {
          const p = spieler.get(l.playerId);
          const medien = p ? getPlayerPortraitMediaModel(p) : null;
          return (
            <li key={l.playerId}>
              <div className="erg-lz" onMouseEnter={() => setWarumId(l.playerId)} onFocus={() => setWarumId(l.playerId)}>
                <span className="erg-lname">
                  <SpielerLink id={l.playerId} als="span">
                    <OptimizedMediaImage src={medien?.thumbSrc ?? medien?.src ?? undefined} alt="" className="erg-pt" fallback={<span className="erg-pt erg-wp--leer">{getPlayerPortraitInitials(l.name)}</span>} />
                  </SpielerLink>
                  <span>
                    <SpielerLink id={l.playerId} als="span">{l.name}</SpielerLink>
                    <i style={{ "--w": `${Math.round((100 * (l.pp ?? 0)) / hoechste)}%` } as CSSProperties} />
                  </span>
                </span>
                <b>{l.pp == null ? "–" : ZAHL.format(l.pp)}</b>
                <span className={ton(l.formDelta)}>{l.formDelta == null ? "–" : vz(Math.round(l.formDelta))}</span>
                <span className={ton(l.moralDelta)}>{l.moralDelta == null || Math.round(l.moralDelta) === 0 ? "–" : vz(Math.round(l.moralDelta))}</span>
              </div>
            </li>
          );
        })}
        {modell.leute.length === 0 ? <li className="erg-leer">Von deinen Leuten war niemand im Einsatz.</li> : null}
      </ul>
      {/* Fester Platz für das Warum: so verdeckt die Erklärung nie den Nachbarn. */}
      <footer className="erg-warum" aria-live="polite">
        {gewaehlt ? (
          <>
            <b>
              {gewaehlt.name} · Form {gewaehlt.formDelta == null ? "–" : vz(Math.round(gewaehlt.formDelta))}
            </b>
            <span>{gewaehlt.warum}</span>
          </>
        ) : (
          <span className="erg-still">{modell.leute.some((l) => l.warum) ? "Über einen Spieler fahren: warum sich die Form bewegt hat." : "Die neue Form rechnet das Spiel beim Weiter."}</span>
        )}
      </footer>
    </section>
  );
}

export default function ErgebnisUeberblick({ gameState, matchdayId, modell }: { gameState: GameState; matchdayId: string; modell: ErgebnisModell | null }) {
  if (!modell || !modell.verfuegbar) {
    return (
      <div className="erg-leer erg-leer--seite" data-testid="erg-leer">
        Für diesen Spieltag gibt es keine Duelle. Die Werte stehen unter „Tageswertung“.
      </div>
    );
  }
  return (
    <div className="erg" data-testid="ergebnis-ueberblick">
      <Kacheln modell={modell} />
      <div className="erg-unten">
        <Tabelle modell={modell} gameState={gameState} matchdayId={matchdayId} />
        <DerSpieltag modell={modell} gameState={gameState} />
        <DeineLeute modell={modell} gameState={gameState} />
      </div>
    </div>
  );
}
