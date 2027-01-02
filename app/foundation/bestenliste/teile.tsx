"use client";

/**
 * BESTENLISTE, gemeinsame Bausteine: Kopfkachel, Hover-Auflistung, sortierbarer Spaltenkopf, Portrait, Wappen.
 * Vorlage: public/mockups/bestenlisten-22-12/ (PR 3062).
 */
import type { CSSProperties, ReactElement, ReactNode } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { BlAchse } from "@/lib/foundation/bestenlisten/saisons";
import type { BlSpieler } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlTeam } from "@/lib/foundation/bestenlisten/team-modell";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export const ACHSE_FARBE: Record<BlAchse, string> = { pow: "var(--bereich-pow)", spe: "var(--bereich-spe)", men: "var(--bereich-men)", soc: "var(--bereich-soc)" };

/** Deutsche Zahl; `null` = unbekannt. */
export const z = (w: number | null | undefined, stellen = 1): string =>
  w == null || !Number.isFinite(w) ? "–" : w.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
/** Ganze Zahl ohne Nachkommastellen; 0 wird als leer gezeigt. */
export const oderStrich = (w: number | null | undefined): ReactNode => (w ? w : <span className="bl-m0">–</span>);
export const S = (nr: number) => `S${nr}`;
export const anzahlEinsaetze = (n: number): string => (n === 1 ? "1 Einsatz" : `${n} Einsätze`);
export const anzahlEinsaetzen = (n: number): string => (n === 1 ? "1 Einsatz" : `${n} Einsätzen`);
export const letzteSpieltage = (n: number): string => (n === 1 ? "letzter Spieltag" : `letzte ${n} Spieltage`);

export type TipZeile = { l: ReactNode; w: ReactNode; summe?: boolean };

export function TipInhalt({ titel, zeilen, fuss }: { titel: string; zeilen: TipZeile[]; fuss?: ReactNode }) {
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{titel}</b>
      </div>
      {zeilen.map((r, i) => (
        <div className={`bl-tz${r.summe ? " sum" : ""}`} key={i}>
          <span>{r.l}</span>
          <b>{r.w}</b>
        </div>
      ))}
      {fuss ? <div className="bc-hk__klein">{fuss}</div> : null}
    </>
  );
}

