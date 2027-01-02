"use client";

/**
 * KARRIEREENDEN (21.12., Scheibe 2 von A4). Der Schritt „Karriereenden“ des Saisonende-Assistenten: wer beendet die Karriere, aus welchem Team und welcher Liga, und wer kommt
 * zum Saisonwechsel mit 18 als Wiedergeburt zurück. Vorlage: `/mnt/project-files/abnahme/saisonende-uebersicht-21-12/mockup/index.html` (Reiter Karriereenden und Wiedergeburten;
 * „Auch zum Saisonende“, die Postfach-Meldung und „Letzte Saison“ kommen später). Reine Anzeige: alles liest `baueKarriereendenUebersicht`, nichts wird hier gerechnet.
 */
import { useMemo, useState } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import GrossesPortraet from "@/app/foundation/spielerprofil/GrossesPortraet";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  baueKarriereendenKarte,
  baueKarriereendenUebersicht,
  type KarriereendenZeile,
  type KarriereWelt,
} from "@/lib/alter/karriereenden-uebersicht";
import { nachfolgerKommt } from "@/lib/resolve/menschen-regel";
import { stufenKlasse } from "@/lib/foundation/stufen-farbe";

import "./karriereenden.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type KarriereendenUebersichtProps = {
  gameState: GameState;
  activeTeamId: string | null;
  /** Irgendeine Saisonende-Aktion läuft gerade. */
  busy: boolean;
  /** Nur-Lesen (fremder Spielstand): dann kein Weiter-Knopf. */
  readOnly: boolean;
  /** Online-Raum, Mitspieler (23.12.): weiter geht nur der Gastgeber. */
  nurHost?: boolean;
  /** „Weiter zu den Verträgen“: schaltet den Assistenten bis zu den Verträgen durch (derselbe Weg wie „Verträge öffnen“). */
  onWeiter: () => void;
  onOpenPlayer?: (playerId: string) => void;
};

type Reiter = "karriere" | "wieder";
type Sortierung = "name" | "alter" | "klub" | "staerke" | "saisons" | "medaillen" | "entscheidung" | "vertrag";
type EntscheidungFilter = "ende" | "bleibt" | "alle";

const zahl = (wert: number | null | undefined, stellen = 1) => (wert == null ? "–" : wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }));

function medaillenSumme(z: KarriereendenZeile) {
  return z.medaillen.gold * 1000 + z.medaillen.silber * 30 + z.medaillen.bronze;
}

const SORTIERER: Record<Sortierung, (a: KarriereendenZeile, b: KarriereendenZeile) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, "de"),
  alter: (a, b) => a.alter - b.alter,
  klub: (a, b) => (a.klubName ?? "\uffff").localeCompare(b.klubName ?? "\uffff", "de"),
  staerke: (a, b) => (a.staerke ?? -Infinity) - (b.staerke ?? -Infinity),
  saisons: (a, b) => a.saisons - b.saisons,
  medaillen: (a, b) => medaillenSumme(a) - medaillenSumme(b),
  entscheidung: (a, b) => Number(a.ende) - Number(b.ende),
  vertrag: (a, b) => (a.vertragRest ?? Infinity) - (b.vertragRest ?? Infinity),
};

function Klub({ z }: { z: KarriereendenZeile }) {
  if (!z.klubName) {
    return (
      <span className="kre-klub kre-pool">
        <span className="kre-tn">ohne Klub</span>
      </span>
    );
  }
  return (
    <span className="kre-klub">
      <TeamLink id={z.teamId} als="span" className="kre-bl">
      {z.logoUrl ? (
        <OptimizedMediaImage
          src={z.logoUrl}
          alt={z.klubName ?? ""}
          className="kre-lg"
          fallbackLabel={(z.klubKurz ?? "").slice(0, 3)}
        />
      ) : (
        <span className="kre-wp" style={{ ["--a" as string]: z.klubFarbe ?? "#888" }}>{(z.klubKurz ?? "").slice(0, 3)}</span>
      )}
      </TeamLink>
      <span className="kre-tn"><TeamLink id={z.teamId} als="span">{z.klubName}</TeamLink></span>
      {z.liga ? <span className="kre-lz">L{z.liga}</span> : null}
    </span>
  );
}

