"use client";

/**
 * Office-Reiter „Kabine“ (Entwurf PR 3090, `public/mockups/office-neu-22-12`): links die Binde, in der Mitte die Stimmung im Kader, rechts was
 * die Binde gebucht hat, was ein Wechsel kostet und das Postfach der Kabine.
 *
 * Alles kommt aus denselben Quellen wie die Kapitän-Ansicht der Team-Seite (`kapitaens-ansicht.ts`), den Spielerkarten (`form-moral-anzeige.ts`)
 * und den Forderungen; hier wird nichts gerechnet oder gebucht. Der Wechsel läuft über den Dialog „Kapitän wählen“ der Team-Seite.
 */

import { useMemo, useState } from "react";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import KapitaenWahl, { PortraitBild, TraitChips } from "@/app/foundation/team-modern/KapitaenWahl";
import { BcFormPfeil, BcMoralGesicht } from "@/components/foundation/broadcast";
import { restlaufzeit, laeuftMitDieserSaisonAus } from "@/lib/contracts/vertragslaufzeit";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { baueTeamPpEinsaetze } from "@/lib/foundation/team-pp-einsaetze";
import { baueFormMoralAnzeige, moralUrsachen } from "@/lib/lineups/form-moral-anzeige";
import { forderungsTitel, offeneForderungenVon, type ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { kapitaensKachel, kapitaensKandidaten, ton, vz, type KapitaensVerlaufZeile } from "@/lib/morale/kapitaens-ansicht";
import { anzahlGebuchterSpieltage } from "@/lib/morale/kapitaens-binde";
import { kapitaensPostfach } from "@/lib/morale/kapitaens-postfach";
import { KAPITAENS_ROLLEN_NAME } from "@/lib/morale/kapitaens-profil-rechner";
import { buildTeamPlayerDemandMap } from "@/lib/morale/player-demands-service";

import { SortKopf, SpielerZelle, sortiereZeilen, useSortierung } from "./office-liste";
import "./office-kabine.css";

/** Ursachen, die den ganzen Kader gleich treffen: sie stehen im Hover, nicht als „das bewegt gerade diesen Spieler“. */
const TEAMWEIT = new Set([
  "team_stimmung_wuensche",
  "kapitaen_aufrichten",
  "kapitaen_rueckhalt",
  "kapitaen_kabinenfrieden",
  "stable_positive_traits",
  "volatile_negative_traits",
  "team_success",
  "team_title_contender",
  "team_underperforming",
]);

/** Ältere Spielstände haben Gründe ohne Umlaute gebucht; nur die Anzeige, die Zahl bleibt. */
const lesbar = (text: string) =>
  text
    .replace(/erfuellt/g, "erfüllt")
    .replace(/Haerteres/g, "Härteres")
    .replace(/Teamkapitaen/g, "Teamkapitän")
    .replace(/Kapitaens/g, "Kapitäns")
    .replace(/Kapitaen/g, "Kapitän")
    .replace(/Traegt/g, "Trägt")
    .replace(/Einsaetze/g, "Einsätze")
    .replace(/Positive Traits/g, "positive Wesenszüge")
    .replace(/Negative Traits/g, "schwierige Wesenszüge")
    .replace(/positive Traits/g, "positive Wesenszüge")
    .replace(/negative Traits/g, "schwierige Wesenszüge");

/** Kurze Fassung für die Zeile; der volle Wortlaut aller Ursachen steht im Hover. */
function kurz(label: string): string {
  const text = lesbar(label);
  const druck = /^Forderung unter Druck: (\d+)\/(\d+) Einsätze/.exec(text);
  if (druck) return `Einsatzziel wackelt, ${druck[1]} von ${druck[2]}`;
  const erfuellt = /^Forderung erfüllt: (.+)$/.exec(text);
  if (erfuellt) return `Wunsch erfüllt: ${erfuellt[1]}`;
  return text
    .replace("Rolle passt zur relativen Teamposition", "Rolle passt zur Teamposition")
    .replace("Core-Spieler passt schwach zur Teamachse", "passt schwach zur Teamachse")
    .replace("Spielerstärke passt zur Teamachse", "Stärke passt zur Teamachse");
}

type Ton = "plus" | "minus" | "acht" | "nix";

type StimmungsZeile = {
  playerId: string;
  name: string;
  className: string;
  portrait: string | null;
  moral: number | null;
  formStufe: number | null;
  form: number | null;
  einsaetze: number;
  anlass: string;
  anlassTon: Ton;
  zusatz: string;
  hinweis: string;
  restlaufzeit: number;
  laeuftAus: boolean;
  willMehr: boolean;
};

type StimmungsSpalte = "name" | "moral" | "form" | "einsaetze" | "anlass" | "vertrag";
type VerlaufSpalte = "nr" | "gegner" | "punkte" | "form";

export type OfficeKabineProps = {
  gameState: GameState;
  teamId: string;
  saveId?: string | null;
  kannSchreiben: boolean;
  busy?: boolean;
  onKapitaen?: (playerId: string, rolle?: "kapitaen" | "vize") => void | Promise<void>;
};

export function OfficeKabine({ gameState, teamId, saveId = null, kannSchreiben, busy = false, onKapitaen }: OfficeKabineProps) {
  const [wahlOffen, setWahlOffen] = useState(false);
  const darf = kannSchreiben && typeof onKapitaen === "function";
  const kachel = useMemo(() => kapitaensKachel(gameState, teamId), [gameState, teamId]);
  const kandidaten = useMemo(() => kapitaensKandidaten(gameState, teamId), [gameState, teamId]);
  const gespielt = useMemo(() => anzahlGebuchterSpieltage(gameState), [gameState]);
  const team = gameState.teams.find((t) => t.teamId === teamId) ?? null;
  const portraitVon = (p: Player) => ({
    src: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath),
    initials: p.name.slice(0, 2).toUpperCase(),
  });
  const traegerId = kachel?.binde.traeger.id ?? null;
  const vizeId = kachel?.binde.vize?.id ?? null;

  const zeilen = useMemo<StimmungsZeile[]>(() => {
    const roster = gameState.rosters.filter((r) => r.teamId === teamId);
    const einsaetze = baueTeamPpEinsaetze(gameState, teamId);
    const spitzePp = Math.max(0, ...[...einsaetze.values()].map((e) => e.pp));
    let forderungen: Map<string, ForderungsAnzeige[]>;
    try {
      forderungen = new Map([...buildTeamPlayerDemandMap(gameState, teamId)].map(([id, d]) => [id, offeneForderungenVon(d)]));
    } catch {
      forderungen = new Map();
    }
    return roster.flatMap((eintrag) => {
      const p = gameState.players.find((x) => x.id === eintrag.playerId);
      if (!p) return [];
      const fm = baueFormMoralAnzeige(gameState, p.id);
      const moralZeile = (gameState.playerMoraleState ?? []).find((m) => m.playerId === p.id && m.teamId === teamId);
      const gruende = (
        moralZeile?.reasons?.length
          ? moralZeile.reasons.map((r) => ({ id: r.reasonId, label: r.label, delta: r.valueDelta }))
          : moralUrsachen(gameState, p.id, teamId, 8)
      ).filter((g) => Math.abs(g.delta) >= 0.5);
      // Was gerade bewegt: offener Trainings- oder Kapitänswunsch und wackelnde Zusagen zuerst, sonst die größte eigene Moral-Ursache.
      const offen = (forderungen.get(p.id) ?? []).find(
        (f) => f.demand.status === "at_risk" || f.demand.type === "training_mode" || f.demand.type === "captaincy",
      );
      const eigene = gruende.filter((g) => !TEAMWEIT.has(g.id)).sort((a, b) => Number(a.delta > 0) - Number(b.delta > 0) || Math.abs(b.delta) - Math.abs(a.delta));
      const pp = einsaetze.get(p.id)?.pp ?? 0;
      let anlass = "nichts Besonderes";
      let anlassTon: Ton = "nix";
      let zusatz = "";
      if (offen) {
        anlass =
          offen.demand.type === "training_mode" && typeof offen.demand.targetValue === "string"
            ? `wünscht ${offen.demand.targetValue === "hart" ? "hartes" : offen.demand.targetValue === "leicht" ? "leichtes" : "mittleres"} Training`
            : kurz(offen.kurz);
        anlassTon = "acht";
        zusatz = "offener Wunsch";
      } else if (eigene[0]) {
        anlass = kurz(eigene[0].label);
        anlassTon = eigene[0].delta < 0 ? "minus" : "plus";
        zusatz = `${vz(eigene[0].delta)} Moral`;
      } else if (spitzePp > 0 && pp === spitzePp) {
        anlass = "beste Player Points im Kader";
        anlassTon = "plus";
        zusatz = `${pp.toFixed(1).replace(".", ",")} PP`;
      }
      const hinweis = [
        ...(forderungen.get(p.id) ?? []).map((f) => lesbar(forderungsTitel(f))),
        ...[...gruende].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).map((g) => `${lesbar(g.label)} ${vz(g.delta)}`),
      ].join(" · ");
      return [
        {
          playerId: p.id,
          name: p.name,
          className: p.className ?? "",
          portrait: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath),
          moral: moralZeile ? Math.round(moralZeile.morale) : fm.moral != null ? Math.round(fm.moral) : null,
          formStufe: fm.formVerfuegbar ? fm.formStufe : null,
          form: fm.form != null ? Math.round(fm.form) : null,
          einsaetze: einsaetze.get(p.id)?.einsaetze ?? 0,
          anlass,
          anlassTon,
          zusatz,
          hinweis: hinweis || "Keine besonderen Ursachen.",
          restlaufzeit: restlaufzeit(eintrag, gameState),
          laeuftAus: laeuftMitDieserSaisonAus(eintrag, gameState),
          willMehr: moralZeile?.contractIntent === "demands_raise",
        },
      ];
    });
  }, [gameState, teamId]);

  const { sort, waehle } = useSortierung<StimmungsSpalte>({ spalte: "moral", abwaerts: false }, ["name", "moral", "anlass"]);
  const rang: Record<Ton, number> = { minus: 0, acht: 1, plus: 2, nix: 3 };
  const sortiert = sortiereZeilen(
    zeilen,
    (z) =>
      sort.spalte === "name"
        ? z.name
        : sort.spalte === "moral"
          ? z.moral
          : sort.spalte === "form"
            ? z.form
            : sort.spalte === "einsaetze"
              ? z.einsaetze
              : sort.spalte === "vertrag"
                ? z.restlaufzeit
                : rang[z.anlassTon],
    sort.abwaerts,
    (z) => z.name,
  );
  const moralWerte = zeilen.map((z) => z.moral).filter((v): v is number => v != null);
  const moralSchnitt = moralWerte.length ? Math.round(moralWerte.reduce((a, b) => a + b, 0) / moralWerte.length) : null;

  const postfach = useMemo(
    () => (team ? kapitaensPostfach({ gameState, saveId: saveId ?? "", teamId, shortCode: team.shortCode, aktiv: true, createdAt: "" }) : []),
    [gameState, saveId, teamId, team],
  );

  const verlaufStart = (kachel?.verlauf.length ?? 0) > 6;
  const vs = useSortierung<VerlaufSpalte>({ spalte: "nr", abwaerts: verlaufStart }, ["gegner"]);
  const gegnerName = (id: string | null) => (id ? (gameState.teams.find((t) => t.teamId === id)?.name ?? id) : "Vierergruppe");
  const verlauf = sortiereZeilen<KapitaensVerlaufZeile>(
    kachel?.verlauf ?? [],
    (z) =>
      vs.sort.spalte === "nr"
        ? z.nr
        : vs.sort.spalte === "gegner"
          ? gegnerName(z.gegnerTeamId)
          : vs.sort.spalte === "form"
            ? z.form
            : z.eigenePunkte != null && z.gegnerPunkte != null
              ? z.eigenePunkte - z.gegnerPunkte
              : null,
    vs.sort.abwaerts,
    (z) => String(z.nr).padStart(3, "0"),
  );

  const binde = kachel?.binde ?? null;
  const traeger = binde?.traeger ?? null;
  const farbe = traeger ? klassenKartenfarbe(traeger.className ?? "")?.farbe : undefined;
  const rolle = binde ? KAPITAENS_ROLLEN_NAME[binde.traegerProfil.rolle] : "";
  const andere = kandidaten.filter((k) => k.playerId !== traegerId).slice(0, 3);
  const zaehler = kachel?.zaehler;
  const saisonNr = Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 1);
  const wertKlasse = (x: number) => (ton(x) === "plus" ? "is-gruen" : ton(x) === "minus" ? "is-rot" : "");

  return (
    <div className="ov okb" data-testid="office-kabine">
      <section className="ov-tafel okb-binde" aria-label="Kapitän">
        <header>
          <h2>Kapitän</h2>
          <small>{binde?.vorschlag ? "Vorschlag, noch nicht ernannt" : `für Saison ${saisonNr} gewählt`}</small>
          <span className="ov-schild" data-bc-tip="Dieselbe Binde steht auf der Team-Seite im Reiter Kapitän.">
            auch unter Team
          </span>
        </header>
        {traeger && binde && kachel ? (
          <>
            <div className="okb-kopf">
              <PortraitBild portrait={portraitVon(traeger)} className="kachel" />
              <div>
                <h3 style={farbe ? { color: farbe } : undefined}>{traeger.name}</h3>
                <p>
                  {[traeger.className, traeger.race, rolle].filter(Boolean).join(" · ")}
                </p>
                <div className="okb-marken">
                  <TraitChips player={traeger} />
                </div>
              </div>
            </div>
            <p className="okb-vize">
              {kachel.vertretungText ? <b>{kachel.vertretungText}. </b> : null}
              {kachel.vize ? (
                <>
                  <b>Vize {kachel.vize.name}</b> {kachel.vize.satz}
                </>
              ) : (
                "Noch kein Vize gewählt."
              )}
            </p>
            <p className="ov-zw">
              <span>Was die Binde kann</span>
              <small>
                Summe <b>{vz(kachel.summeMitVize)}</b>
                {binde.vize && !binde.vertretung ? " mit Vize" : ""}
              </small>
            </p>
            <ul className="okb-wirkungen" data-testid="office-kabine-wirkungen">
              {kachel.zeilen.map((w) => (
                <li key={w.key} data-bc-tip={`${w.name}: ${w.kurz}${w.herleitung ? ` · ${w.herleitung}` : ""}`}>
                  <span>
                    <b className={w.wertung ? "is-wertung" : ""}>{w.name}</b>
                    <small>{w.text}</small>
                  </span>
                  <i aria-hidden="true">
                    <u
                      className={w.stufe < 0 ? "is-minus" : w.wertung ? "is-wertung" : ""}
                      style={{ width: `${Math.min(100, (Math.abs(w.stufe) / 5) * 100)}%` }}
                    />
                  </i>
                  <em className={w.stufe < 0 ? "is-minus" : w.wertung ? "is-wertung" : "is-plus"}>{vz(w.stufe)}</em>
                </li>
              ))}
            </ul>
            <p className="ov-zw">
              <span>Wer es sonst könnte</span>
              <small>Summe der Wirkungen</small>
            </p>
            <ul className="ol-zeilen okb-andere">
              {andere.map((k) => (
                <li key={k.playerId}>
                  <span>
                    <SpielerZelle name={k.name} portrait={getPlayerPortraitBrowserUrl(k.player.id, k.player.portraitUrl, k.player.portraitPath)} className={k.player.className ?? ""}>
                      {k.playerId === vizeId ? <i className="ol-mk">V</i> : null}
                    </SpielerZelle>
                  </span>
                  <b>{vz(k.summe)}</b>
                </li>
              ))}
            </ul>
            <div className="okb-wechsel">
              <div>
                <h3>{binde.vorschlag ? "Kapitän ernennen" : "Kapitän wechseln"}</h3>
                <small>
                  {kachel.wechsel.moeglich || binde.vorschlag || gespielt === 0
                    ? "Einmal je Saison, kostet kein Geld."
                    : "Der Wechsel dieser Saison ist verbraucht."}
                </small>
              </div>
              {binde.vorschlag && darf ? (
                <button type="button" className="ov-chip is-gold" disabled={busy} onClick={() => void onKapitaen?.(traeger.id)} data-testid="office-kabine-ernennen">
                  {traeger.name} ernennen
                </button>
              ) : null}
              <button
                type="button"
                className="ov-chip"
                disabled={!darf || busy}
                onClick={() => setWahlOffen(true)}
                data-testid="office-kabine-wechseln"
              >
                {binde.vorschlag ? "Anderen wählen" : "wechseln"}
              </button>
            </div>
          </>
        ) : (
          <p className="ol-nix">Erst nach den Käufen stehen Kapitäns-Kandidaten bereit.</p>
        )}
      </section>

      <section className="ov-tafel okb-stimmung" aria-label="Stimmung in der Kabine">
        <header>
          <h2>Stimmung in der Kabine</h2>
          <small>wer zufrieden ist und was jeden bewegt</small>
          <span className="ov-schild">Moral im Schnitt {moralSchnitt ?? "–"}</span>
        </header>
        <div className="ol-rahmen">
          <table className="ol-tabelle" style={{ ["--ol-n" as string]: zeilen.length }} data-testid="office-kabine-tabelle">
            <thead>
              <tr>
                <SortKopf spalte="name" sort={sort} waehle={waehle} klasse="is-links">Spieler</SortKopf>
                <SortKopf spalte="moral" sort={sort} waehle={waehle} klasse="is-mitte">Moral</SortKopf>
                <SortKopf spalte="form" sort={sort} waehle={waehle} klasse="is-mitte">Form</SortKopf>
                <SortKopf spalte="einsaetze" sort={sort} waehle={waehle}>Einsätze</SortKopf>
                <SortKopf spalte="anlass" sort={sort} waehle={waehle} klasse="is-links" hinweis="Sortiert nach: Ärger zuerst, dann offene Wünsche, dann Gutes.">
                  Was die Spieler bewegt
                </SortKopf>
                <SortKopf spalte="vertrag" sort={sort} waehle={waehle}>Vertrag</SortKopf>
              </tr>
            </thead>
            <tbody>
              {sortiert.map((z) => (
                <tr key={z.playerId} data-testid="office-kabine-zeile">
                  <td className="is-links">
                    <SpielerZelle name={z.name} portrait={z.portrait} className={z.className}>
                      {z.playerId === traegerId ? <i className="ol-mk is-kapitaen">K</i> : z.playerId === vizeId ? <i className="ol-mk">V</i> : null}
                    </SpielerZelle>
                  </td>
                  <td className="is-mitte">{z.moral == null ? <span className="ol-nix">–</span> : <BcMoralGesicht wert={z.moral} />}</td>
                  <td className="is-mitte">
                    {z.formStufe == null ? <span className="ol-nix">–</span> : <BcFormPfeil stufe={z.formStufe} titel={z.form != null ? `Form ${z.form}` : undefined} />}
                  </td>
                  <td>
                    {z.einsaetze}
                    <small>von {gespielt * 2}</small>
                  </td>
                  <td className="is-links okb-anlass" data-bc-tip={z.hinweis}>
                    <b className={`is-${z.anlassTon}`}>{z.anlass}</b>
                    {z.zusatz ? <small>{z.zusatz}</small> : null}
                  </td>
                  <td data-bc-tip={z.willMehr ? "Will beim nächsten Vertrag mehr Gehalt." : undefined}>
                    {z.laeuftAus ? "läuft aus" : `noch ${z.restlaufzeit} Saisons`}
                    {z.willMehr ? <small>will mehr</small> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ov-tafel okb-wirkt" aria-label="Was die Binde bewirkt hat">
        <header>
          <h2>Was die Binde bewirkt hat</h2>
          <small>gebucht, nicht gewürfelt</small>
        </header>
        {zaehler ? (
          <div className="ov-zwei okb-zaehler">
            <div className="ov-box" data-bc-tip={`Punkte jetzt im Kader (${zaehler.spieler} Spieler): Rückhalt, Kabinenfrieden, Aufrichten.`}>
              <span>Moral gepuffert</span>
              <b className={wertKlasse(zaehler.moralGepuffert)}>{vz(zaehler.moralGepuffert)}</b>
              <em>Punkte im Kader</em>
            </div>
            <div className="ov-box" data-bc-tip={`Punkte in ${zaehler.formDisziplinen} von ${zaehler.disziplinen} Disziplinen.`}>
              <span>Form gebucht</span>
              <b className={wertKlasse(zaehler.formGebucht)}>{vz(zaehler.formGebucht)}</b>
              <em>Punkte in der Wertung</em>
            </div>
            <div className="ov-box" data-bc-tip={zaehler.druckJetzt != null ? `Der Druck des Vorstands steht bei ${zaehler.druckJetzt.toFixed(1).replace(".", ",")}.` : "Draht zum Vorstand"}>
              <span>Vorstands-Druck</span>
              <b className={wertKlasse(zaehler.vorstand)}>{vz(-zaehler.vorstand)}</b>
              <em>Draht zum Vorstand</em>
            </div>
            <div className="ov-box" data-bc-tip="Posten „Kapitän“ beim Werbegeld.">
              <span>Werbegeld</span>
              <b className={wertKlasse(zaehler.werbegeld)}>{vz(zaehler.werbegeld)}</b>
              <em>Punkte Team-Anteil</em>
            </div>
          </div>
        ) : null}
        <p className="ov-zw">
          <span>Spieltag für Spieltag</span>
        </p>
        {verlauf.length === 0 ? (
          <p className="ol-nix okb-leer" data-testid="office-kabine-verlauf-leer">
            Noch kein Spieltag gebucht. Nach jedem Spieltag steht hier, was die Binde gebucht hat.
          </p>
        ) : (
          <div className="okb-verlauf">
            <table className="okb-vt" data-testid="office-kabine-verlauf">
              <thead>
                <tr>
                  <SortKopf spalte="nr" sort={vs.sort} waehle={vs.waehle}>ST</SortKopf>
                  <SortKopf spalte="gegner" sort={vs.sort} waehle={vs.waehle} klasse="is-links">Gegner</SortKopf>
                  <SortKopf spalte="punkte" sort={vs.sort} waehle={vs.waehle}>Erg.</SortKopf>
                  <SortKopf spalte="form" sort={vs.sort} waehle={vs.waehle}>Form</SortKopf>
                  <th className="is-links">Wirkung</th>
                </tr>
              </thead>
              <tbody>
                {verlauf.map((z) => {
                  const logo = z.gegnerTeamId ? gameState.teams.find((t) => t.teamId === z.gegnerTeamId) : null;
                  const l = logo ? getTeamLogoModel(logo, { variant: "thumb" }) : null;
                  return (
                    <tr key={z.matchdayId}>
                      <td>{z.nr}</td>
                      <td className="is-links" data-bc-tip={z.vertretung ? `${z.traeger} trug die Binde als Vize.` : z.rivale ? "Rivalen-Duell" : undefined}>
                        {l?.src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={l.src} alt="" />
                        ) : null}
                        {gegnerName(z.gegnerTeamId)}
                      </td>
                      <td>{z.eigenePunkte != null && z.gegnerPunkte != null ? `${z.eigenePunkte}:${z.gegnerPunkte}` : "–"}</td>
                      <td className={z.form > 0 ? "is-plus" : "ol-nix"}>{vz(z.form)}</td>
                      <td className="is-links okb-chips">
                        {z.chips.length ? (
                          z.chips.map((c, i) => (
                            <span key={`${c.text}-${i}`} className={`ov-chip ${c.art === "n" ? "is-zu" : c.art === "m" ? "is-gut" : ""}`}>
                              {c.text}
                            </span>
                          ))
                        ) : (
                          <span className="ol-nix">keine Form-Wirkung</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="ov-zw">
          <span>Wechsel mitten in der Saison</span>
        </p>
        <ul className="ol-zeilen">
          <li>
            <span>Wie oft</span>
            <b>einmal je Saison{kachel ? ` · ${kachel.wechsel.moeglich || gespielt === 0 ? "noch möglich" : "verbraucht"}` : ""}</b>
          </li>
          <li>
            <span>Unruhe im Kader</span>
            <b className="is-minus">−3 Moral für zwei Spieltage</b>
          </li>
          <li>
            <span>Der Neue</span>
            <b>wirkt am ersten Spieltag nur halb</b>
          </li>
          <li data-bc-tip="Diven, Selbstverliebte und Ehrgeizige verlieren 12 bis 15.">
            <span>Der Abgesetzte</span>
            <b className="is-minus">−5 Moral, Ehrgeizige bis −15</b>
          </li>
        </ul>
        {postfach.length ? (
          <>
            <p className="ov-zw">
              <span>Postfach der Kabine</span>
            </p>
            <div className="okb-post">
              {postfach.slice(0, 2).map((p) => (
                <div key={p.itemId} className="okb-brief">
                  <div>
                    <h3>{p.title}</h3>
                    <small>{p.description}</small>
                  </div>
                  <span className={`ov-chip ${p.status === "open" ? "is-warn" : ""}`}>{p.status === "open" ? "offen" : "erledigt"}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>

      <KapitaenWahl
        offen={wahlOffen}
        gameState={gameState}
        teamId={teamId}
        darfWaehlen={darf}
        busy={busy}
        portraitVon={portraitVon}
        onSchliessen={() => setWahlOffen(false)}
        onWaehlen={async (playerId, wahlRolle) => {
          await onKapitaen?.(playerId, wahlRolle);
        }}
      />
    </div>
  );
}
