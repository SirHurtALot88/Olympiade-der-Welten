"use client";

/**
 * REITER „KAPITÄN“ DER TEAM-SEITE (07.12., Mockup `public/mockups/kapitaen-07-12.html?ansicht=kachel`).
 *
 * Links die Binde (Traeger, Vize, wirksame Stufen), Mitte was die Binde in dieser Saison gebucht hat (Zaehler und sortierbarer Verlauf je
 * Spieltag aus `seasonState.kapitaensBilanz`), rechts das Postfach der Kabine und der Preis eines Wechsels. Jede Zahl aus
 * `lib/morale/kapitaens-ansicht.ts` (gezeigt = gebucht). Fremde Teams sehen dieselbe Kachel im Lesemodus.
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useMemo, useState } from "react";
import type { SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";

import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kapitaensKachel, ton, vz, type KapitaensVerlaufZeile } from "@/lib/morale/kapitaens-ansicht";
import { kapitaenAltFormel } from "@/lib/morale/kapitaens-binde";
import { kapitaensPostfach } from "@/lib/morale/kapitaens-postfach";
import { KAPITAENS_ROLLEN_NAME } from "@/lib/morale/kapitaens-profil-rechner";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { SpielerBildLink, TeamBildLink } from "@/app/foundation/shared/ProfilBild";

import { KlasseMarke, PortraitBild, TraitChips } from "./KapitaenWahl";
import "./kapitaen.css";

type Portrait = { src: string | null; initials: string };

function Balken({ stufe, wertung }: { stufe: number; wertung: boolean }) {
  const null_ = (2 / 7) * 100;
  const breite = (Math.abs(stufe) / 7) * 100;
  return (
    <div className="kpt-bk" aria-hidden>
      <i className={stufe < 0 ? "neg" : wertung ? "wert" : undefined} style={{ left: `${stufe < 0 ? null_ - breite : null_}%`, width: `${breite}%` }} />
    </div>
  );
}

type VSort = "nr" | "gegner" | "punkte" | "form" | "traeger";

export default function TeamKapitaen({
  gameState,
  teamId,
  saveId,
  eigenesTeam,
  portraitVon,
  onWechseln,
  onErnennen,
  kopfZeile,
}: {
  gameState: GameState;
  teamId: string;
  saveId: string | null;
  eigenesTeam: boolean;
  portraitVon: (player: Player) => Portrait;
  onWechseln?: () => void;
  /** Nimmt den Vorschlag der Binde als Kapitän an (nur solange noch niemand ernannt ist). */
  onErnennen?: (playerId: string) => void | Promise<void>;
  /** Kennzahlen der Seite in der zweiten Kopfzeile; ohne sie stehen die Zahlen auf der Seite. */
  kopfZeile?: SeitenKopfZeile;
}) {
  const kachel = useMemo(() => kapitaensKachel(gameState, teamId), [gameState, teamId]);
  const alt = useMemo(() => (kapitaensProfilAktiv(gameState) ? null : kapitaenAltFormel(gameState, teamId)), [gameState, teamId]);
  const [vsort, setVsort] = useState<{ key: VSort; ab: boolean }>({ key: "nr", ab: false });
  const team = gameState.teams.find((t) => t.teamId === teamId) ?? null;
  const post = useMemo(
    () => (team ? kapitaensPostfach({ gameState, saveId: saveId ?? "", teamId, shortCode: team.shortCode, aktiv: true, createdAt: "" }) : []),
    [gameState, saveId, teamId, team],
  );
  if (!kapitaensProfilAktiv(gameState)) {
    return (
      <div className="kpt kpt-kachel-leer" data-testid="team-kapitaen-alt">
        {kopfZeile?.([])}
        {alt ? (
          <section className="kpt-tafel kpt-tk" data-testid="team-kapitaen-alt-traeger">
            <div className="kpt-tk-kopf">
              <SpielerBildLink id={alt.kapitaen.id}><PortraitBild portrait={portraitVon(alt.kapitaen)} className="kachel" /></SpielerBildLink>
              <div>
                <span className="kpt-gk">{alt.vorschlag ? "Vorschlag (noch nicht ernannt)" : "Saison-Kapitän"}</span>
                <h2>
                  <span className="kpt-binde">K</span>
                  <SpielerLink id={alt.kapitaen.id}>{alt.kapitaen.name}</SpielerLink>
                </h2>
                <div className="zeile">
                  <KlasseMarke player={alt.kapitaen} />
                </div>
              </div>
            </div>
            {alt.vize ? (
              <p>
                <span className="kpt-gk">Vize-Kapitän</span> <b><SpielerLink id={alt.vize.id}>{alt.vize.name}</SpielerLink></b>
              </p>
            ) : null}
          </section>
        ) : null}
        <small className="kpt-alt-hinweis">In dieser Saison rechnet der Saison-Kapitän noch mit der alten Führungsformel (Moral-Puffer und Vorstands-Dämpfung). Das Profil aus acht Wirkungen gilt ab dem nächsten Saisonwechsel.</small>
        {onWechseln ? (
          <button type="button" className="kpt-knopf" onClick={onWechseln}>
            Kapitän wählen
          </button>
        ) : null}
      </div>
    );
  }
  if (!kachel) {
    return (
      <div className="kpt kpt-kachel-leer" data-testid="team-kapitaen-leer">
        {kopfZeile?.([])}
        <p>Kein Kader, keine Binde.</p>
      </div>
    );
  }
  const { binde, zaehler } = kachel;
  const sortiert = kachel.verlauf.slice().sort((a, b) => {
    const wert = (z: KapitaensVerlaufZeile): number | string =>
      vsort.key === "nr" ? z.nr : vsort.key === "gegner" ? gegnerName(gameState, z.gegnerTeamId) : vsort.key === "punkte" ? (z.eigenePunkte ?? -1) - (z.gegnerPunkte ?? 0) : vsort.key === "form" ? z.form : z.traeger;
    const x = wert(a);
    const y = wert(b);
    const c = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
    return vsort.ab ? -c : c;
  });
  const kopf = (key: VSort, text: string, breite?: string) => (
    <th style={breite ? { width: breite } : undefined} aria-sort={vsort.key === key ? (vsort.ab ? "descending" : "ascending") : undefined}>
      <button type="button" onClick={() => setVsort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: key !== "nr" }))}>
        {text}
      </button>
    </th>
  );
  const druckOhne = zaehler.druckJetzt != null ? zaehler.druckJetzt + zaehler.vorstand : null;

  return (
    <div className="kpt kpt-kachel" data-testid="team-kapitaen">
      {kopfZeile?.([
        { id: "moral", label: "Moral gepuffert", gross: vz(zaehler.moralGepuffert), klein: "Punkte im Kader", titel: `Punkte jetzt im Kader (${zaehler.spieler} Spieler): Rückhalt, Kabinenfrieden, Aufrichten.`, testId: "team-kachel-moral" },
        { id: "form", label: "Form gebucht", gross: vz(zaehler.formGebucht), klein: "Punkte", titel: `Punkte in ${zaehler.formDisziplinen} von ${zaehler.disziplinen} Disziplinen.`, testId: "team-kachel-form" },
        {
          id: "druck",
          label: "Vorstands-Druck",
          gross: vz(-zaehler.vorstand),
          klein: "Draht zum Vorstand",
          titel: zaehler.druckJetzt != null && druckOhne != null ? `Jetzt ${zaehler.druckJetzt.toFixed(1).replace(".", ",")} statt ${druckOhne.toFixed(1).replace(".", ",")}.` : "Draht zum Vorstand.",
          testId: "team-kachel-druck",
        },
        kachel.werbeStar
          ? { id: "werbegeld", label: "Werbe-Ärger", gross: `${vz(-zaehler.werbegeld * 5, 0)} %`, klein: "bei „Verein nimmt mehr“", titel: "Strahlkraft dämpft den Moral-Ärger aus einem hohen Werbesatz. Geld bringt sie nicht.", testId: "team-kachel-werbegeld" }
          : { id: "werbegeld", label: "Werbegeld", gross: vz(zaehler.werbegeld), klein: "Punkte Team-Anteil", titel: "Punkte Team-Anteil (Posten „Kapitän“).", testId: "team-kachel-werbegeld" },
      ])}
      {/* Sprungziel von „Kapitän ernennen“: hier wird gewählt, die Karte leuchtet beim Ankommen auf. */}
      <section className="kpt-tafel kpt-tk" id="foundation-teams-captain-picker">
        <div className="kpt-tk-kopf">
          <SpielerBildLink id={binde.traeger.id}><PortraitBild portrait={portraitVon(binde.traeger)} className="kachel" /></SpielerBildLink>
          <div>
            <span className="kpt-gk">{binde.vertretung ? "Vize trägt die Binde" : binde.vorschlag ? "Vorschlag (noch nicht ernannt)" : `Saison-${kachel.titel}`}</span>
            <h2>
              <span className="kpt-binde">K</span>
              <SpielerLink id={binde.traeger.id}>{binde.traeger.name}</SpielerLink>
            </h2>
            <div className="zeile">
              <KlasseMarke player={binde.traeger} />
              <span className="kpt-rolle">{KAPITAENS_ROLLEN_NAME[binde.traegerProfil.rolle]}</span>
              {binde.halb ? <span className="kpt-trait n">erster Spieltag: halb</span> : null}
            </div>
            <div className="zeile">
              <TraitChips player={binde.traeger} />
            </div>
          </div>
        </div>
        {kachel.vize && binde.vize ? (
          <div className="kpt-vize">
            <SpielerBildLink id={(binde.vertretung ? binde.kapitaen : binde.vize).id}><PortraitBild portrait={portraitVon(binde.vertretung ? binde.kapitaen : binde.vize)} className="mini" /></SpielerBildLink>
            <div>
              <span className="kpt-gk">{binde.vertretung ? "Kapitän fällt aus" : "Vize-Kapitän"}</span>
              <br />
              {binde.vertretung ? (
                <b>{kachel.vertretungText}</b>
              ) : (
                <>
                  <b><SpielerLink id={binde.vize.id}>{kachel.vize.name}</SpielerLink></b> · {kachel.vize.rolleName} · {kachel.vize.satz}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="kpt-vize">
            <div>
              <span className="kpt-gk">Vize-Kapitän</span>
              <br />
              Noch kein Vize. Ein Vize gibt die Hälfte der eigenen besten Wirkung dazu und trägt die Binde, wenn der Kapitän ausfällt.
            </div>
          </div>
        )}
        <div className="kpt-tk-wirk">
          {kachel.zeilen.map((z) => (
            <div className="kpt-wz" key={z.key} title={z.herleitung}>
              <b className={`n${z.wertung ? " wertung" : ""}`}>{z.name}</b>
              <Balken stufe={z.stufe} wertung={z.wertung} />
              <span className={`st kpt-t ${z.ton}`}>{vz(z.stufe)}</span>
              <span className="eff kpt-t">{z.text}</span>
            </div>
          ))}
        </div>
        <div className="kpt-tk-fuss">
          {/* Prüf-Durchgang 16.12., b7: „Weiter: Kapitän ernennen“ führte hierher, aber es gab nur „wechseln“.
              Solange nur ein Vorschlag steht, ist das Ernennen der Hauptknopf. */}
          {eigenesTeam && onErnennen && binde.vorschlag ? (
            <button type="button" className="kpt-knopf haupt" onClick={() => void onErnennen(binde.traeger.id)} data-testid="team-kapitaen-vorschlag-ernennen">
              {binde.traeger.name} ernennen
            </button>
          ) : null}
          {eigenesTeam && onWechseln ? (
            <button type="button" className="kpt-knopf" onClick={onWechseln} data-testid="team-kapitaen-kachel-wechseln">
              {binde.vorschlag ? "Anderen wählen" : "Kapitän wechseln"}
            </button>
          ) : null}
          <span>
            Summe <b className="kpt-t kpt-summe">{vz(kachel.summeMitVize)}</b>
            {binde.vize && !binde.vertretung ? " mit Vize" : ""}. Gold zählt als Form in der Wertung, der Rest wirkt auf Moral, Vorstand, Werbegeld und Erschöpfung.
          </span>
        </div>
      </section>

      <section className="kpt-tafel">
        <h3>Was die Binde in dieser Saison bewirkt hat</h3>
        <p>Jeder Eintrag ist eine gebuchte Wirkung aus dem Profil. Nichts davon wird gewürfelt.</p>
        {kopfZeile ? null : (
          <div className="kpt-zaehler">
            <div>
              <span className="kpt-gk">Moral gepuffert</span>
              <b className={`kpt-t ${ton(zaehler.moralGepuffert)}`}>{vz(zaehler.moralGepuffert)}</b>
              <small>Punkte jetzt im Kader ({zaehler.spieler} Spieler): Rückhalt, Kabinenfrieden, Aufrichten</small>
            </div>
            <div>
              <span className="kpt-gk">Form gebucht</span>
              <b className="kpt-t wertung">{vz(zaehler.formGebucht)}</b>
              <small>
                Punkte in {zaehler.formDisziplinen} von {zaehler.disziplinen} Disziplinen
              </small>
            </div>
            <div>
              <span className="kpt-gk">Vorstands-Druck</span>
              <b className={`kpt-t ${ton(zaehler.vorstand)}`}>{vz(-zaehler.vorstand)}</b>
              <small>{zaehler.druckJetzt != null && druckOhne != null ? `jetzt ${zaehler.druckJetzt.toFixed(1).replace(".", ",")} statt ${druckOhne.toFixed(1).replace(".", ",")}` : "Draht zum Vorstand"}</small>
            </div>
            <div>
              <span className="kpt-gk">{kachel.werbeStar ? "Werbe-Ärger" : "Werbegeld"}</span>
              <b className={`kpt-t ${ton(zaehler.werbegeld)}`}>{kachel.werbeStar ? `${vz(-zaehler.werbegeld * 5, 0)} %` : vz(zaehler.werbegeld)}</b>
              <small>{kachel.werbeStar ? "bei „Verein nimmt mehr“" : "Punkte Team-Anteil (Posten „Kapitän“)"}</small>
            </div>
          </div>
        )}
        {kachel.verlauf.length === 0 ? (
          <p className="kpt-leer" data-testid="team-kapitaen-verlauf-leer">
            Noch kein Spieltag gebucht. Nach jedem Spieltag steht hier, was die Binde in jeder Disziplin gebucht hat.
          </p>
        ) : (
          <table className="kpt-vt" data-testid="team-kapitaen-verlauf">
            <thead>
              <tr>
                {kopf("nr", "Spieltag", "var(--kpt-vt-nr)")}
                {kopf("gegner", "Gegner", "var(--kpt-vt-geg)")}
                {kopf("punkte", "Ergebnis", "var(--kpt-vt-erg)")}
                {kopf("form", "Form", "var(--kpt-vt-form)")}
                {kopf("traeger", "Binde", "var(--kpt-vt-binde)")}
                <th>Wirkungen der Binde</th>
              </tr>
            </thead>
            <tbody>
              {sortiert.map((z) => {
                const logo = z.gegnerTeamId ? gameState.teams.find((t) => t.teamId === z.gegnerTeamId) : null;
                const l = logo ? getTeamLogoModel(logo, { variant: "thumb" }) : null;
                const erg = z.eigenePunkte != null && z.gegnerPunkte != null ? `${z.eigenePunkte}:${z.gegnerPunkte}` : "—";
                const ergTon = z.eigenePunkte != null && z.gegnerPunkte != null ? (z.eigenePunkte > z.gegnerPunkte ? "plus" : z.eigenePunkte < z.gegnerPunkte ? "minus" : "") : "";
                return (
                  <tr key={z.matchdayId}>
                    <td className="z kpt-t">{z.nr}</td>
                    <td>
                      <div className="geg">
                        {l?.src ? <TeamBildLink id={z.gegnerTeamId}><OptimizedMediaImage src={l.src} alt="" className="" loading="eager" fallback={<></>} /></TeamBildLink> : null}
                        <div>
                          <TeamLink id={z.gegnerTeamId}>{gegnerName(gameState, z.gegnerTeamId)}</TeamLink>
                          {z.rivale ? <small>Rivale</small> : null}
                        </div>
                      </div>
                    </td>
                    <td className={`z kpt-t ${ergTon}`}>{erg}</td>
                    <td className={`z kpt-t ${z.form > 0 ? "wertung" : "null"}`}>{vz(z.form)}</td>
                    <td>{z.vertretung ? `${z.traeger} (Vize)` : z.traeger}</td>
                    <td>
                      {z.chips.length ? (
                        z.chips.map((c) => (
                          <span key={c.text} className={`kpt-mo ${c.art}`}>
                            {c.text}
                          </span>
                        ))
                      ) : (
                        <span className="null">keine Form-Wirkung</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="kpt-tafel">
        <h3>Postfach der Kabine</h3>
        <div className="kpt-post">
          {post.map((p) => (
            <div className="kpt-brief" key={p.itemId}>
              <span className="kpt-gk">
                <span>{POST_ART[p.source] ?? "Binde"}</span>
              </span>
              <b>{p.title}</b>
              {p.description}
            </div>
          ))}
        </div>
        <div className="kpt-kosten">
          <span className="kpt-gk">Wechsel mitten in der Saison</span>
          <ul>
            <li>einmal je Saison, kostet kein Geld ({kachel.wechsel.moeglich ? "noch möglich" : "verbraucht"})</li>
            <li>Unruhe: ganzer Kader −3 Moral für zwei Spieltage</li>
            <li>der Neue wirkt am ersten Spieltag nur halb</li>
            <li>der Abgesetzte verliert Moral (−5, Diven, Selbstverliebte und Ehrgeizige −12 bis −15)</li>
          </ul>
        </div>
      </section>
    </div>
  );
}

function gegnerName(gameState: GameState, teamId: string | null): string {
  if (!teamId) return "Vierergruppe";
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
}

const POST_ART: Record<string, string> = {
  team_captain_missing: "Binde",
  team_captain_auto: "Binde · automatisch",
  team_captain_vertretung: "Vertretung",
  team_captain_aufrichten: "Niederlage · Aufrichten",
  team_captain_wechsel: "Wechsel",
};