function Vertrag({ z }: { z: KarriereendenZeile }) {
  if (!z.ende || z.vertragRest == null) return <span className="kre-hinweis">–</span>;
  if (z.vertragRest === 0) return <span className="kre-rest0">läuft aus</span>;
  return <VertragsEnde saison={z.vertragBis} className="kre-rest1" />;
}

function Verlauf({ verlauf }: { verlauf: Array<{ wert: number; alter: number; phase: string; saison: string }> }) {
  if (verlauf.length < 2) return <p className="kre-hinweis">Für den Verlauf fehlen archivierte Saisons.</p>;
  const breite = 300;
  const hoehe = 64;
  const werte = verlauf.map((v) => v.wert);
  const lo = Math.min(...werte);
  const hi = Math.max(...werte);
  const spanne = Math.max(1, hi - lo);
  const punkt = (i: number, wert: number) => `${(i / (verlauf.length - 1)) * (breite - 12) + 6},${hoehe - 8 - ((wert - lo) / spanne) * (hoehe - 16)}`;
  const spitze = werte.indexOf(hi);
  const [sx, sy] = punkt(spitze, hi).split(",");
  const [ex, ey] = punkt(verlauf.length - 1, werte[werte.length - 1]!).split(",");
  return (
    <svg viewBox={`0 0 ${breite} ${hoehe}`} preserveAspectRatio="none" role="img" aria-label="Verlauf der Stärke">
      <polyline points={verlauf.map((v, i) => punkt(i, v.wert)).join(" ")} fill="none" stroke="#f0c35a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={sx} cy={sy} r="3" fill="#f0c35a" />
      <circle cx={ex} cy={ey} r="3" fill="#ff6058" />
    </svg>
  );
}

