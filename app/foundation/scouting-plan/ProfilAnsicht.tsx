"use client";

/** Reiter „Suchprofile“: was der Scout sucht, breit oder tief, und ein Spieler aus der Suche (Mockup Ansicht „plan“). */
import { useEffect, useState } from "react";

import type { ScoutAuftragAchse, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { klassenAchse } from "@/lib/market/transfermarkt-weitere-filter";
import { SCOUT_KRAFT_PROFILE_MAX } from "@/lib/scouting/scout-kraft-zahlen";
import type { ScoutPlanAnsicht, ScoutPlanGeld } from "@/lib/scouting/scout-plan-ansicht";
import { VERTRAG_STUFEN } from "@/lib/market/spieler-filter";
import { GESCHLECHTER } from "@/lib/market/transfermarkt-weitere-filter";

import { NEUES_PROFIL, type ProfilStand } from "./ScoutPlanSeite";
import SpielerFoto from "./SpielerFoto";
import { ACHSEN, ALTER, ART, WECHSEL } from "./profil-marken";
import SpielerKarte from "./SpielerKarte";
import { fitText, Klasse, Wert } from "./Werte";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";

const KATEGORIE_ACHSE: Record<string, ScoutAuftragAchse> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

/** „etwa 120“: die Zahlen sind Schätzungen nach erstem Eindruck. */
export function etwa(n: number, hoechstens = Number.POSITIVE_INFINITY): string {
  if (n < 10) return "unter 10";
  const schritt = n < 100 ? 5 : 10;
  // Gerundet darf die Teilmenge nie größer wirken als das Ganze (Prüfrun 30.12.: „passen 2.970“ bei 2.968 im Pool).
  return `etwa ${Math.min(Math.round(n / schritt) * schritt, hoechstens).toLocaleString("de-DE")}`;
}

type Props = {
  ansicht: ScoutPlanAnsicht;
  teamName: string;
  profile: ProfilStand[];
  index: number;
  kannSchreiben: boolean;
  fertige: Array<{ nummer: number; leer: boolean; ziel: "halb" | "ganz" }>;
  onGelesen: () => void;
  onIndex: (i: number) => void;
  onSpeichern: (i: number, neu: ProfilStand) => void;
  onDazu: (vorlage: ProfilStand) => void;
  onWeg: (i: number) => void;
  onScoutWaehlt: () => void;
  onLosschicken: (ohneProfile: boolean) => void;
  onZurMappe: () => void;
  laeuft: boolean;
  gewaehlt: string | null;
  onGewaehlt: (id: string | null) => void;
  onOpenPlayer: (id: string) => void;
};

export default function ProfilAnsicht(p: Props) {
  const { ansicht, profile, index, kannSchreiben } = p;
  const aktiv = profile[index]!;
  const zahlen = ansicht.profile[index];
  const profil = aktiv.profil;
  const speichere = (teil: Partial<ProfilStand>) => p.onSpeichern(index, { ...aktiv, ...teil });
  const setze = (teil: Partial<ScoutProfilSuche>) => speichere({ profil: { ...profil, ...teil } });
  const um = <T extends string>(liste: T[] | undefined, x: T): T[] => (liste?.includes(x) ? liste.filter((y) => y !== x) : [...(liste ?? []), x]);
  const vorDraftOffen = ansicht.vorDraft.moeglich && !ansicht.vorDraft.gelaufen;
  const summe = profile.reduce((s, x) => s + x.anteil, 0);
  const vorschau = zahlen?.vorschau ?? [];
  const [mehr, setMehr] = useState(false);
  const mehrAktiv = (profil.geschlecht?.length ?? 0) + (profil.rassen?.length ?? 0);
  const karteId = p.gewaehlt && vorschau.some((s) => s.id === p.gewaehlt) ? p.gewaehlt : vorschau[0]?.id ?? null;
  const karte = vorschau.find((s) => s.id === karteId) ?? null;

  // Der Bericht zum gezeigten Spieler kommt vom Server, sobald er ausgewählt ist.
  useEffect(() => {
    if (karteId && p.gewaehlt !== karteId) p.onGewaehlt(karteId);
  }, [karteId, p.gewaehlt]); // eslint-disable-line react-hooks/exhaustive-deps

  const chip = (an: boolean, text: string, klick: () => void, extra = "") => (
    <button key={text} type="button" className={`sp-tag${an ? " an" : ""}${extra ? ` ${extra}` : ""}`} aria-pressed={an} disabled={!kannSchreiben} onClick={klick}>
      {text}
    </button>
  );
  const zeile = (titel: string, klein: string, kinder: React.ReactNode) => (
    <div className="sp-grp">
      <span className="sp-gk">
        {titel}
        <small>{klein}</small>
      </span>
      <div className="sp-tags">{kinder}</div>
    </div>
  );

  return (
    <div className="sp-buehne plan">
      <section className="sp-pan">
        <div className="sp-pk">
          <h2>Was soll dein Scout suchen?</h2>
          <small>In einer Zeile gilt „eins davon“, zwischen den Zeilen alle.</small>
        </div>
        <div className="sp-pb">
          {p.fertige.length > 0 ? (
            <div className="sp-fertig" data-testid="scout-plan-fertig">
              <div>
                <b>
                  {p.fertige.map((f) => `Profil ${f.nummer + 1}`).join(" und ")} {p.fertige.length > 1 ? "sind" : "ist"} fertig.
                </b>{" "}
                {p.fertige[0]!.leer ? "Es passt kein Spieler zur Suche." : `Alle Passenden sind ${p.fertige[0]!.ziel === "halb" ? "mindestens halb" : "ganz"} bekannt.`}
              </div>
              <button type="button" onClick={() => p.onIndex(p.fertige[0]!.nummer)}>Profil ändern</button>
              <button type="button" onClick={() => document.getElementById("sp-anteil")?.scrollIntoView({ block: "nearest" })}>Punkte umverteilen</button>
              <button type="button" disabled={!kannSchreiben} onClick={p.onGelesen}>So weiterlaufen</button>
            </div>
          ) : null}
          <div className="sp-preiter">
            {profile.map((x, i) => (
              <div key={x.id ?? "neu"} className={`sp-reiter${i === index ? " an" : ""}`}>
                <button type="button" onClick={() => p.onIndex(i)}>
                  <b>Profil {i + 1}</b>
                  <small>
                    {ansicht.profile[i] ? `${etwa(ansicht.profile[i]!.kommen, ansicht.pool)} Spieler` : "…"} · {Math.round((x.anteil / Math.max(1, summe)) * 100)} % der Kraft
                  </small>
                </button>
                {profile.length > 1 && x.id ? (
                  <button type="button" className="sp-weg-x" aria-label={`Profil ${i + 1} entfernen`} disabled={!kannSchreiben} onClick={() => p.onWeg(i)}>
                    ×
                  </button>
                ) : null}
              </div>
            ))}
            {profile.length < SCOUT_KRAFT_PROFILE_MAX ? (
              <>
                <button type="button" className="sp-neu" disabled={!kannSchreiben} onClick={() => p.onDazu(NEUES_PROFIL)}>+ leeres Profil</button>
                <button type="button" className="sp-neu" disabled={!kannSchreiben} onClick={() => p.onDazu(aktiv)}>⧉ dieses Profil duplizieren</button>
              </>
            ) : null}
          </div>

          {zeile("Alter", "", [
            chip(!profil.alter?.length, "Alle", () => setze({ alter: [] })),
            ...ALTER.map(([id, text]) => chip(Boolean(profil.alter?.includes(id)), text, () => setze({ alter: um(profil.alter, id) }))),
          ])}
          {zeile("Art", "erster Eindruck, kann täuschen", [
            chip(!profil.art?.length, "Alle", () => setze({ art: [] })),
            ...ART.map(([id, text]) => chip(Boolean(profil.art?.includes(id)), text, () => setze({ art: um(profil.art, id) }))),
          ])}
          {zeile("Stark in", "Bereich", [
            chip(!profil.bereiche?.length, "Alle", () => setze({ bereiche: [] })),
            ...ACHSEN.map(([id, text]) => chip(Boolean(profil.bereiche?.includes(id)), text, () => setze({ bereiche: um(profil.bereiche, id) }), id)),
            ansicht.forderung ? (
              <span key="forderung" className="sp-forderung" title="Worauf dein Team in den vier Bereichen geht, wie bei der Teamwahl. Dein GM ist schon eingerechnet.">
                Dein Team will{" "}
                {ACHSEN.map(([id, text]) => (
                  <span key={id} className="sp-forderung-achse">
                    <b className={`kf ${id}`}>{text}</b>
                    <WertKaestchen wert={ansicht.forderung!.werte[id]} skala="liga" feld={ansicht.forderung!.feld[id]} feldName="allen Klubs" />
                  </span>
                ))}
              </span>
            ) : null,
          ])}
          {zeile("Disziplin", "stark in einer davon", [
            chip(!profil.disziplinen?.length, "Alle", () => setze({ disziplinen: [] }), "kl"),
            ...ansicht.disziplinen.map((d) => chip(Boolean(profil.disziplinen?.includes(d.id)), d.name, () => setze({ disziplinen: um(profil.disziplinen, d.id) }), `kl ${KATEGORIE_ACHSE[d.kategorie] ?? ""}`)),
          ])}
          {zeile("Klasse", "", [
            chip(!profil.klassen?.length, "Alle", () => setze({ klassen: [] }), "kl"),
            ...ansicht.klassen.map((k) => chip(Boolean(profil.klassen?.includes(k)), k, () => setze({ klassen: um(profil.klassen, k) }), `kl ${klassenAchse(k) ?? ""}`)),
          ])}
          <Spanne
            key={`mw-${aktiv.id}-${index}`}
            titel="Marktwert"
            klein="geschätzt"
            max={ansicht.marktwertMax}
            von={profil.mwVon ?? 0}
            bis={profil.mwBis ?? ansicht.marktwertMax}
            disabled={!kannSchreiben}
            onFertig={(von, bis) => setze({ mwVon: von > 0 ? von : null, mwBis: bis < ansicht.marktwertMax ? bis : null })}
            geld={<GeldZeile name="Transfergeld" stand={ansicht.geld.abloese} ohne={ansicht.geld.abloese.gedeckelt ? undefined : "Kein Transferrahmen: gezeigt ist die Kasse."} />}
          />
          <Spanne
            key={`g-${aktiv.id}-${index}`}
            titel="Gehalt"
            klein="geschätzt, je Saison"
            max={ansicht.gehaltMax}
            bis={profil.gehaltBis ?? ansicht.gehaltMax}
            disabled={!kannSchreiben}
            onFertig={(_, bis) => setze({ gehaltBis: bis < ansicht.gehaltMax ? bis : null })}
            geld={ansicht.geld.gehalt ? <GeldZeile name="Gehaltsgeld" stand={ansicht.geld.gehalt} /> : null}
          />
          {zeile("Wechsel", "wer käme zu uns", WECHSEL.map(([wert, text]) => chip((profil.fitAb === undefined ? null : profil.fitAb) === wert, text, () => setze({ fitAb: wert }))))}
          {zeile("Vertrag", "", [
            ...(ansicht.vertragWaehlbar || profil.vertrag
              ? [
                  chip(!profil.vertrag, "Alle", () => setze({ vertrag: null })),
                  ...VERTRAG_STUFEN.map(([id, text]) => chip(profil.vertrag === id, text, () => setze({ vertrag: id }))),
                ]
              : [
                  <span key="alle-frei" className="sp-forderung" title="Vor dem Draft hat noch niemand einen Klub.">
                    Alle sind noch vereinslos
                  </span>,
                ]),
            <button key="mehr" type="button" className={`sp-tag${mehrAktiv ? " an" : ""}`} aria-expanded={mehr} onClick={() => setMehr(!mehr)}>
              Mehr Filter{mehrAktiv ? ` · ${mehrAktiv}` : ""} {mehr ? "▴" : "▾"}
            </button>,
          ])}
          {mehr ? (
            <>
              {zeile("Geschlecht", "", [
                chip(!profil.geschlecht?.length, "Alle", () => setze({ geschlecht: [] }), "kl"),
                ...GESCHLECHTER.map((g) => chip(Boolean(profil.geschlecht?.includes(g.key)), g.label, () => setze({ geschlecht: um(profil.geschlecht, g.key) }), "kl")),
              ])}
              {zeile("Rasse", "", [
                chip(!profil.rassen?.length, "Alle", () => setze({ rassen: [] }), "kl"),
                ...ansicht.rassen.map((r) => chip(Boolean(profil.rassen?.includes(r)), r, () => setze({ rassen: um(profil.rassen, r) }), "kl")),
              ])}
            </>
          ) : null}

          <span className="sp-gk">{vorschau.length === 0 ? "Noch niemand auf der Liste deines Scouts" : `Die ersten ${vorschau.length} auf der Liste deines Scouts`} · {vorDraftOffen ? "erster Eindruck" : "Stand heute"}</span>
          <div className="sp-vor">
            {vorschau.map((s) => (
              <button key={s.id} type="button" className={s.id === karteId ? "an" : ""} onClick={() => p.onGewaehlt(s.id)}>
                <SpielerLink id={s.id} als="span" className="durch-link"><SpielerFoto s={s} /></SpielerLink>
                <span>
                  <b><SpielerLink id={s.id} als="span">{s.name}</SpielerLink></b>
                  <small>
                    <Klasse klasse={s.klasse} />
                    {s.alter != null ? `${s.alter} J.` : ""} {fitText(s)}
                  </small>
                  <Wert wert={s.staerke} />
                </span>
              </button>
            ))}
            {vorschau.length === 0 ? <p className="sp-leer">Niemand passt zu dieser Suche. Lockere eine Zeile.</p> : null}
          </div>
          <p className="sp-regel">
            Die Suche rechnet nur mit dem <b>ersten Eindruck</b>, den jeder sieht. Der Scout kann sich irren, verraten wird nichts. Darum sind alle
            Zahlen Schätzungen.
          </p>
        </div>
      </section>

      <section className="sp-pan">
        <div className="sp-pk">
          <h2>Breit oder tief?</h2>
          <span className="sp-sp" />
          <span className="sp-marke gold">Profil {index + 1}</span>
        </div>
        <div className="sp-pb">
          <div className="sp-tri">
            <div className="z a">
              <span>{vorDraftOffen ? "Spieler im Draft" : "Spieler zum Finden"}</span>
              <b>{ansicht.pool.toLocaleString("de-DE")}</b>
            </div>
            <div className="z b">
              <span>passen ins Profil</span>
              <b>{zahlen ? etwa(zahlen.passen, ansicht.pool) : "…"}</b>
            </div>
            <div className="z c">
              <span>
                davon kämen zu {p.teamName}
                <small>Fit und Söldner</small>
              </span>
              <b>{zahlen ? etwa(zahlen.kommen, ansicht.pool) : "…"}</b>
            </div>
            <div className="z d">
              <span>
                {vorDraftOffen ? "sieht sich dein Scout an" : "sieht er neu je Spieltag"}
                <small>die Besten nach erstem Eindruck</small>
              </span>
              <b>{zahlen ? (vorDraftOffen ? zahlen.jeLauf.grob : `${zahlen.jeLauf.grob}`) : "…"}</b>
            </div>
          </div>
          <Regler key={`b-${aktiv.id}-${index}`} breite={aktiv.breite} disabled={!kannSchreiben} onFertig={(breite) => speichere({ breite })} />
          <div className="sp-wissen">
            <span className="sp-gk">{vorDraftOffen ? "Bei diesem Lauf" : "Je Spieltag"}</span>
            <ul>
              <li><b>{zahlen?.jeLauf.grob ?? 0}</b> Spieler neu grob (25 %)</li>
              <li><b>{zahlen?.jeLauf.halb ?? 0}</b> davon halb (50 %)</li>
              <li><b>{zahlen?.jeLauf.ganz ?? 0}</b> davon ganz (100 %)</li>
            </ul>
          </div>

          <div className="sp-kraft" id="sp-anteil">
            <span className="sp-gk">
              Scout-Kraft {vorDraftOffen ? "vor dem Draft" : "je Spieltag"}: {ansicht.punkte.toLocaleString("de-DE")} Punkte
            </span>
            <span>{Math.round((ansicht.punkte * aktiv.anteil) / Math.max(1, summe)).toLocaleString("de-DE")} für dieses Profil</span>
            <span className="sp-balken">
              {profile.map((x, i) => (
                <i key={x.id ?? "neu"} className={i === index ? "an" : ""} style={{ width: `${(x.anteil / Math.max(1, summe)) * 100}%` }} />
              ))}
            </span>
          </div>
          <div className="sp-wahl">
            <span>Anteil dieses Profils</span>
            <div>
              {([[1, "wenig"], [2, "normal"], [3, "viel"]] as const).map(([wert, text]) => (
                <button key={wert} type="button" className={aktiv.anteil === wert ? "an" : ""} disabled={!kannSchreiben} onClick={() => speichere({ anteil: wert })}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          <div className="sp-wahl">
            <span>Fertig, wenn alle Passenden</span>
            <div>
              {([["halb", "halb bekannt"], ["ganz", "ganz bekannt"]] as const).map(([wert, text]) => (
                <button key={wert} type="button" className={aktiv.ziel === wert ? "an" : ""} disabled={!kannSchreiben} onClick={() => speichere({ ziel: wert })}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          <p
            className="sp-hinweis"
            title="Deine Profile teilen sich die Scout-Kraft, mit nur einem geht alles dorthin und der Scout schaut tiefer. Ist ein Profil fertig, meldet sich der Scout im Postfach."
          >
            <b>1 Punkt = 1 % Wissen bei einem Spieler.</b> Ein Auftrag kostet kein Geld.
          </p>
          {ansicht.geruechte.length > 0 ? (
            <div className="sp-geruecht">
              <span className="sp-gk">Die anderen Teams scouten auch · Gerüchte</span>
              {ansicht.geruechte.map((g) => (
                <div key={g.id}>
                  <TeamLink id={g.teamId} als="span" className="durch-link"><OptimizedMediaImage className="sp-glogo" src={getTeamLogoBrowserUrl(g.teamId) ?? ""} alt="" fallbackLabel={g.team.slice(0, 2)} /></TeamLink>
                  <span>
                    <b><TeamLink id={g.teamId} als="span">{g.team}</TeamLink></b> · gesucht: {g.was}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="sp-pan">
        <div className="sp-pk">
          <h2>Ein Spieler aus der Suche</h2>
        </div>
        <div className="sp-pb">
          {karte ? (
            <SpielerKarte spieler={karte} bericht={ansicht.bericht?.spieler.id === karte.id ? ansicht.bericht : null} onOpenPlayer={p.onOpenPlayer} geldMax={{ marktwert: ansicht.marktwertMax, gehalt: ansicht.gehaltMax }} />
          ) : (
            <p className="sp-leer">Kein Spieler in der Suche.</p>
          )}
        </div>
        <div className="sp-fuss">
          {vorDraftOffen ? (
            <>
              <button type="button" className="sp-tb zwei" disabled={!kannSchreiben || p.laeuft} onClick={() => p.onLosschicken(true)}>Scout wählt selbst</button>
              <button type="button" className="sp-tb" data-testid="scout-plan-losschicken" disabled={!kannSchreiben || p.laeuft} onClick={() => p.onLosschicken(false)}>
                {p.laeuft ? "Scouts unterwegs …" : "Scouts losschicken ▸"}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="sp-tb zwei" disabled={!kannSchreiben} onClick={p.onScoutWaehlt}>Chefscout wählt selbst</button>
              <button type="button" className="sp-tb" onClick={p.onZurMappe}>Zur Scout-Mappe ▸</button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function Regler({ breite, disabled, onFertig }: { breite: number; disabled: boolean; onFertig: (x: number) => void }) {
  const [wert, setWert] = useState(Math.round(breite * 100));
  useEffect(() => setWert(Math.round(breite * 100)), [breite]);
  const fertig = () => wert !== Math.round(breite * 100) && onFertig(wert / 100);
  return (
    <div className="sp-bt">
      <span>Tief</span>
      <input type="range" min={0} max={100} value={wert} disabled={disabled} aria-label="tief bis breit" onChange={(e) => setWert(Number(e.target.value))} onPointerUp={fertig} onKeyUp={fertig} />
      <span>Breit</span>
    </div>
  );
}

/** Marktwert (zwei Griffe) oder Gehalt (ein Griff, `von` fehlt). Gespeichert wird erst beim Loslassen. */
const geldText = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;

/** Unter dem Regler: was frei ist und was das je fehlendem Spieler macht (dieselbe Rechnung wie im Draft). */
function GeldZeile({ name, stand, ohne }: { name: string; stand: NonNullable<ScoutPlanGeld["gehalt"]>; ohne?: string }) {
  const je = stand.jeSpieler;
  const erklaerung =
    ohne ??
    (je?.art === "offen"
      ? `Frei: ${geldText(stand.frei)}. Bis zum Wunschkader von ${je.wunsch} fehlen dir ${je.fehlen} Spieler, also ${geldText(je.jeSpieler)} je Spieler.`
      : je?.art === "erreicht"
        ? `Frei: ${geldText(stand.frei)}. Dein Wunschkader von ${je.wunsch} ist voll.`
        : `Frei: ${geldText(stand.frei)}.`);
  return (
    <span className="sp-geldzeile" title={erklaerung}>
      {name} frei <b>{geldText(stand.frei)}</b>
      {je?.art === "offen" ? (
        <>
          {" "}· je Spieler <b>{geldText(je.jeSpieler)}</b>
        </>
      ) : null}
    </span>
  );
}

function Spanne({ titel, klein, max, von, bis, disabled, onFertig, geld }: { titel: string; klein: string; max: number; von?: number; bis: number; disabled: boolean; onFertig: (von: number, bis: number) => void; geld?: React.ReactNode }) {
  const [a, setA] = useState(von ?? 0);
  const [b, setB] = useState(Math.min(bis, max));
  useEffect(() => {
    setA(von ?? 0);
    setB(Math.min(bis, max));
  }, [von, bis, max]);
  const fertig = () => onFertig(Math.min(a, b), Math.max(a, b));
  const text = von == null ? `bis ${b}${b >= max ? "+" : ""} C` : `${Math.min(a, b)} bis ${Math.max(a, b)}${Math.max(a, b) >= max ? "+" : ""} C`;
  return (
    <div className="sp-grp">
      <span className="sp-gk">
        {titel}
        <small>{klein}</small>
      </span>
      <div className="sp-regler">
        <div className="sp-zwei">
          {von != null ? <input type="range" min={0} max={max} value={a} disabled={disabled} aria-label={`${titel} von`} onChange={(e) => setA(Number(e.target.value))} onPointerUp={fertig} onKeyUp={fertig} /> : null}
          <input type="range" min={0} max={max} value={b} disabled={disabled} aria-label={`${titel} bis`} onChange={(e) => setB(Number(e.target.value))} onPointerUp={fertig} onKeyUp={fertig} />
        </div>
        <output>{text}</output>
        {geld}
      </div>
    </div>
  );
}
