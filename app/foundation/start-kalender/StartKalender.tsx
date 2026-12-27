"use client";

/**
 * STARTSEITE MIT KALENDER (27.12., P8; Vorlage: das freigegebene Saison-Mockup, Ansichten 2 und 3). Nur Spiele mit
 * Saisonkalender; alle anderen behalten `HomeModern`. Zwei Sichten: „Start“ (Kalender, nächstes Spiel, was dich braucht) und
 * „Deine Woche“ (die drei Karten groß, daneben die Assistentin). Nichts hier rechnet Spielwerte, alles kommt von außen.
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { KartenAktion, KartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import type { AngestossenZeile } from "@/lib/foundation/start-kalender/angestossen";
import type { KalenderBlock, KalenderZelle, StartKalenderModell } from "@/lib/foundation/start-kalender/modell";
import { zonenKlasse, ZONEN_WORT, type LigaZeile, type NaechsterSpieltag } from "@/lib/foundation/startseite-modern";
import type { StartSpieler } from "@/lib/foundation/startseite-neu";

import "./start-kalender.css";

export type StartSicht = "start" | "woche";

export type StartKalenderProps = {
  sicht: StartSicht;
  onSicht: (sicht: StartSicht) => void;
  modell: StartKalenderModell;
  eigenesTeam: { name: string; logoUrl: string | null; logoInitials: string };
  naechstes: NaechsterSpieltag | null;
  aufstellung: Record<string, StartSpieler[]>;
  ligaName: string;
  tabelle: LigaZeile[];
  karten: KartenInhalt[];
  /** Plätze, die diese Woche schon eine Karte hatten und jetzt leer sind. */
  erledigtePlaetze: number;
  angestossen: AngestossenZeile[];
  spielerBild: (playerId: string) => { src: string | null; kuerzel: string };
  assistentin: { bild: string | null; satz: string; ruhen: string[] } | null;
  assistentinKarte: ReactNode;
  meldung: string | null;
  gesperrt: boolean;
  onAktion: (aktion: KartenAktion, inhalt: KartenInhalt) => void;
  onAnsicht: (ansicht: AngestossenZeile["ansicht"] | "lineup" | "ausruestung" | "seasonV2") => void;
  onSpieler: (playerId: string) => void;
  onTeam: (teamId: string) => void;
};

const ENTWURF_BREITE = 116;
const ENTWURF_HOEHE = 62.5;

/** Die Seite füllt die Höhe der Shell, die Schrift wächst mit Breite und Höhe (wie die Startseite ohne Kalender). */
function useVolleFlaeche(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => {
      if (window.matchMedia("(max-width: 760px)").matches) {
        el.style.removeProperty("--sk-u");
        el.style.removeProperty("--sk-h");
        return;
      }
      const breite = el.parentElement?.clientWidth ?? window.innerWidth;
      const oben = el.getBoundingClientRect().top;
      const hoehe = Math.max(480, window.innerHeight - oben - 4);
      el.style.setProperty("--sk-u", `${Math.min(34, Math.max(10.5, Math.min(breite / ENTWURF_BREITE, hoehe / ENTWURF_HOEHE))).toFixed(2)}px`);
      el.style.setProperty("--sk-h", `${Math.floor(hoehe)}px`);
      const ueber = document.documentElement.scrollHeight - window.innerHeight;
      if (ueber > 0) el.style.setProperty("--sk-h", `${Math.max(480, Math.floor(hoehe - ueber))}px`);
    };
    messe();
    const beobachter = new ResizeObserver(messe);
    if (el.parentElement) beobachter.observe(el.parentElement);
    window.addEventListener("resize", messe);
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messe);
    };
  }, [ref]);
}

function Bild({ src, kuerzel, className }: { src: string | null; kuerzel: string; className: string }) {
  const leer = (
    <span aria-hidden="true" className={`${className} skal-leer`}>
      {kuerzel}
    </span>
  );
  return src ? <OptimizedMediaImage src={src} alt="" className={className} loading="eager" fallback={leer} /> : leer;
}

const punkteText = (wert: number) => wert.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const BLOCK_REIHE: KalenderBlock[] = ["preseason", "hinrunde", "winter", "rueckrunde", "postseason"];
const PAUSEN_ZEICHEN: Record<string, string> = { preseason: "✎", winter: "❄", postseason: "★" };

function blockTitel(block: KalenderBlock, zellen: KalenderZelle[]): string {
  if (block === "preseason") return "Preseason";
  if (block === "winter") return "Winterpause";
  if (block === "postseason") return "Postseason";
  return `Spieltag ${zellen[0]?.spieltag} bis ${zellen.at(-1)?.spieltag}`;
}