/** Eine Zelle mit Hover. `inhalt` ist ein Element, dessen Inhalt erst beim Öffnen gebaut wird. */
export function Tz({
  inhalt,
  className,
  children,
  style,
  onClick,
  ausrichtung = "mitte",
}: {
  inhalt?: ReactElement | null;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
  onClick?: () => void;
  ausrichtung?: "links" | "mitte" | "rechts";
}) {
  if (!inhalt) return <span className={className} style={style} onClick={onClick}>{children}</span>;
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt} ausrichtung={ausrichtung} klasse="bl-hk">
      {(p) => (
        <span {...p} className={className} style={style} onClick={onClick}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

export type Spalte = { k: string; kopf: ReactNode; breite: string; art?: "li" | "mi"; titel: string; erklaerung?: string; sortierbar?: boolean };
export type Sort = { k: string; d: 1 | -1 };
export const naechsterSort = (alt: Sort, k: string, aufsteigendZuerst = false): Sort => (alt.k === k ? { k, d: -alt.d as 1 | -1 } : { k, d: aufsteigendZuerst ? 1 : -1 });

export function Spaltenkopf({ spalten, sort, onSort }: { spalten: Spalte[]; sort: Sort; onSort: (k: string) => void }) {
  return (
    <div className="bl-lk bl-kp">
      {spalten.map((s) => {
        const an = sort.k === s.k;
        return (
          <HoverKarte<HTMLSpanElement> key={s.k} inhalt={<TipInhalt titel={s.titel} zeilen={[]} fuss={s.erklaerung} />} ausrichtung="mitte" klasse="bl-hk">
            {(p) => (
              <span
                {...p}
                className={`${s.art ?? ""}${an ? " sort" : ""}${an && sort.d > 0 ? " hoch" : ""}${s.sortierbar === false ? " starr" : ""}`}
                onClick={s.sortierbar === false ? undefined : () => onSort(s.k)}
              >
                {s.kopf}
              </span>
            )}
          </HoverKarte>
        );
      })}
    </div>
  );
}

/** Sortiert nach einem Zahlen- oder Textwert; unbekannt (`null`) immer ans Ende. */
export function sortiere<T>(liste: readonly T[], wert: (t: T) => string | number | null, d: 1 | -1, zweit: (a: T, b: T) => number): T[] {
  return [...liste].sort((a, b) => {
    const wa = wert(a);
    const wb = wert(b);
    if (wa == null || wb == null) return wa == null && wb == null ? zweit(a, b) : wa == null ? 1 : -1;
    const c = typeof wa === "string" && typeof wb === "string" ? wa.localeCompare(wb, "de") : (wa as number) - (wb as number);
    return c !== 0 ? c * d : zweit(a, b);
  });
}

export function Portrait({ s }: { s: Pick<BlSpieler, "portraitSrc" | "initials"> }) {
  return <OptimizedMediaImage src={s.portraitSrc} alt="" className="bl-pt" loading="lazy" fallback={<span className="bl-pt bl-ph">{s.initials}</span>} />;
}
export function KlassenBild({ klasse }: { klasse: string }) {
  const src = getClassIconSrc(klasse);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="bl-ki" src={src} alt={klasse} /> : null;
}
export function DisziplinBild({ id, name }: { id: string; name: string }) {
  const src = getDisciplineIconSrc(id, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="bl-di" src={src} alt={name} /> : <span className="bl-di">{name.slice(0, 2)}</span>;
}
export function Wappen({ team, className = "bl-wp" }: { team: Pick<BlTeam, "logoSrc" | "initials" | "name"> | undefined; className?: string }) {
  if (!team) return null;
  return <OptimizedMediaImage src={team.logoSrc} alt={team.name} className={className} loading="eager" fallback={<span className={`${className} bl-ph`}>{team.initials}</span>} />;
}

/** Wappen bzw. Porträt als Link; `bl-bl` hält das Bild an seinem Platz in der Zeile. */
export function WappenLink({ team, teamId, className }: { team: Parameters<typeof Wappen>[0]["team"]; teamId: string | null | undefined; className?: string }) {
  if (!team) return null;
  return (
    <TeamLink id={teamId} className="bl-bl">
      <Wappen team={team} className={className} />
    </TeamLink>
  );
}
export function PortraitLink({ s, playerId }: { s: Parameters<typeof Portrait>[0]["s"]; playerId: string | null | undefined }) {
  return (
    <SpielerLink id={playerId} className="bl-bl">
      <Portrait s={s} />
    </SpielerLink>
  );
}

/** Name, Klasse und Schild (früheres Leben, Ausland …). */
export function Wer({ s }: { s: BlSpieler }) {
  const schild =
    s.status === "beendet" ? <span className="bl-lb weg">{s.lebenGesamt > 1 ? `${s.leben}. Leben` : "beendet"}</span>
    : s.leben > 1 ? <span className="bl-lb neu">{s.leben}. Leben</span>
    : s.status === "ausland" ? <span className="bl-lb weg">Ausland</span>
    : null;
  return (
    <>
      <Portrait s={s} />
      <span className="bl-nm">{s.name}</span>
      <KlassenBild klasse={s.klasse} />
      {schild}
    </>
  );
}

export function Kachel({
  titel,
  bild,
  wert,
  unter,
  inhalt,
  mein,
  voll,
  onClick,
}: {
  titel: string;
  bild?: ReactNode;
  wert: ReactNode;
  unter: ReactNode;
  inhalt?: ReactElement | null;
  mein?: boolean;
  /** Ohne Bild über die ganze Breite. */
  voll?: boolean;
  onClick?: () => void;
}) {
  return (
    <HoverKarte<HTMLDivElement> inhalt={inhalt ?? null} klasse="bl-hk">
      {(p) => (
        <div {...p} className={`bl-kk${mein ? " mein" : ""}${onClick ? " klick" : ""}`} onClick={onClick}>
          <div className="bl-ul">{titel}</div>
          {voll ? null : <div className="bl-kkbild">{bild}</div>}
          <div className={voll ? "bl-kkvoll" : "bl-kktext"}>
            <b>{wert}</b>
            <span>{unter}</span>
          </div>
        </div>
      )}
    </HoverKarte>
  );
}

export function Chips<T extends string>({ label, wahl, setze, optionen }: { label?: string; wahl: T; setze: (t: T) => void; optionen: ReadonlyArray<{ id: T; text: ReactNode }> }) {
  return (
    <div className="bl-chips">
      {label ? <em>{label}</em> : null}
      {optionen.map((o) => (
        <button type="button" key={o.id} className={wahl === o.id ? "an" : ""} onClick={() => setze(o.id)}>
          {o.text}
        </button>
      ))}
    </div>
  );
}

export type TeamKurz = { teamId: string; name: string; kuerzel: string; logoSrc: string | null; initials: string };

export const Medaille = ({ farbe }: { farbe: "gold" | "silber" | "bronze" }) => <i className={`bl-med ${farbe}`} aria-label={farbe} />;
export const Krone = () => (
  <svg className="bl-ic" viewBox="0 0 16 16" aria-label="Awards">
    <path d="M2 4.5 5 7l3-4 3 4 3-2.5-1.2 7H3.2z" fill="currentColor" />
  </svg>
);
export const Pokal = () => (
  <svg className="bl-ic" viewBox="0 0 16 16" aria-label="Meisterschalen">
    <path d="M4 2h8v1.5h2.2c0 2.2-1 3.6-2.6 4A4 4 0 0 1 9 10.2V12h2.2v2H4.8v-2H7v-1.8a4 4 0 0 1-2.6-2.7C2.8 7.1 1.8 5.7 1.8 3.5H4zm-.8 2.7c.1.8.4 1.4.9 1.7V4.7zm9.6 0H12v1.7c.4-.3.7-.9.8-1.7z" fill="currentColor" />
  </svg>
);

export const AchsenStrich = ({ achse }: { achse: BlAchse }) => <i className="bl-ach" style={{ background: ACHSE_FARBE[achse] }} />;
