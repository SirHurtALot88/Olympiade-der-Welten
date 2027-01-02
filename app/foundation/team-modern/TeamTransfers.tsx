"use client";

/**
 * REITER TRANSFERS = TRANSFERCHRONIK (19.12., Scheibe CH1, Mockup `public/mockups/transferchronik-guv-19-12.html`).
 * Zwei Ebenen: 1. Saison-Kachel wählen (oder „Alle Saisons“), 2. Zugänge und Abgänge dieser Saison links, Mini-GuV rechts.
 * Erklärungen stehen nur im Hover (`title`), nicht als Textblock.
 *
 * Rechenstelle: `lib/foundation/transfer-chronik.ts` (Transfers aus `transferHistory`, Geld aus dem Kontoauszug, Kasse = `team.cash`).
 * Alle Wechsel sind öffentlich; Kasse und Betriebsergebnis zeigt nur das eigene Team, bei fremden Teams steht der Ablöse-Saldo.
 * Ablösen und Gehalt tragen die Stufenfarbe 10/20/40/20/10 im Vergleich zu allen Wechseln derselben Saison in der Liga (`transferFarbSkala`).
 * Handgeld, Ausbildungsanteil, Schatten-Klubs und der Kontinent-Filter fehlen bewusst: es gibt dafür noch keine Daten; die Kachel
 * „Herkunft und Ziel“ ist die Stelle dafür.
 */