function Kalender({ modell, offeneKarten }: { modell: StartKalenderModell; offeneKarten: number }) {
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const zelle = modell.zellen.find((z) => z.nr === (gewaehlt ?? modell.aktuellNr)) ?? modell.zellen[0];
  return (
    <section className="skal-tafel skal-kalender" data-testid="start-kalender" aria-label="Dein Kalender">
      <header>
        <h2>Dein Kalender</h2>
        <small>Klick eine Woche an</small>
        <span className="skal-countdown">{modell.countdown}</span>
      </header>
      <div className="skal-wochen">
        {BLOCK_REIHE.map((block) => {
          const zellen = modell.zellen.filter((z) => z.block === block);
          if (zellen.length === 0) return null;
          return (
            <div key={block} className={`skal-block is-${block}`} style={{ flexGrow: zellen.length }}>
              <span className="skal-blocktitel">{blockTitel(block, zellen)}</span>
              <div>
                {zellen.map((z) => (
                  <button
                    type="button"
                    key={z.nr}
                    className={`skal-woche is-${z.stand}${z.nr === zelle?.nr ? " is-wahl" : ""}${z.derby ? " is-derby" : ""}`}
                    aria-label={`${z.titel}${z.auskunft.length ? `: ${z.auskunft.join(", ")}` : ""}`}
                    aria-pressed={z.nr === zelle?.nr}
                    title={z.auskunft.join(" · ")}
                    onClick={() => setGewaehlt(z.nr)}
                  >
                    {z.hinweis || (z.stand === "jetzt" && offeneKarten > 0) ? <i aria-hidden="true">!</i> : null}
                    {z.spieltag != null ? (
                      <>
                        {z.gegner ? <Bild src={z.gegner.logoUrl} kuerzel={z.gegner.logoInitials} className="skal-zlogo" /> : <span className="skal-zlogo skal-leer" />}
                        <b>{z.spieltag}</b>
                        <em className={z.punkte != null && z.punkte >= 4 ? "is-gut" : ""}>
                          {z.punkte != null ? `+${punkteText(z.punkte)}` : z.stand === "jetzt" ? "jetzt" : z.derby ? "Derby" : " "}
                        </em>
                      </>
                    ) : (
                      <span className="skal-zeichen" aria-hidden="true">
                        {PAUSEN_ZEICHEN[z.block]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {zelle ? (
        <div className="skal-auskunft" data-testid="start-wochenauskunft">
          <b>{zelle.titel}</b>
          {zelle.auskunft.map((text) => (
            <span key={text}>{text}</span>
          ))}
          {zelle.nr === modell.aktuellNr && offeneKarten > 0 ? <span className="is-gold">{offeneKarten === 1 ? "Eine Karte wartet auf dich" : `${offeneKarten} Karten warten auf dich`}</span> : null}
        </div>
      ) : null}
    </section>
  );
}

const rangZeile = (rang: number | null | undefined, punkte: number | null | undefined) =>
  [rang != null ? `${rang}.` : null, punkte != null ? `${punkteText(punkte)} Punkte` : null].filter(Boolean).join(" · ");

function NaechstesSpiel({ props }: { props: StartKalenderProps }) {
  const { naechstes, eigenesTeam } = props;
  const gegner = naechstes?.gegner ?? null;
  const eigen = props.tabelle.find((z) => z.istEigen);
  const ruhen = props.assistentin?.ruhen ?? [];
  return (
    <section className="skal-tafel skal-spiel" data-testid="start-naechstes-spiel" aria-label="Nächstes Spiel">
      <header>
        <h2>Nächstes Spiel</h2>
        {naechstes ? <small>Spieltag {naechstes.nummer}{naechstes.heim == null ? "" : naechstes.heim ? " · Heim" : " · Auswärts"}</small> : null}
      </header>
      {!naechstes ? (
        <p className="skal-still">Diese Saison steht kein Spiel mehr an.</p>
      ) : (
        <>
          <div className="skal-duell">
            <div className="skal-seite">
              <Bild src={eigenesTeam.logoUrl} kuerzel={eigenesTeam.logoInitials} className="skal-wappen" />
              <b>{eigenesTeam.name}</b>
              <small>{rangZeile(eigen?.rang, eigen?.punkte)}</small>
            </div>
            <span>gegen</span>
            {gegner ? (
              <button type="button" className="skal-seite" onClick={() => props.onTeam(gegner.teamId)} aria-label={`Teamprofil ${gegner.name}`}>
                <Bild src={gegner.logoUrl} kuerzel={gegner.logoInitials} className="skal-wappen" />
                <b>{gegner.name}</b>
                <small>{rangZeile(gegner.rang, gegner.punkte)}</small>
              </button>
            ) : (
              <div className="skal-seite">
                <span className="skal-wappen skal-leer">?</span>
              </div>
            )}
          </div>
          <div className="skal-diszis">
            {naechstes.karten.map((karte) => (
              <div key={karte.disciplineId} className="skal-diszi">
                <p>
                  <b>
                    <DisziplinIkon disciplineId={karte.disciplineId} label={karte.name} size="1.5em" rand="0.4em" />
                    {karte.name}
                  </b>
                  <small>
                    {[karte.plaetze != null ? `${karte.plaetze} Plätze` : null, `${karte.siegPunkte} Punkte für den Sieg`].filter(Boolean).join(" · ")}
                  </small>
                </p>
                <div className="skal-reihe">
                  {(props.aufstellung[karte.disciplineId] ?? []).slice(0, 8).map((s) => (
                    <button type="button" key={s.playerId} title={s.name} onClick={() => props.onSpieler(s.playerId)}>
                      <Bild src={s.bild} kuerzel={s.name.slice(0, 1)} className="skal-kopf" />
                    </button>
                  ))}
                  {(props.aufstellung[karte.disciplineId] ?? []).length === 0 ? <span className="skal-still">noch keine Aufstellung</span> : null}
                </div>
              </div>
            ))}
          </div>
          {ruhen.length > 0 ? <p className="skal-still">Deine Assistentin schont: {ruhen.slice(0, 3).join(", ")}{ruhen.length > 3 ? ` und ${ruhen.length - 3} weitere` : ""}.</p> : null}
          <button type="button" className="skal-knopf" onClick={() => props.onAnsicht("lineup")}>
            Einsatzliste ansehen
          </button>
        </>
      )}
    </section>
  );
}

function Braucht({ props }: { props: StartKalenderProps }) {
  return (
    <section className="skal-tafel skal-braucht" data-testid="start-braucht-dich" aria-label="Das braucht dich">
      <header>
        <h2>Das braucht dich</h2>
        <small>höchstens drei Karten je Spieltag</small>
      </header>
      {props.karten.length === 0 ? (
        <p className="skal-still skal-mitte">{props.erledigtePlaetze > 0 ? "Alles erledigt. Der Rest liegt im Postfach." : "Diese Woche braucht dich nichts."}</p>
      ) : (
        <div className="skal-kurzkarten">
          {props.karten.map((k) => (
            <button type="button" key={k.karte.schluessel} className="skal-kurz" data-testid={`start-karte-${k.karte.bereich}`} onClick={() => props.onSicht("woche")}>
              <span className="skal-bildfeld">
                <Bild src={k.bild.src} kuerzel={k.bild.kuerzel} className={`skal-kartenbild is-${k.bild.art}`} />
              </span>
              <span className="skal-text">
                <small>{k.kategorie}</small>
                <b>{k.titel}</b>
              </span>
            </button>
          ))}
          {props.karten.length < 3 ? <p className="skal-still skal-mitte">Mehr braucht dich diese Woche nicht.</p> : null}
        </div>
      )}
    </section>
  );
}

const ZEICHEN: Partial<Record<AngestossenZeile["ansicht"], string>> = { scoutingCenterV2: "⌕", trainingCompact: "▲", inboxV2: "✎" };

function Rechts({ props }: { props: StartKalenderProps }) {
  const { tabelle, assistentin } = props;
  const eigene = tabelle.findIndex((z) => z.istEigen);
  const zeilen = eigene >= 8 ? [...tabelle.slice(0, 7), tabelle[eigene]!] : tabelle.slice(0, 8);
  return (
    <div className="skal-rechts">
      {assistentin ? (
        <button type="button" className="skal-tafel skal-assi" data-testid="start-assistentin" onClick={() => props.onSicht("woche")}>
          <Bild src={assistentin.bild} kuerzel="A" className="skal-assibild" />
          <span>
            <b>Deine Assistentin</b>
            <small>„{assistentin.satz}“</small>
            <em>Grenzen einstellen ›</em>
          </span>
        </button>
      ) : null}
      <section className="skal-tafel skal-laeuft" data-testid="start-angestossen" aria-label="Was du angestoßen hast">
        <header>
          <h2>Was du angestoßen hast</h2>
        </header>
        {props.angestossen.length === 0 ? (
          <p className="skal-still">Gerade läuft nichts.</p>
        ) : (
          <ul>
            {props.angestossen.slice(0, 5).map((zeile) => (
              <li key={zeile.id}>
                <button type="button" onClick={() => props.onAnsicht(zeile.ansicht)}>
                  {zeile.playerId ? <Bild {...props.spielerBild(zeile.playerId)} className="skal-kopf" /> : <span className="skal-kopf skal-leer" aria-hidden="true">{ZEICHEN[zeile.ansicht] ?? "·"}</span>}
                  <span>{zeile.text}</span>
                  <em>{zeile.wann}</em>
                </button>
              </li>
            ))}
            {props.angestossen.length > 5 ? <li className="skal-still">und {props.angestossen.length - 5} weitere</li> : null}
          </ul>
        )}
      </section>
      <section className="skal-tafel skal-tabelle" data-testid="start-tabelle" aria-label="Tabelle">
        <header>
          <h2>Tabelle</h2>
          <small>{props.ligaName}</small>
          <button type="button" className="skal-mehr" onClick={() => props.onAnsicht("seasonV2")}>
            ganze Tabelle ›
          </button>
        </header>
        <ul>
          {zeilen.map((z) => {
            const zone = zonenKlasse(z.zone, z.rang, tabelle.length);
            return (
              <li key={z.teamId}>
                <button type="button" className={z.istEigen ? "is-ich" : ""} onClick={() => props.onTeam(z.teamId)}>
                  <i>{z.rang != null ? `${z.rang}.` : ""}</i>
                  <Bild src={z.logoUrl} kuerzel={z.logoInitials} className="skal-zlogo" />
                  <span>{z.name}</span>
                  {zone && ZONEN_WORT[zone] ? <em className={`is-zone-${zone}`}>{ZONEN_WORT[zone]}</em> : null}
                  <b>{punkteText(z.punkte)}</b>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function GrossKarte({ inhalt, props }: { inhalt: KartenInhalt; props: StartKalenderProps }) {
  return (
    <article className="skal-gross" data-testid={`woche-karte-${inhalt.karte.bereich}`}>
      <span className="skal-bildfeld">
        <Bild src={inhalt.bild.src} kuerzel={inhalt.bild.kuerzel} className={`skal-kartenbild is-${inhalt.bild.art}`} />
      </span>
      <div className="skal-text">
        <small>{inhalt.kategorie}</small>
        <h3>{inhalt.titel}</h3>
        <p>{inhalt.satz}</p>
        {inhalt.warnung ? <em data-bc-tip={inhalt.warnungLang ?? undefined}>{inhalt.warnung}</em> : null}
      {inhalt.karte.verfaelltJetzt ? <em>Die Frist läuft mit diesem Spieltag ab.</em> : null}
        <div className="skal-antworten">
          {inhalt.aktionen.map((aktion) => (
            <button
              type="button"
              key={aktion.id}
              className={aktion.art === "antwort" && aktion.antwort.endsWith("gegenfordern") ? "skal-knopf is-gold" : "skal-knopf"}
              title={aktion.hinweis}
              disabled={aktion.gesperrt || (props.gesperrt && aktion.art !== "postfach" && aktion.art !== "truhe")}
              data-testid={`karte-aktion-${aktion.id}`}
              onClick={() => props.onAktion(aktion, inhalt)}
            >
              {aktion.label}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function StartKalender(props: StartKalenderProps) {
  const wurzel = useRef<HTMLDivElement>(null);
  useVolleFlaeche(wurzel);
  return (
    <div className={`skal is-${props.sicht}`} ref={wurzel} data-testid="start-kalender-seite">
      {props.sicht === "start" ? (
        <>
          <Kalender modell={props.modell} offeneKarten={props.karten.length} />
          <div className="skal-raster">
            <NaechstesSpiel props={props} />
            <Braucht props={props} />
            <Rechts props={props} />
          </div>
        </>
      ) : (
        <div className="skal-raster is-woche">
          <NaechstesSpiel props={props} />
          <section className="skal-tafel skal-deine" data-testid="deine-woche" aria-label="Deine Woche">
            <header>
              <h2>Das braucht dich</h2>
              <small>Offene Karten kannst du liegen lassen</small>
              <button type="button" className="skal-mehr" onClick={() => props.onSicht("start")}>
                ‹ zum Kalender
              </button>
            </header>
            {props.karten.length === 0 ? (
              <p className="skal-still skal-mitte">{props.erledigtePlaetze > 0 ? "Alles erledigt. Der Rest liegt im Postfach." : "Diese Woche braucht dich nichts."}</p>
            ) : (
              <div className="skal-grosskarten">
                {props.karten.map((inhalt) => (
                  <GrossKarte key={inhalt.karte.schluessel} inhalt={inhalt} props={props} />
                ))}
              </div>
            )}
            {props.meldung ? (
              <p className="skal-meldung" role="status">
                {props.meldung}
              </p>
            ) : null}
          </section>
          <div className="skal-rechts">{props.assistentinKarte}</div>
        </div>
      )}
    </div>
  );
}