export default function KarriereendenUebersicht({ gameState, activeTeamId, busy, readOnly, nurHost = false, onWeiter, onOpenPlayer }: KarriereendenUebersichtProps) {
  const modell = useMemo(() => baueKarriereendenUebersicht(gameState, activeTeamId), [gameState, activeTeamId]);
  const nachfolger = nachfolgerKommt(gameState);
  const [reiter, setReiter] = useState<Reiter>("karriere");
  const [welt, setWelt] = useState<KarriereWelt | "alle">("alle");
  const [liga, setLiga] = useState<1 | 2 | null>(null);
  const [entscheidung, setEntscheidung] = useState<EntscheidungFilter>("ende");
  const [teamFilter, setTeamFilter] = useState<string | null>(null);
  const [sortierung, setSortierung] = useState<{ schluessel: Sortierung; absteigend: boolean }>({ schluessel: "staerke", absteigend: true });
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [ablauf, setAblauf] = useState(false);

  const sichtbar = useMemo(() => {
    if (!modell) return [];
    const liste = modell.zeilen.filter((z) => {
      if (reiter === "wieder" && !z.ende) return false;
      if (reiter === "karriere" && entscheidung === "ende" && !z.ende) return false;
      if (reiter === "karriere" && entscheidung === "bleibt" && z.ende) return false;
      if (welt !== "alle" && z.welt !== welt) return false;
      if (liga && z.liga !== liga) return false;
      if (teamFilter && z.teamId !== teamFilter) return false;
      return true;
    });
    const vergleich = SORTIERER[sortierung.schluessel];
    return [...liste].sort((a, b) => (sortierung.absteigend ? -1 : 1) * vergleich(a, b) || a.name.localeCompare(b.name, "de"));
  }, [modell, reiter, welt, liga, entscheidung, teamFilter, sortierung]);

  const aktiv = useMemo(() => sichtbar.find((z) => z.playerId === gewaehlt) ?? sichtbar[0] ?? null, [sichtbar, gewaehlt]);
  const karte = useMemo(() => (aktiv ? baueKarriereendenKarte(gameState, aktiv) : null), [gameState, aktiv]);

  if (!modell) return null;
  const k = modell.kennzahlen;
  const weltName = welt === "alle" ? "Alle Ligen" : modell.welten.find((w) => w.id === welt)?.name ?? "";
  const eigenesTeam = modell.meinTeam;

  const sortiere = (schluessel: Sortierung) =>
    setSortierung((alt) => (alt.schluessel === schluessel ? { schluessel, absteigend: !alt.absteigend } : { schluessel, absteigend: schluessel === "staerke" || schluessel === "saisons" || schluessel === "medaillen" }));
  const kopf = (schluessel: Sortierung, text: string, links?: boolean) => (
    <th key={schluessel} className={`${links ? "kre-l" : ""} ${sortierung.schluessel === schluessel ? "kre-ak" : ""}`} aria-sort={sortierung.schluessel === schluessel ? (sortierung.absteigend ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => sortiere(schluessel)}>
        {text}
        {sortierung.schluessel === schluessel ? <span className="kre-pf">{sortierung.absteigend ? "▼" : "▲"}</span> : null}
      </button>
    </th>
  );

  const wahlWelt = (id: KarriereWelt | "alle") => {
    setWelt(id);
    setTeamFilter(null);
    if (id !== "alle" && id === "ohne") setLiga(null);
  };

  return (
    <section className="kre" data-testid="karriereenden" aria-label="Karriereenden zum Saisonende">
      <header className="kre-pfad">
        <div>
          <div className="kre-kr">
            Saisonende<i>›</i>{reiter === "karriere" ? "Karriereenden" : "Wiedergeburten"}
            {reiter === "karriere" && welt !== "alle" ? (
              <>
                <i>›</i>
                {weltName}
              </>
            ) : null}
          </div>
          <h2>{reiter === "karriere" ? "Wer beendet die Karriere?" : "Wer kommt zurück?"}</h2>
        </div>
        <div className="kre-sp" />
        <span className="kre-tag">{reiter === "karriere" ? "Saisonende · vor den Verträgen" : "Kommen zum Saisonwechsel"}</span>
        <div className="kre-kenn">
          <div><small>Karriereenden</small><b className="kre-t">{k.karriereenden}</b><em>alle Ligen</em></div>
          <div><small>In Teams</small><b className="kre-t">{k.inTeams}</b><em>{k.ohneKlub} ohne Klub</em></div>
          <div><small>Olympiade</small><b className="kre-t">{k.olympiade}</b><em>aus {k.olympiadeTeams} Teams</em></div>
          <div><small>Sterne</small><b className="kre-t">{k.sterne}</b><em>Stärke {modell.mindestStern}+</em></div>
          {eigenesTeam ? (
            <div className="kre-eig"><small>Dein Team</small><b className="kre-t">{k.meinTeam}</b><em>{eigenesTeam.name}</em></div>
          ) : null}
          <div><small>Bleiben</small><b className="kre-t">{k.bleiben}</b><em>noch 1 Jahr</em></div>
        </div>
      </header>

      <nav className="kre-reiter" aria-label="Ansicht">
        <button type="button" className={reiter === "karriere" ? "kre-an" : ""} onClick={() => setReiter("karriere")} data-testid="kre-reiter-karriere">
          <span className="kre-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
          </span>
          <span className="kre-rt">Karriereenden</span>
          <span className="kre-zw"><b className="kre-t">{k.karriereenden}</b><small>diese Saison</small></span>
        </button>
        <button type="button" className={reiter === "wieder" ? "kre-an" : ""} onClick={() => setReiter("wieder")} data-testid="kre-reiter-wieder">
          <span className="kre-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" /></svg>
          </span>
          <span className="kre-rt">Wiedergeburten</span>
          <span className="kre-zw"><b className="kre-t">{k.karriereenden}</b><small>kommen mit 18 zurück</small></span>
        </button>
      </nav>

      <div className="kre-filter">
        <div className="kre-fb kre-gr">
          <span className="kre-gk">Liga-Welt</span>
          <div className="kre-chips">
            {modell.welten.map((w) => (
              <button type="button" key={w.id} className={`kre-chip ${welt === w.id ? "kre-an" : ""}`} onClick={() => wahlWelt(w.id)} data-testid={`kre-welt-${w.id}`}>
                {w.farbe ? <span className="kre-pt" style={{ background: w.farbe }} /> : null}
                {w.name} <small>{w.anzahl}</small>
              </button>
            ))}
          </div>
        </div>
        {reiter === "karriere" && welt !== "alle" && welt !== "ohne" ? (
          <div className="kre-fb">
            <span className="kre-gk">Liga</span>
            <div className="kre-chips">
              {([1, 2] as const).map((l) => (
                <button type="button" key={l} className={`kre-chip ${liga === l ? "kre-an" : ""}`} onClick={() => setLiga(liga === l ? null : l)}>
                  Liga {l} <small>{modell.zeilen.filter((z) => z.ende && z.welt === welt && z.liga === l).length}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {reiter === "karriere" ? (
          <div className="kre-fb">
            <span className="kre-gk">Entscheidung</span>
            <div className="kre-chips">
              {(
                [
                  ["ende", "Karriereende"],
                  ["bleibt", "Bleibt noch ein Jahr"],
                  ["alle", "Alle"],
                ] as const
              ).map(([id, text]) => (
                <button type="button" key={id} className={`kre-chip ${entscheidung === id ? "kre-an" : ""}`} onClick={() => setEntscheidung(id)}>
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {reiter === "karriere" && welt === "OLY" ? (
        <div className="kre-tleiste">
          <div className="kre-tl">
            {([1, 2] as const).map((l) => (
              <div className="kre-lg1" key={l}>
                <span className="kre-gk">
                  Liga {l} <b>{modell.teams.filter((t) => t.liga === l).reduce((s, t) => s + t.anzahl, 0)}</b>
                </span>
                <div className="kre-tz">
                  {modell.teams
                    .filter((t) => t.liga === l)
                    .map((t) => (
                      <button
                        type="button"
                        key={t.teamId}
                        className={`kre-tk ${t.anzahl > 0 ? "kre-hat" : ""} ${t.eigen ? "kre-mein" : ""} ${teamFilter === t.teamId ? "kre-an" : ""}`}
                        title={`${t.name}: ${t.anzahl} Karriereende${t.anzahl === 1 ? "" : "n"}`}
                        onClick={() => setTeamFilter(teamFilter === t.teamId ? null : t.teamId)}
                        data-testid={`kre-team-${t.teamId}`}
                      >
                        {t.logoUrl ? (
                          <OptimizedMediaImage src={t.logoUrl} alt={t.name} className="kre-tk-logo" fallbackLabel={t.kurz.slice(0, 3)} />
                        ) : (
                          <span className="kre-wp">{t.kurz.slice(0, 3)}</span>
                        )}
                        {t.anzahl > 0 ? <span className={`kre-n ${t.anzahl > 1 ? "kre-zwei" : ""}`}>{t.anzahl}</span> : null}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
          {eigenesTeam ? (
            <div className="kre-mb" data-testid="kre-mein-team">
              <h3>
                {eigenesTeam.logoUrl ? (
                  <TeamLink id={eigenesTeam.teamId} className="kre-bl">
                    <OptimizedMediaImage src={eigenesTeam.logoUrl} alt={eigenesTeam.name} className="kre-mein-logo" fallbackLabel={eigenesTeam.name.slice(0, 2)} />
                  </TeamLink>
                ) : null}
                <TeamLink id={eigenesTeam.teamId}>{eigenesTeam.name}</TeamLink> nach den Karriereenden
                <small>Dein Team</small>
              </h3>
              <div className="kre-zeile">
                <div><small>Abgänge</small><b className="kre-t">{eigenesTeam.abgaenge.length}</b><em>{eigenesTeam.abgaenge.length > 0 ? eigenesTeam.abgaenge.join(", ") : "keiner"}</em></div>
                <div><small>Kader</small><b className="kre-t">{eigenesTeam.kaderVorher} → {eigenesTeam.kaderNachher}</b><em>Mindestens {eigenesTeam.mindestkader}</em></div>
                <div><small>Gehalt frei</small><b className="kre-t">{zahl(eigenesTeam.gehaltFrei)} C</b><em>je Saison</em></div>
                <div><small>Stark in</small><b className="kre-t kre-klein">{eigenesTeam.starkIn.length > 0 ? eigenesTeam.starkIn.join(" · ") : "–"}</b><em>{eigenesTeam.starkIn.length > 0 ? "fehlt künftig" : "keine Lücke"}</em></div>
              </div>
              <p className="kre-satz">Die Lücken füllst du im Transferfenster, die Wiedergeburten stehen zum Saisonwechsel im Pool.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={`kre-body ${reiter === "wieder" ? "kre-wieder-body" : ""}`}>
        <div className="kre-pan">
          <div className="kre-pk">
            <h2>{reiter === "karriere" ? "Karriereenden" : "Wer wiederkommt"}</h2>
            <span className="kre-anz">{sichtbar.length}</span>
            <span className="kre-sp" />
            <span className="kre-summe">{reiter === "karriere" ? "Klick auf eine Zeile öffnet die Abschiedskarte" : "Name, Klasse und Rasse bleiben, alles andere wird neu gewürfelt"}</span>
          </div>
          <div className="kre-scroll">
            {sichtbar.length === 0 ? (
              <p className="kre-leer" data-testid="kre-leer">Für diese Auswahl gibt es keine Einträge.</p>
            ) : reiter === "karriere" ? (
              <table>
                <thead>
                  <tr>
                    {kopf("name", "Spieler", true)}
                    {kopf("alter", "Alter")}
                    {kopf("klub", "Team", true)}
                    {kopf("staerke", "Stärke")}
                    {kopf("saisons", "Saisons")}
                    {kopf("medaillen", "Medaillen")}
                    {kopf("entscheidung", "Entscheidung")}
                    {kopf("vertrag", "Vertrag")}
                  </tr>
                </thead>
                <tbody>
                  {sichtbar.map((z) => (
                    <tr key={z.playerId} className={`${z.eigen ? "kre-mein-zeile" : ""} ${aktiv?.playerId === z.playerId ? "kre-sel" : ""}`} onClick={() => setGewaehlt(z.playerId)} data-testid={`kre-zeile-${z.playerId}`}>
                      <td className="kre-l">
                        <span className="kre-nm">
                          {z.portraitUrl ? (
                            <SpielerLink id={z.playerId} als="span" className="kre-bl">
                              <OptimizedMediaImage src={z.portraitUrl} alt={z.name} className="kre-ph" fallbackLabel={z.name.slice(0, 1).toUpperCase()} />
                            </SpielerLink>
                          ) : (
                            <span className="kre-ph" />
                          )}
                          <b title={z.name}><SpielerLink id={z.playerId} als="span">{z.name}</SpielerLink></b>
                          <KlassenFarbTag className={z.className} mitAchse={false} />
                        </span>
                      </td>
                      <td className="kre-t">{z.alter}</td>
                      <td className="kre-l"><Klub z={z} /></td>
                      <td>{z.staerke != null ? <span className={`kre-sq ${stufenKlasse(z.stufe)}`}><i /><b className="kre-t">{zahl(z.staerke)}</b></span> : <span className="kre-hinweis">–</span>}</td>
                      <td className="kre-t">{z.saisons}</td>
                      <td>
                        <span className="kre-med">
                          <span className={`kre-g ${z.medaillen.gold ? "" : "kre-z"}`}><i />{z.medaillen.gold}</span>
                          <span className={`kre-s ${z.medaillen.silber ? "" : "kre-z"}`}><i />{z.medaillen.silber}</span>
                          <span className={`kre-b ${z.medaillen.bronze ? "" : "kre-z"}`}><i />{z.medaillen.bronze}</span>
                        </span>
                      </td>
                      <td><span className={`kre-ent ${z.ende ? "kre-ende" : "kre-bleibt"}`}>{z.ende ? "Karriereende" : "Bleibt noch ein Jahr"}</span></td>
                      <td className="kre-t"><Vertrag z={z} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table>
                <thead>
                  <tr>
                    {kopf("name", "Spieler", true)}
                    {kopf("alter", "Alter")}
                    {kopf("klub", "Bisheriges Team", true)}
                    <th className="kre-l">Danach</th>
                  </tr>
                </thead>
                <tbody>
                  {sichtbar.map((z) => (
                    <tr key={z.playerId} className={`${z.eigen ? "kre-mein-zeile" : ""} ${aktiv?.playerId === z.playerId ? "kre-sel" : ""}`} onClick={() => setGewaehlt(z.playerId)} data-testid={`kre-zeile-${z.playerId}`}>
                      <td className="kre-l">
                        <span className="kre-nm">
                          {z.portraitUrl ? (
                            <SpielerLink id={z.playerId} als="span" className="kre-bl">
                              <OptimizedMediaImage src={z.portraitUrl} alt={z.name} className="kre-ph" fallbackLabel={z.name.slice(0, 1).toUpperCase()} />
                            </SpielerLink>
                          ) : (
                            <span className="kre-ph" />
                          )}
                          <b title={z.name}><SpielerLink id={z.playerId} als="span">{z.name}</SpielerLink></b>
                          <KlassenFarbTag className={z.className} mitAchse={false} />
                        </span>
                      </td>
                      <td className="kre-t">{z.alter} <span className="kre-hinweis">→</span> 18</td>
                      <td className="kre-l"><Klub z={z} /></td>
                      <td className="kre-l kre-hinweis">{nachfolger ? "Nachfolger kommt, im Pool" : `Leben ${z.leben + 1}, im Pool`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {reiter === "karriere" ? (
          <div className="kre-pan" data-testid="kre-abschiedskarte">
            <div className="kre-pk">
              <h2>Abschiedskarte</h2>
              <span className="kre-sp" />
              <span className="kre-summe">{aktiv?.name ?? ""}</span>
            </div>
            {aktiv && karte ? (
              <div className="kre-karte">
                <div className="kre-kk">
                  {aktiv.portraitUrl ? (
                    <SpielerLink id={aktiv.playerId} className="kre-bl">
                      <GrossesPortraet url={aktiv.portraitUrl} name={aktiv.name} className={`kre-gross ${aktiv.ende ? "kre-grau" : ""}`} ersatzKlasse="kre-gross" />
                    </SpielerLink>
                  ) : (
                    <span className="kre-gross" />
                  )}
                  <div>
                    <h3><SpielerLink id={aktiv.playerId}>{aktiv.name}</SpielerLink></h3>
                    <div className="kre-meta">
                      <KlassenFarbTag className={aktiv.className} mitAchse={false} />
                      <span><b>{aktiv.race ?? "–"}</b> · {aktiv.alter} Jahre · Leben {aktiv.leben}</span>
                    </div>
                    <div className="kre-meta kre-stat"><Klub z={aktiv} /></div>
                    <div className="kre-meta kre-stat">
                      <span className={`kre-ent ${aktiv.ende ? "kre-ende" : "kre-bleibt"}`}>{aktiv.ende ? "Karriereende" : "Bleibt noch ein Jahr"}</span>
                      {aktiv.staerke != null ? <span className={`kre-sq ${stufenKlasse(aktiv.stufe)}`}><i /><b className="kre-t">{zahl(aktiv.staerke)}</b> Stärke zuletzt</span> : null}
                    </div>
                  </div>
                </div>
                <div className="kre-kt">
                  <div><small>Saisons</small><b className="kre-t">{aktiv.saisons}</b><em>in der Olympiade-Welt</em></div>
                  <div><small>Medaillen</small><b className="kre-t">{aktiv.medaillen.gold}·{aktiv.medaillen.silber}·{aktiv.medaillen.bronze}</b><em>Gold · Silber · Bronze</em></div>
                  <div><small>Höchststärke</small><b className="kre-t">{karte.hoechstStaerke ? zahl(karte.hoechstStaerke.wert) : "–"}</b><em>{karte.hoechstStaerke ? `in ${karte.hoechstStaerke.saison}` : "ohne Archiv"}</em></div>
                  <div><small>Meistertitel</small><b className="kre-t">{karte.meistertitel}</b><em>mit seinen Teams</em></div>
                </div>
                <div className="kre-kab">
                  <h4>Verlauf der Stärke <span>Wachstum · Hochphase · Abbau</span></h4>
                  <Verlauf verlauf={karte.verlauf} />
                </div>
                <div className="kre-kab">
                  <h4>Ehrungen</h4>
                  <div className="kre-tags">
                    {karte.ehrungen.length > 0 ? karte.ehrungen.map((e) => <span className="kre-tag2" key={e}>{e}</span>) : <span className="kre-tag2 kre-grautag">keine besondere Ehrung</span>}
                  </div>
                </div>
                <div className="kre-kab">
                  <h4>Warum das Karriereende <span>{aktiv.eigen ? "eigener Spieler: alle Gründe" : "Gründe nur bei eigenen Spielern"}</span></h4>
                  {karte.gruende.length > 0 ? (
                    <ul className="kre-ul">{karte.gruende.map((g) => <li key={g}>{g}</li>)}</ul>
                  ) : (
                    <p className="kre-hinweis">{aktiv.ende ? "Fremde Charaktere behalten ihre Gründe für sich." : "Er hängt noch ein Jahr dran."}</p>
                  )}
                </div>
                {aktiv.ende ? (
                  <div className="kre-wieder" title={nachfolger ? "Ein eigener Spieler mit neuem Namen, gleicher Figur, Klasse und Rasse, 18 Jahre alt, als freier Spieler. Die Akte des Alten bleibt. Kein Verkaufswert, kein Abschiedsgeld." : "Gleiche Figur mit gleichem Namen, gleicher Klasse und Rasse. Mit 18 Jahren, neuem Potenzial und deutlich schwächer am Start kommt sie als freier Spieler in den Pool. Kein Verkaufswert, kein Abschiedsgeld."}>
                    <h4>{nachfolger ? "Zum Saisonwechsel kommt ein Nachfolger" : `Kommt zum Saisonwechsel als Leben ${aktiv.leben + 1} zurück`}</h4>
                    <p><b>{nachfolger ? `Erbe von ${aktiv.name}` : aktiv.name}</b> · <b>{aktiv.className ?? "–"}</b> · <b>{aktiv.race ?? "–"}</b> · mit 18 Jahren, deutlich schwächer, als freier Spieler im Pool.</p>
                  </div>
                ) : null}
                {onOpenPlayer ? (
                  <button type="button" className="kre-link" onClick={() => onOpenPlayer(aktiv.playerId)}>Spielerakte öffnen</button>
                ) : null}
              </div>
            ) : (
              <p className="kre-leer">Wähle links einen Spieler.</p>
            )}
          </div>
        ) : (
          <div className="kre-pan">
            <div className="kre-pk"><h2>Was bleibt, was ist neu</h2></div>
            <div className="kre-karte">
              <div className="kre-kab">
                <h4>Bleibt</h4>
                <ul className="kre-ul">
                  <li>Name, Porträt, Rasse, Klasse</li>
                  <li>{nachfolger ? "Die Figur: der Nachfolger sieht aus wie der Alte, hat aber eigenen Namen und eigene Akte" : "Die Figur selbst: sie kommt als „Leben 2“ zurück, die Akte bleibt dieselbe"}</li>
                </ul>
              </div>
              <div className="kre-kab">
                <h4>Neu</h4>
                <ul className="kre-ul">
                  <li>Alter 18, Entwicklungs- und Verlaufstyp neu gewürfelt</li>
                  <li>Potenzial neu: das alte Potenzial ±15, ein Stück zum Schnitt gezogen</li>
                  <li>Start bei etwa 55 bis 72 % des neuen Potenzials</li>
                  <li>Kein Vertrag: freier Spieler im Pool, jeder darf ihn scouten und kaufen</li>
                </ul>
              </div>
              <div className="kre-kab">
                <h4>Wie viel sieht man? <span>Scouting-Nebel</span></h4>
                <p className="kre-hinweis">Wie stark das neue Leben wird, steht erst nach dem Saisonwechsel fest. Dann siehst du es im Pool wie bei jedem anderen Spieler.</p>
              </div>
              {aktiv ? (
                <div className="kre-wieder">
                  <h4>Beispiel</h4>
                  <p><b>{aktiv.name}</b> beendet mit {aktiv.alter} die Karriere und ist zum Saisonwechsel mit 18 wieder da, {aktiv.className ?? "–"}, {aktiv.race ?? "–"}. Er startet schwach, kann aber ein guter Kern werden.</p>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {ablauf ? (
        <div className="kre-ablauf" data-testid="kre-ablauf">
          <b>Wann passiert das?</b>
          <ol>
            <li>Spieltag 10, vor dem Transferfenster der Saisonmitte: Der Charakter entscheidet, aufhören oder noch ein Jahr. Verkaufen bleibt erlaubt.</li>
            <li>Rest der Saison: wer aufhört, spielt seine letzte Saison.</li>
            <li>Saisonende, dieser Schritt: Die Verträge der Karriereenden sind ohne Zahlung beendet, die letzte Stärke steht fest.</li>
            <li>Saisonwechsel: Alter plus 1, die Wiedergeburten erscheinen mit 18 im Pool.</li>
          </ol>
        </div>
      ) : null}

      <footer className="kre-fuss">
        <p title="Die Verträge der Karriereenden sind ohne Zahlung beendet, verlängert wird da nichts mehr. Die Wiedergeburten stehen erst nach dem Saisonwechsel im Pool.">Verträge enden ohne Zahlung, Wiedergeburten stehen erst nach dem Saisonwechsel im Pool.</p>
        <button type="button" className="kre-knopf kre-leise" onClick={() => setAblauf((x) => !x)} aria-expanded={ablauf}>
          Wann passiert das?
        </button>
        <button type="button" className="kre-knopf" disabled={busy || readOnly || nurHost} title={nurHost ? "Das geht nur vom Host-Platz aus" : undefined} onClick={onWeiter} data-testid="kre-weiter">
          Weiter zu den Verträgen
        </button>
      </footer>
    </section>
  );
}