import { JeSpieltag } from "@/components/ui/GameTerm";
import { transferGeldSofortAktivFuer } from "@/lib/resolve/transfer-geld-sofort";
import { verkaufsWort } from "@/lib/market/vormerk-anzeige";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useMemo, useState } from "react";
import type { SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";

import KlassenFarbTag, { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { stufenFarbe, stufenKlasse, stufenSchwellenAusPool, type StufenFarbe, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";
import type { TransferFarbSkala, TransferZeile } from "@/lib/foundation/team-seiten-ansichten";
import {
  ART_HOVER,
  GUV_GRUPPEN,
  baueTransferChronik,
  chronikArt,
  chronikFenster,
  chronikFensterSortierwert,
  chronikMitteSpieltag,
  herkunftVon,
  type ChronikGuvZeile,
  type ChronikSaison,
  type Herkunft,
} from "@/lib/foundation/transfer-chronik";
import type { VormerkAnzeige } from "@/lib/market/vormerk-anzeige";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { Delta, formatDelta } from "@/components/foundation/broadcast/Delta";
import { NamenLink, useZeilenWahl, TeamLink } from "@/components/foundation/broadcast";
import { de } from "../transfermarkt-modern/tm-format";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { TeamBildLink } from "@/app/foundation/shared/ProfilBild";

type Daten = TransferZeile & { mwHeute: number | null; aenderung: number | null; klasse: string | null; sortFenster: number; fenster: string; artText: ReturnType<typeof chronikArt> };

const STUFEN_TEXT: Record<StufenFarbe, string> = {
  blau: "bestes Zehntel",
  gruen: "gut (nächste 20 %)",
  gelb: "Mittelfeld",
  orange: "schwach (20 %)",
  rot: "schlechtestes Zehntel",
};

/** Farbklasse plus Hover-Satz; ohne Wert oder ohne Vergleichsfeld nichts. `vorzeichen` -1 dreht Kosten (niedrig = gut). */
function stufe(wert: number | null, vorzeichen: 1 | -1, skala: StufenSchwellenSpalte | null, was: string, vergleich: string): { klasse?: string; title?: string } {
  if (wert == null || wert <= 0) return {};
  const f = stufenFarbe(wert * vorzeichen, skala);
  if (!f) return {};
  return { klasse: stufenKlasse(f), title: `${was} im Vergleich zu ${vergleich}: ${STUFEN_TEXT[f]}` };
}

/** Stufenfarbe eines Werts im Pool aller Teams der Saison (hoch = gut, bei Kosten gedreht). */
function poolStufe(wert: number, pool: readonly number[], vorzeichen: 1 | -1): StufenFarbe | null {
  const skala = stufenSchwellenAusPool(pool.map((w) => w * vorzeichen));
  return stufenFarbe(wert * vorzeichen, skala);
}

const fv = (x: number) => formatDelta(x, 1);
const f1 = (x: number) => (x < 0 ? "−" : "") + de(Math.abs(x));

function Partner({ z, teams }: { z: TransferZeile; teams: Map<string, Team> }) {
  const team = z.vonAn.teamId ? teams.get(z.vonAn.teamId) : undefined;
  if (!team) {
    const text = z.weg === "Draft" ? "Draft" : z.vonAn.text;
    return (
      <span className="tch-pn tch-neutral">
        <span className="tch-nn">{text}</span>
      </span>
    );
  }
  const logo = getTeamLogoModel(team);
  return (
    <span className="tch-pn" title={`${team.name} · Team unserer Olympiade`}>
      <span className="tch-wp">
        <TeamBildLink id={team.teamId}>
          <i>{logo.initials}</i>
          {logo.src ? <OptimizedMediaImage src={logo.src} alt="" className="" loading="eager" fallback={<></>} /> : null}
        </TeamBildLink>
      </span>
      <span className="tch-nn">
        <TeamLink id={team.teamId}>{team.name}</TeamLink>
      </span>
      <span className="tch-kz">OLY</span>
    </span>
  );
}

function TransferTafel({
  art,
  daten,
  skala,
  alle,
  teams,
  onOpenSpieler,
}: {
  art: "zugang" | "abgang";
  daten: Daten[];
  skala: TransferFarbSkala;
  alle: boolean;
  teams: Map<string, Team>;
  onOpenSpieler: (playerId: string) => void;
}) {
  const wahl = useZeilenWahl();
  type Z = Daten;
  const spalten = {
    tag: { wert: (z: Z) => z.sortFenster, standard: "ab" as const },
    name: { wert: (z: Z) => z.name, standard: "auf" as const },
    art: { wert: (z: Z) => z.artText, standard: "auf" as const },
    partner: { wert: (z: Z) => z.vonAn.text, standard: "auf" as const },
    abl: { wert: (z: Z) => (art === "zugang" ? z.abloese : (z.netto ?? z.abloese)) },
    geh: { wert: (z: Z) => z.gehalt, standard: "ab" as const },
    wert: { wert: (z: Z) => z.aenderung },
    lz: { wert: (z: Z) => z.laufzeit },
  };
  const { sortiert, kopf } = useTabellenSortierung(daten, spalten, { key: "tag", richtung: "ab" });
  const th = (key: keyof typeof spalten, text: string, titel: string, links = false, skalaPunkte = false) => {
    const k = kopf(key);
    return (
      <th key={key} aria-sort={k.ariaSort} title={titel} className={links ? "l" : undefined}>
        <button type="button" onClick={k.onKlick}>
          {text}
          {skalaPunkte ? (
            <span className="tch-skala" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          ) : null}
          {k.pfeil}
        </button>
      </th>
    );
  };
  const zugang = art === "zugang";
  const vergleich = "allen Wechseln der Saison in der Liga";
  return (
    <div className="tsm-liste tch-liste" data-testid={`team-transfers-tabelle-${art}`}>
      <table>
        <colgroup>
          <col style={{ width: "9%" }} />
          <col style={{ width: "28%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "9%" }} />
        </colgroup>
        <thead>
          <tr>
            {th("tag", "Fenster", "Wann gebucht: vor der Saison, zur Saisonmitte oder nach der Saison. Neueste zuerst.", true)}
            {th("name", "Spieler", "Name und Klasse", true)}
            {th("art", "Art", "Wie der Wechsel zustande kam", true)}
            {th("partner", zugang ? "Von" : "An", zugang ? "Abgebender Verein" : "Aufnehmender Verein", true)}
            {th("abl", zugang ? "Ablöse" : "Erlös", zugang ? "Ablösesumme in C. Teuer färbt rot." : "Erlös in C nach Abzug des Restgehalts. Hoch färbt blau.", false, true)}
            {th("geh", "Ø Gehalt", "Verhandeltes Jahresgehalt beim Wechsel (Schnitt über die Laufzeit), klein je Spieltag. Die Rate der laufenden Saison steht unter Verträge. Niedrig ist gut.", false, true)}
            {th("wert", "Wert seit Wechsel", "Marktwert heute minus Marktwert beim Wechsel, in C")}
            {th("lz", "Vertrag", zugang ? "Letzte Saison des unterschriebenen Vertrags" : "Letzte Saison des Vertrags beim Wechsel")}
          </tr>
        </thead>
        <tbody>
          {sortiert.map((z) => {
            const farbe = klassenKartenfarbe(z.klasse ?? "");
            const ik = z.klasse ? getClassIconSrc(z.klasse) : null;
            const wertAbl = zugang ? z.abloese : (z.netto ?? z.abloese);
            const abl = zugang
              ? stufe(z.abloese, -1, skala.abloeseTief, "Ablöse", vergleich)
              : stufe(wertAbl, 1, skala.abloeseHoch, "Erlös", vergleich);
            const geh = stufe(z.gehalt, -1, skala.gehaltTief, "Gehalt", vergleich);
            return (
              <tr key={z.id} {...wahl.zeile(z.id)} data-testid="team-transfer-zeile" title={`${z.name} · ${ART_HOVER[z.artText]}`}>
                <td className="l tch-fe bc-t">
                  {alle ? <small>S{z.saisonId.replace(/\D+/g, "")}</small> : null}
                  {z.fenster}
                </td>
                <td className="l">
                  <span className="tch-nm">
                    <b>
                      <NamenLink onOpen={() => onOpenSpieler(z.playerId)} titel={`${z.name} · Spielerprofil öffnen`} testId="team-transfer-name">
                        {z.name}
                      </NamenLink>
                    </b>
                    {z.klasse ? (
                      <span className="tsm-kt" style={farbe ? ({ "--kf": farbe.farbe } as React.CSSProperties) : undefined}>
                        {ik ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ik} alt="" width={16} height={16} loading="lazy" />
                        ) : null}
                        <KlassenFarbTag className={z.klasse} mitAchse={false} />
                      </span>
                    ) : null}
                  </span>
                </td>
                <td className="l">
                  <span className={`tch-art tch-art-${z.artText.toLowerCase().replace("ö", "oe")}`} title={ART_HOVER[z.artText]}>
                    {z.artText}
                  </span>
                </td>
                <td className="l">
                  <Partner z={z} teams={teams} />
                </td>
                <td className={`bc-t tch-zahl ${wertAbl > 0 ? (abl.klasse ?? "") : "tch-nul"}`} title={abl.title}>
                  {wertAbl > 0 ? de(wertAbl) : "—"}
                </td>
                <td className={`bc-t ${geh.klasse ?? ""}`} title={geh.title}>
                  <span className="tsv-geh">
                    <b>{de(z.gehalt)}</b>
                    <small>{de(gehaltJeSpieltag(z.gehalt) ?? 0, 2)} <JeSpieltag /></small>
                  </span>
                </td>
                <td className="bc-t" title={z.mwHeute != null ? `Marktwert heute ${de(z.mwHeute)} C, beim Wechsel ${de(z.mwDamals)} C` : undefined}>
                  {z.aenderung != null ? <Delta wert={z.aenderung} /> : "—"}
                </td>
                <td className="bc-t"><VertragsEnde saison={z.vertragBis} neutral /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Vorgemerkte Zu- und Abgänge der laufenden Saison (Stempel `transferImmer`): abgesetzt, in keiner Summe, gebucht ist noch nichts. */
function VormerktTeil({ v, geldSofort, onOpenSpieler }: { v: VormerkAnzeige; geldSofort: boolean; onOpenSpieler: (playerId: string) => void }) {
  const wahl = useZeilenWahl();
  const zeilen = [
    ...v.kaeufe.map((k) => ({
      id: `k-${k.playerId}`,
      playerId: k.playerId,
      art: "zugang" as const,
      name: k.name,
      wann: k.fensterText,
      text: k.zugesagt ? "Zugesagt" : k.wartet ? "Bestätigung offen" : k.vonKi ? "Kauf geplant (KI)" : "Kauf geplant",
      betrag: k.reserviert > 0 ? `${de(k.reserviert)} C reserviert` : k.marktwertDamals != null ? `MW ${de(k.marktwertDamals)} C` : "—",
      titel: k.wartet
        ? `${k.name} hat zugestimmt. Bestätige im Postfach mit „Akzeptieren“ oder brich ab. Bis dahin ist das Geld reserviert.`
        : k.zugesagt
        ? `${k.name} hat zugesagt und kommt ${k.fensterText}. Ablöse und Gehalt stehen fest, das Geld ist reserviert, gebucht wird dann.`
        : `${k.name}: Kauf geplant, wird ${k.fensterText} ausgeführt, zum Preis von dann. Bis dahin ist der Betrag im Budget reserviert, gebucht ist noch nichts.`,
    })),
    ...v.verkaeufe.map((x) => ({
      id: `v-${x.activePlayerId}`,
      playerId: x.playerId,
      art: "abgang" as const,
      name: x.name,
      wann: x.fensterText,
      wort: verkaufsWort(x),
      text: x.lage === "zugesagt" ? "Angebot angenommen" : x.vermittler ? "Vermittler beauftragt" : x.aufloesung ? "Auflösung zugesagt" : "Verkauf zugesagt",
      betrag: x.vermittler && x.lage !== "zugesagt" ? `${de(x.vermittler.preisMin)}–${de(x.vermittler.preisMax)} C` : x.erloesSchaetzung != null ? `≈ ${de(x.erloesSchaetzung)} C` : "—",
      titel: x.lage === "sucht" || x.lage === "angebot"
        ? `${x.name}: der Vermittler sucht bzw. hat gefragt. Verkauft wird nur mit deiner Zusage.`
        : x.vermittler
        ? `${x.name}: der Vermittler sucht ${x.fensterText} ein Team. Kein garantierter Verkauf: findet sich keins, bleibt der Spieler.`
        : x.aufloesung
          ? `${x.name}: Auflösung zugesagt, der Vertrag endet ${x.fensterText}. Kein Erlös, der Betrag ist die Abfindung nach heutigem Stand.`
          : `${x.name}: Verkauf zugesagt, wird ${x.fensterText} zum dann gültigen Wert ausgeführt. Der Betrag ist eine Schätzung von heute.`,
    })),
  ];
  return (
    <section className="tch-teil vormerk" data-testid="team-transfers-vorgemerkt">
      <header className="tch-kopf">
        <h3>Zugesagt</h3>
        <span className="tch-anz bc-t">{zeilen.length}</span>
        <span className="tch-summe bc-t" title={geldSofort ? "Diese Wechsel laufen erst im Fenster. Geld aus einer festen Einigung ist schon geflossen und steht in der Kasse." : "Zugesagte und geplante Transfers stehen in keiner Summe und nicht in der Mini-GuV. Gebucht wird erst im Fenster."}>
          {geldSofort ? "noch nicht gewechselt" : "noch nicht gebucht"}
        </span>
      </header>
      <ul className="tch-vm">
        {zeilen.map((z) => (
          <li key={z.id} {...wahl.zeile(z.id, `tch-vm-${z.art}`)} title={z.titel} data-testid="team-transfer-vorgemerkt-zeile">
            <span className="tch-vm-art">{z.art === "zugang" ? "kommt" : "wort" in z ? z.wort : "geht"}</span>
            <b className="tch-vm-nm">
              <NamenLink onOpen={() => onOpenSpieler(z.playerId)} titel={`${z.name} · Spielerprofil öffnen`} testId="team-transfer-vorgemerkt-name">
                {z.name}
              </NamenLink>
            </b>
            <span className="tch-vm-wann">
              {z.text}, {z.wann}
            </span>
            <span className="tch-vm-bt bc-t">{z.betrag}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function GuvZeile({ z, saison, vergleich }: { z: ChronikGuvZeile; saison: ChronikSaison; vergleich: string }) {
  const kosten = z.block === "aus";
  const f = saison.seasonId && z.pool.length >= 5 ? poolStufe(z.wert, z.pool, kosten ? -1 : 1) : null;
  const titel = `${z.hover}${f ? `\n${f1(z.wert)} C im Vergleich zu ${vergleich}: ${STUFEN_TEXT[f]}` : ""}`;
  return (
    <div className={`tch-zl ${kosten ? "tch-aus" : "tch-ein"}`} title={titel} data-testid="team-chronik-guv-zeile">
      <span>{z.label}</span>
      <span className="tch-bar">
        <i style={{ width: `${Math.max(2, Math.min(100, (Math.abs(z.wert) / Math.max(saison.guv.einSumme, saison.guv.ausSumme, 1)) * 100))}%` }} />
      </span>
      <b className={`bc-t ${f ? stufenKlasse(f) : ""}`}>{f1(z.wert)}</b>
    </div>
  );
}

export default function TeamTransfers({
  gameState,
  team,
  marktwertVon,
  onOpenSpieler,
  onOpenMarkt,
  eigenesTeam,
  kopfZeile,
}: {
  gameState: GameState;
  team: Team;
  /** Marktwert heute (eine Rechenstelle der Seite), `null` ohne Wert. */
  marktwertVon: (playerId: string) => number | null;
  onOpenSpieler: (playerId: string) => void;
  onOpenMarkt?: () => void;
  eigenesTeam: boolean;
  /** Kennzahlen der Seite in der zweiten Kopfzeile; ohne sie stehen die Zahlen auf der Seite. */
  kopfZeile?: SeitenKopfZeile;
}) {
  const chronik = useMemo(() => baueTransferChronik(gameState, team.teamId, eigenesTeam), [gameState, team.teamId, eigenesTeam]);
  const teams = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t] as const)), [gameState.teams]);
  const teamIds = useMemo(() => new Set(gameState.teams.map((t) => t.teamId)), [gameState.teams]);
  const mitte = chronikMitteSpieltag(gameState);
  const klasseVon = useMemo(() => new Map(gameState.players.map((p) => [p.id, p.className ?? null] as const)), [gameState.players]);

  const saisons = chronik.filter((s) => s.seasonId != null);
  const gesamt = chronik.find((s) => s.seasonId == null)!;
  const laufende = saisons.find((s) => s.laufend) ?? saisons[saisons.length - 1];
  const [wahl, setWahl] = useState<string | null | undefined>(undefined);
  const aktiv = wahl === undefined ? (laufende?.seasonId ?? null) : wahl;
  const S = aktiv === null ? gesamt : (saisons.find((s) => s.seasonId === aktiv) ?? laufende ?? gesamt);
  const alle = S.seasonId == null;
  const [herkunft, setHerkunft] = useState<Herkunft>("alle");

  const daten: Daten[] = S.zeilen
    .filter((z) => herkunft === "alle" || herkunftVon(z, teamIds) === herkunft)
    .map((z) => ({ ...z, mwHeute: marktwertVon(z.playerId), aenderung: marktwertVon(z.playerId) != null ? marktwertVon(z.playerId)! - z.mwDamals : null, klasse: klasseVon.get(z.playerId) ?? null, sortFenster: chronikFensterSortierwert(z), fenster: chronikFenster(z, mitte), artText: chronikArt(z) }));
  const zugaenge = daten.filter((z) => z.art === "zugang");
  const abgaenge = daten.filter((z) => z.art !== "zugang");
  const ablSumme = zugaenge.reduce((a, z) => a + z.abloese, 0);
  const erlSumme = abgaenge.reduce((a, z) => a + (z.netto ?? z.abloese), 0);

  const gruppe = `den ${gameState.teams.length} Teams der Olympiade`;

  const teil = (art: "zugang" | "abgang", titel: string, liste: Daten[], summe: string, leer: string) => (
    <section className={`tch-teil ${art}${liste.length === 0 ? " leer" : ""}`} data-testid={`team-transfers-${art}`}>
      <header className="tch-kopf">
        <h3>{titel}</h3>
        <span className="tch-anz bc-t">{liste.length}</span>
        <span className="tch-summe bc-t">{summe}</span>
      </header>
      {liste.length === 0 ? (
        <p className="tsv-leer">{leer}</p>
      ) : (
        <TransferTafel art={art} daten={liste} skala={S.skala} alle={alle} teams={teams} onOpenSpieler={onOpenSpieler} />
      )}
    </section>
  );

  const kachel = (s: ChronikSaison) => {
    const istAlle = s.seasonId == null;
    const an = (aktiv === null) === istAlle && (istAlle || aktiv === s.seasonId);
    const fE = eigenesTeam && !istAlle ? poolStufe(s.guv.ergebnis, s.guv.poolErgebnis, 1) : null;
    const fK = eigenesTeam && !istAlle && s.kasseEnde != null ? poolStufe(s.kasseEnde, s.guv.poolKasse, 1) : null;
    const zahl = eigenesTeam ? s.guv.ergebnis : s.transferSaldo;
    const titel = istAlle
      ? "Alle Saisons zusammen: Chronik von früh bis spät, GuV als Summe."
      : s.laufend
        ? `Saison ${s.nr} läuft${s.spieltagText ? ` (${s.spieltagText})` : ""}: Zwischenstand, die Zahlen wachsen mit jedem Spieltag.`
        : `Saison ${s.nr} ist abgeschlossen.`;
    return (
      <button
        key={s.seasonId ?? "alle"}
        type="button"
        className={`tch-sk${an ? " an" : ""}${s.laufend ? " laeuft" : ""}`}
        onClick={() => setWahl(s.seasonId)}
        title={titel}
        data-testid="team-chronik-kachel"
      >
        <span className="tch-k1">
          <h3>{istAlle ? "Alle Saisons" : `Saison ${s.nr}`}</h3>
          <span className="tch-zu">{istAlle ? `${saisons.length} Saison${saisons.length === 1 ? "" : "s"}` : s.laufend ? `läuft${s.spieltagText ? ` · ${s.spieltagText}` : ""}` : "abgeschlossen"}</span>
        </span>
        <span
          className={`tch-gz bc-t ${fE ? stufenKlasse(fE) : ""}`}
          title={eigenesTeam ? (fE ? `Ergebnis ${fv(zahl)} C im Vergleich zu ${gruppe}: ${STUFEN_TEXT[fE]}` : undefined) : "Erlöse minus Ablösen dieser Saison. Kasse und Betriebsergebnis fremder Teams sind nicht einsehbar."}
        >
          {fv(zahl)}
        </span>
        <span className="tch-gl">{eigenesTeam ? "Ergebnis in C" : "Ablöse-Saldo in C"}</span>
        <span className="tch-fuss bc-t">
          {eigenesTeam && s.kasseEnde != null ? (
            <span className={fK ? stufenKlasse(fK) : ""} title={fK ? `Kasse ${f1(s.kasseEnde)} C im Vergleich zu ${gruppe}: ${STUFEN_TEXT[fK]}` : undefined}>
              Kasse <b>{f1(s.kasseEnde)}</b>
            </span>
          ) : (
            <span />
          )}
          <span>
            {s.zugaenge} Z · {s.abgaenge} A
          </span>
        </span>
      </button>
    );
  };

  const chip = (id: Herkunft, text: string, titel: string) => (
    <button key={id} type="button" className={`tch-chip${herkunft === id ? " an" : ""}`} onClick={() => setHerkunft(id)} title={titel}>
      {text}
    </button>
  );

  const G = S.guv;
  const vorzeichenTitel = alle ? "Summe über alle Saisons: kein Vergleich mit der Liga." : undefined;

  return (
    <div className="tch" data-testid="team-transfers">
      {kopfZeile?.(
        [
          { id: "einnahmen", label: "Einnahmen", gross: de(G.einSumme), titel: "Alle Einnahmen der gewählten Saison.", testId: "team-kachel-einnahmen" },
          { id: "ausgaben", label: "Ausgaben", gross: de(G.ausSumme), titel: "Alle Ausgaben der gewählten Saison.", testId: "team-kachel-ausgaben" },
          { id: "ergebnis", label: "Ergebnis", gross: fv(G.ergebnis), titel: `Einnahmen minus Ausgaben. ${vorzeichenTitel ?? ""}`.trim(), testId: "team-kachel-ergebnis" },
        ].map((k) => ({ ...k, klein: alle ? "alle Saisons" : `Saison ${S.nr}` })),
      )}
      <section className="tch-saisons" data-testid="team-chronik-saisons">
        {kachel(gesamt)}
        <div className="tch-sk-reihe">{saisons.map(kachel)}</div>
        <div className="tch-filt" data-testid="team-chronik-herkunft">
          <span className="tch-gk">Herkunft und Ziel</span>
          <div className="tch-chips">
            {chip("alle", "Alle", "Alle Wechsel dieser Auswahl")}
            {chip("oly", "OLY", "Nur Wechsel mit Teams unserer Olympiade")}
            {chip("ohne", "Ohne Verein", "Nur Wechsel mit freiem Markt oder Draft")}
          </div>
          {onOpenMarkt ? (
            <button type="button" className="tsm-link" onClick={onOpenMarkt} title="Zum Transfermarkt">
              Zum Transfermarkt ›
            </button>
          ) : null}
        </div>
      </section>

      <section className="tch-detail">
        <div className="tch-pan tch-chronik" data-testid="team-transfers-tabelle">
          {daten.length === 0 ? (
            <p className="tsv-leer" data-testid="team-transfers-leer">
              {herkunft === "alle" ? `In dieser Auswahl hat ${team.name} keinen Zu- oder Abgang gebucht.` : "Kein Wechsel mit dieser Herkunft."}
            </p>
          ) : null}
          {teil("zugang", "Zugänge", zugaenge, `Ablöse gesamt ${de(ablSumme)} C`, "Kein Zugang in dieser Auswahl.")}
          {teil("abgang", "Abgänge", abgaenge, `Erlös gesamt ${de(erlSumme)} C`, "Kein Abgang in dieser Auswahl.")}
          {!alle && S.vorgemerkt ? <VormerktTeil v={S.vorgemerkt} geldSofort={transferGeldSofortAktivFuer(gameState)} onOpenSpieler={onOpenSpieler} /> : null}
        </div>

        <aside className="tch-pan tch-guv" data-testid="team-chronik-guv">
          <header className="tch-kopf">
            <h2>
              {eigenesTeam ? "Mini-GuV" : "Transferbilanz"} · {alle ? `Saisons 1–${saisons[saisons.length - 1]?.nr ?? 1}` : `Saison ${S.nr}`}
            </h2>
            <span className="tch-summe">{alle ? "Summe" : S.laufend ? `Zwischenstand, nur Gebuchtes${S.spieltagText ? ` ${S.spieltagText}` : ""}` : "abgeschlossen"}</span>
          </header>
          <div className="tch-in">
            {kopfZeile ? null : (
              <div className="tch-dr">
                <div className="tch-gt" title={eigenesTeam ? "Alle Einnahmen der Saison" : "Erlöse aus Verkäufen, öffentlich"}>
                  <small>{eigenesTeam ? "Einnahmen" : "Erlöse"}</small>
                  <b className="bc-t">{de(G.einSumme)}</b>
                </div>
                <div className="tch-gt" title={eigenesTeam ? "Alle Ausgaben der Saison" : "Ablösen für Zugänge, öffentlich"}>
                  <small>{eigenesTeam ? "Ausgaben" : "Ablösen"}</small>
                  <b className="bc-t">{de(G.ausSumme)}</b>
                </div>
                <div className="tch-gt erg" title={`${eigenesTeam ? "Einnahmen minus Ausgaben." : "Erlöse minus Ablösen."} ${vorzeichenTitel ?? ""}`.trim()}>
                  <small>{eigenesTeam ? "Ergebnis" : "Saldo"}</small>
                  <b className="bc-t">{fv(G.ergebnis)}</b>
                </div>
              </div>
            )}
            {G.ein.length === 0 && G.aus.length === 0 ? (
              <p className="tsv-leer">Für diese Saison sind noch keine Buchungen vorhanden.</p>
            ) : (
              <>
                <div className="tch-blk">
                  <div className="tch-bk">
                    <h4>{eigenesTeam ? "Einnahmen" : "Erlöse"}</h4>
                    {kopfZeile ? null : <span className="bc-t">{de(G.einSumme)}</span>}
                  </div>
                  {G.ein.map((z) => (
                    <GuvZeile key={z.id} z={!alle && S.laufend && z.id === "gehaelter" ? { ...z, label: "Gehälter bisher" } : z} saison={S} vergleich={gruppe} />
                  ))}
                </div>
                <div className="tch-blk">
                  <div className="tch-bk">
                    <h4>{eigenesTeam ? "Ausgaben" : "Ablösen"}</h4>
                    {kopfZeile ? null : <span className="bc-t">{de(G.ausSumme)}</span>}
                  </div>
                  {G.aus.map((z) => (
                    <GuvZeile key={z.id} z={!alle && S.laufend && z.id === "gehaelter" ? { ...z, label: "Gehälter bisher" } : z} saison={S} vergleich={gruppe} />
                  ))}
                </div>
                {G.kaderaufbau > 0 ? (
                  <div className="tch-zl tch-info" title={GUV_GRUPPEN.kaderaufbau.hover} data-testid="team-chronik-kaderaufbau">
                    <span>{GUV_GRUPPEN.kaderaufbau.label}</span>
                    <span />
                    <b className="bc-t">{f1(G.kaderaufbau)}</b>
                  </div>
                ) : null}
              </>
            )}
            {eigenesTeam && S.kasseEnde != null ? (
              <div className="tch-kasse" title="Kasse = der Kontostand des Teams. Frühere Saisonenden sind aus den Buchungen zurückgerechnet.">
                {/* „Kasse jetzt“ steht schon oben als Cash; nur das Saisonende einer früheren Saison ist hier neu. */}
                {kopfZeile && (alle || S.laufend) ? null : (
                  <div>
                    <small>{alle ? "Kasse jetzt" : S.laufend ? "Kasse jetzt" : "Kasse am Saisonende"}</small>
                    <b className="bc-t">{f1(S.kasseEnde)}</b>
                  </div>
                )}
                {S.kasseStart != null ? (
                  <div className="tch-dd bc-t">
                    <small>{alle ? "Start der Chronik" : "Saisonstart"}</small>
                    <b>{f1(S.kasseStart)}</b>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="tch-hinweis" title="Kasse und Betriebsergebnis fremder Teams sind nicht einsehbar. Ablösen und Wechsel sind öffentlich.">
                Nur öffentliche Zahlen
              </p>
            )}
            {eigenesTeam && saisons.length > 1 ? (
              <div className="tch-verl" title={`Kasse am Ende jeder Saison. Farbe = Vergleich mit ${gruppe}.`}>
                <span className="tch-gk">Kasse über die Saisons</span>
                <div className="tch-vb">
                  {saisons.map((s) => {
                    const ende = s.kasseEnde ?? 0;
                    const hoch = Math.max(...saisons.map((x) => x.kasseEnde ?? 0), 1);
                    const tief = Math.min(...saisons.map((x) => x.kasseEnde ?? 0)) * 0.85;
                    const f = poolStufe(ende, s.guv.poolKasse, 1);
                    return (
                      <button
                        type="button"
                        key={s.seasonId}
                        className={`tch-v${!alle && s.seasonId === S.seasonId ? " an" : ""}`}
                        onClick={() => setWahl(s.seasonId)}
                        title={`Saison ${s.nr}${s.laufend ? " (Zwischenstand)" : ""}: Kasse ${f1(ende)} C, Ergebnis ${fv(s.guv.ergebnis)} C`}
                      >
                        <b className={`bc-t ${f ? stufenKlasse(f) : ""}`}>{f1(ende)}</b>
                        <span className="tch-st">
                          <i className={f ? stufenKlasse(f) : ""} style={{ height: `${Math.max(8, hoch === tief ? 50 : ((ende - tief) / (hoch - tief)) * 100)}%` }} />
                        </span>
                        <em>S{s.nr}{s.laufend ? " ·" : ""}</em>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </section>
    </div>
  );
}
