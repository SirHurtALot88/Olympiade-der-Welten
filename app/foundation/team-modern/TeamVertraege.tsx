"use client";

/**
 * REITER VERTRAEGE (29.11., Mockup teams-modern-24-11.html, Bild 14/15). Gehalt GROSS je Saison, klein je Spieltag; Restlaufzeit;
 * Verlaengern ueber das vorhandene Verhandlungsfenster (Verhandlungstisch), Verkaufen ueber das vorhandene Verkaufsfenster. Keine
 * Rollen-Etiketten (Entscheidung 7). Fremde Teams: Laufzeiten und Marktwerte sind oeffentlich, Gehaelter nicht (Gehaltssumme nur als
 * 10er-Stufe, Entscheidung 5).
 *
 * Rechte und Phase kommen als fertige Knopf-Stati von der Team-Seite (`verlaengernStatus`, `verkaufenStatus`); hier wird nichts
 * selbst entschieden. Rechte fuer fremde Teams fehlen, die Knoepfe sind dort grau mit Hinweis.
 */
import { moralWarnung } from "@/lib/morale/moral-absage-kern";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import { JeSpieltag } from "@/components/ui/GameTerm";
import { darfFreigegebenWerden, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { abstiegsKlauselSatz, hatAbstiegsKlausel, klauselGeld, ligaGehaltVon } from "@/lib/contracts/abstiegs-klausel";
import { Rueckfrage } from "@/app/foundation/shared/Rueckfrage";
import { TransferlisteKnopf, TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import { VK_ANZEIGE_WEG } from "@/lib/resolve/vk-weg";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useMemo, useState, type CSSProperties } from "react";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { getRaceIconSrc } from "@/app/foundation/RaceIcon";
import { BcPanel, NamenLink, useZeilenWahl } from "@/components/foundation/broadcast";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { berechneAnzeigeBudgetStand, draftKasseAus, draftKasseSatz } from "@/lib/finance/draft-kassen-anzeige";
import { gehaltsgeldAusStand } from "@/lib/finance/gehaltsgeld";
import { gehaltsWunschFuer } from "@/lib/finance/liga-geld";
import { contractShapeLabel } from "@/lib/foundation/contract-shape-label";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import type { KnopfStatus } from "@/lib/foundation/team-seite-karten";
import { anteilAmGehalt, auslaufStand, formatSpanne, gehaltsStufe4, kasseSpanne, vertrauenGrob, type VertragsEingabe } from "@/lib/foundation/team-seiten-ansichten";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { Delta } from "@/components/foundation/broadcast/Delta";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { ForderungsKnoepfe } from "@/app/foundation/shared/ForderungsMarke";
import type { ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { vormerkAnzeigeFuer, vormerkMarkerNachEintrag } from "@/lib/market/vormerk-anzeige";
import { tastenListe } from "@/lib/foundation/tastatur-fenster";
import { de } from "../transfermarkt-modern/tm-format";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { bisEinschlText } from "@/lib/contracts/vertragsende";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

export type VertragsZeile = {
  id: string;
  entryId: string;
  playerId: string;
  name: string;
  className: string;
  race: string | null;
  /** Alter in Jahren (Regel `alterRegel`, `alterVonSpieler`); `null`, solange es keins gibt. */
  alter: number | null;
  portrait: { src: string | null; initials: string };
  rest: number;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  /** Jahresgehalt (C je Saison), nur beim eigenen Team sichtbar. */
  gehalt: number | null;
  /** Gehalt fuer die Summe (auch fremd, nur fuer die 10er-Stufe der Summe). */
  gehaltRoh: number | null;
  plan: VertragsEingabe["plan"];
  mw: number | null;
  /** Aktueller Verkaufspreis (nur eigenes Team). */
  vk: number | null;
  /** Netto bei Verkauf = Brutto minus offene Ablöse des Restvertrags (nur eigenes Team). */
  netto: number | null;
  /** Differenz Netto − Marktwert. */
  nettoGegenMw: number | null;
  form: string | null;
  verletzt: boolean;
  /** Scouting-Stufe des Spielers fuer den Betrachter (0 unbekannt, 1 beobachtet, 2 gescoutet/eigen). */
  stufe: 0 | 1 | 2;
};


function Laufzeit({ rest, bis }: { rest: number; bis: number | null }) {
  const n = Math.max(1, Math.min(5, rest));
  return (
    <span className={`tsv-lz${rest <= 1 ? " ist-aus" : ""}`} title={bis != null ? `Letzte Vertragssaison: S${bis}` : undefined}>
      <span className="tsv-lzb" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} className={i < n ? "an" : undefined} />
        ))}
      </span>
      <VertragsEnde saison={bis} className="bc-t" />
      {rest <= 1 ? <em>läuft aus</em> : null}
    </span>
  );
}

export default function TeamVertraege({
  gameState,
  team,
  zeilen,
  eigenesTeam,
  statusVerlaengern,
  statusVerkaufen,
  onVerlaengern,
  onVerkaufen,
  onFreigabe,
  onTransferliste,
  onOpenSpieler,
  onOpenBereich,
  kasse,
  forderungen,
  forderungenSchreibbar = false,
  forderungBusy = false,
  onForderungAnnehmen,
  onForderungAblehnen,
  ligaFeldMw,
  feldName,
}: {
  /** Vergleichsfeld „Liga“ fuer den Marktwert (beste sechs je Kader der eigenen Liga); ohne Feld bleibt die Zahl neutral. */
  ligaFeldMw?: ReadonlyArray<number>;
  /** Name der Liga im Schild, zum Beispiel „Liga 1“. */
  feldName?: string;
  /** Offene Spielerforderungen je Spieler (nur eigenes Team); leer = Spalte entfaellt. */
  forderungen?: ReadonlyMap<string, ForderungsAnzeige[]>;
  forderungenSchreibbar?: boolean;
  forderungBusy?: boolean;
  onForderungAnnehmen?: (playerId: string, f: ForderungsAnzeige) => void;
  onForderungAblehnen?: (playerId: string, f: ForderungsAnzeige) => void;
  gameState: GameState;
  team: Team;
  zeilen: VertragsZeile[];
  eigenesTeam: boolean;
  statusVerlaengern: (z: VertragsZeile) => KnopfStatus;
  statusVerkaufen: (z: VertragsZeile) => KnopfStatus;
  onVerlaengern: (z: VertragsZeile) => void;
  onVerkaufen: (z: VertragsZeile) => void;
  onFreigabe?: (z: VertragsZeile, action: "freigeben" | "zuruecknehmen") => Promise<{ ok: boolean; reason: string | null }>;
  /** Fenster „Transferliste“ (22.12.); ohne ihn gibt es den Knopf nicht. */
  onTransferliste?: (playerId: string) => void;
  onOpenSpieler: (z: VertragsZeile) => void;
  onOpenBereich?: (bereich: "finanzen" | "sponsor" | "marketing") => void;
  /** Kasse des Teams (fremde Teams nur als Spanne gezeigt). */
  kasse: number | null;
}) {
  const wahl = useZeilenWahl();
  const [freigabeLaeuft, setFreigabeLaeuft] = useState(false);
  const [freigabeMeldung, setFreigabeMeldung] = useState<string | null>(null);
  const [rueckfrage, setRueckfrage] = useState<{ z: VertragsZeile; action: "freigeben" | "zuruecknehmen" } | null>(null);
  const freigabe = async (z: VertragsZeile, action: "freigeben" | "zuruecknehmen") => {
    setRueckfrage(null);
    if (!onFreigabe) return;
    setFreigabeLaeuft(true);
    const antwort = await onFreigabe(z, action);
    setFreigabeLaeuft(false);
    setFreigabeMeldung(antwort.ok ? null : "Das ging gerade nicht (Vertrag schon unterschrieben oder keine Rechte).");
  };
  const mitForderungen = eigenesTeam && (forderungen?.size ?? 0) > 0;
  // VK_WEG (Stempel `vkWeg`, Chris 21.12.): keine Spalten Verkaufspreis und Netto bei Verkauf; der Marktwert bleibt.
  const vkWeg = VK_ANZEIGE_WEG;
  const mitAlter = zeilen.some((z) => z.alter != null);
  const summeGehalt = zeilen.reduce((s, z) => s + (z.gehaltRoh ?? 0), 0);
  const stand = useMemo(
    () => auslaufStand(zeilen.map((z) => ({ restSaisons: z.rest, gehalt: z.gehaltRoh, plan: z.plan }))),
    [zeilen],
  );
  // Erste Saison, ab der der Countdown zählt (nach der Saisonende-Alterung die kommende): Beschriftung der Auslauf-Spalten.
  const auslaufBasis = hasSeasonEndContractTickApplied(gameState) ? ersteGedeckteSaisonNummer(gameState) : getCurrentSeasonNumber(gameState);
  const spalten = {
    name: { wert: (z: VertragsZeile) => z.name, standard: "auf" as const },
    alter: { wert: (z: VertragsZeile) => z.alter, standard: "ab" as const },
    lz: { wert: (z: VertragsZeile) => z.rest, standard: "auf" as const },
    geh: { wert: (z: VertragsZeile) => z.gehalt, standard: "ab" as const },
    mw: { wert: (z: VertragsZeile) => z.mw },
    vk: { wert: (z: VertragsZeile) => z.vk },
    netto: { wert: (z: VertragsZeile) => z.netto },
  };
  const { sortiert, kopf } = useTabellenSortierung(zeilen, spalten, { key: "lz", richtung: "auf" });
  const th = (key: keyof typeof spalten, text: string, titel: string, links = false, extraKlasse?: string) => {
    const k = kopf(key);
    return (
      <th key={key} aria-sort={k.ariaSort} title={titel} className={[links ? "l" : "", extraKlasse ?? ""].filter(Boolean).join(" ") || undefined}>
        <button type="button" onClick={k.onKlick}>
          {text}
          {k.pfeil}
        </button>
      </th>
    );
  };

  // Anzeige-Stand: im Startdraft ohne den Sperrwert im Gehaltstopf (draft-kassen-anzeige).
  const budget = useMemo(() => (eigenesTeam ? berechneAnzeigeBudgetStand(gameState, team.teamId) : null), [eigenesTeam, gameState, team.teamId]);
  const gehalt = budget ? gehaltsgeldAusStand(budget, pflichtKaderFuer(gameState)) : null;
  const draftKasse = budget ? draftKasseAus(gameState, budget) : null;
  // Startdraft mit gemeinsamer Kasse: gezeigt wird der Wunsch des Vorstands, nicht die nie bindende Obergrenze.
  const wunsch = budget ? gehaltsWunschFuer(gameState, team.teamId) : null;
  const formMix = useMemo(() => {
    const zaehler = new Map<string, number>();
    for (const e of gameState.rosters.filter((r) => r.teamId === team.teamId)) {
      const text = contractShapeLabel(e.contractShape, "Ausgeglichen");
      zaehler.set(text, (zaehler.get(text) ?? 0) + 1);
    }
    return [...zaehler.entries()];
  }, [gameState.rosters, team.teamId]);
  const grob = useMemo(() => (eigenesTeam ? null : vertrauenGrob(berechneVorstandBudgetStand(gameState, team.teamId).vertrauen)), [eigenesTeam, gameState, team.teamId]);
  // Marker „geht“ / „bleibt“ (Stempel `transferImmer`): nur das eigene Team, gleiche Rechenstelle wie Chronik, Finanzen und Kader.
  const vormerkMarker = useMemo(() => (eigenesTeam ? vormerkMarkerNachEintrag(vormerkAnzeigeFuer(gameState, team.teamId), gameState) : null), [eigenesTeam, gameState, team.teamId]);
  const maxGebunden = Math.max(1, ...stand.gebunden);

  return (
    <div className="tsv" data-testid="team-vertraege">
      <BcPanel
        className="tsv-haupt"
        titel="Verträge"
        kopfInhalt={
          <>
            {ligaFeldMw ? <SkalaSchild skala="liga" name={feldName} /> : null}
            {!eigenesTeam ? <span className="tsm-tag a" title="Fremdes Team: Laufzeiten und Marktwerte sind öffentlich, Gehälter nicht">Lesemodus</span> : null}
            <span className="tsv-hinweis">Gehalt groß je Saison, klein je Spieltag · ein Abgang durch Vertragsende ist ein ablösefreier Verkauf</span>
          </>
        }
      >
        <div className="tsm-liste" data-testid="team-vertraege-tabelle" {...tastenListe('[data-testid="team-vertrag-zeile"]', { haupt: true })}>
          <table>
            <thead>
              <tr>
                {th("name", "Spieler", "Name", true)}
                {mitAlter ? th("alter", "Alter", "Alter in Jahren (alte zuerst)", false, "tsv-alter") : null}
                {th("lz", "Vertrag", "Letzte Vertragssaison (früh zuerst)")}
                {eigenesTeam ? th("geh", "Gehalt / Saison", "Gehalt je Saison, klein je Spieltag") : <th title="Gehalt je Saison: gescoutete Spieler exakt, sonst in Stufen zu 4 C">Gehalt / Saison</th>}
                {eigenesTeam ? <th title="Anteil des Spielergehalts an der Gehaltssumme des Kaders">Anteil</th> : null}
                <th title="Vertragsform: wie das Gehalt über die Jahre verteilt ist">Vertragsform</th>
                {th("mw", "Marktwert", "Marktwert, für alle Teams exakt sichtbar")}
                {eigenesTeam && !vkWeg ? th("vk", "Verkaufspreis", "Brutto-Verkaufspreis heute") : null}
                {eigenesTeam && !vkWeg ? th("netto", "Netto bei Verkauf", "Brutto minus offene Ablöse des Restvertrags; klein die Differenz zum Marktwert") : null}
                {mitForderungen ? <th title="Offene Spielerforderungen: Annehmen führt den vorhandenen Weg aus (Training, Kapitän), Ablehnen gibt es nur beim Trainingswunsch">Forderung</th> : null}
                {eigenesTeam ? <th className="r">Aktionen</th> : null}
              </tr>
            </thead>
            <tbody>
              {sortiert.map((z) => {
                const farbe = klassenKartenfarbe(z.className);
                const rs = getRaceIconSrc(z.race ?? null);
                const verl = statusVerlaengern(z);
                const verk = statusVerkaufen(z);
                const anteil = anteilAmGehalt(z.gehalt, summeGehalt);
                const eintrag = gameState.rosters.find((r) => r.id === z.entryId);
                const frei = istFreigegeben(gameState, eintrag);
                return (
                  <tr key={z.id} {...wahl.zeile(z.id, z.verletzt ? "verl" : undefined)} data-testid="team-vertrag-zeile" data-player-id={z.playerId}>
                    <td className="l">
                      <span className="tsv-sp">
                        <span className="tsv-pt">
                          <SpielerBildLink id={z.playerId}>
                            {z.portrait.src ? <OptimizedMediaImage src={z.portrait.src} alt="" className="" loading="eager" fallback={<></>} /> : null}
                            <i>{z.portrait.initials}</i>
                          </SpielerBildLink>
                        </span>
                        <span className="tsv-nm">
                          <b>
                            <NamenLink onOpen={() => onOpenSpieler(z)} titel={`${z.name} · Spielerprofil öffnen`} testId="team-vertrag-name">
                              {z.name}
                            </NamenLink>
                            <TransferlisteMarke gameState={gameState} playerId={z.playerId} />
                            {(() => {
                              const marke = vormerkMarker?.get(z.entryId);
                              return marke ? (
                                <span className={`tsm-tag ${marke.art === "verlaengert" ? "g" : "a"}`} style={{ marginLeft: 8 }} title={marke.titel} data-testid="team-vertrag-vormerk-marke" data-art={marke.art}>
                                  {marke.text}
                                </span>
                              ) : null;
                            })()}
                            {frei ? (
                              <span className="tsm-tag a" style={{ marginLeft: 8 }} title="Der Klub verlängert nicht." data-testid="team-vertrag-freigabe-marke">
                                Wird nicht verlängert
                              </span>
                            ) : null}
                            {eigenesTeam && !frei ? <MoralWarnMarke gameState={gameState} teamId={team.teamId} playerId={z.playerId} /> : null}
                          </b>
                          <span className="tsm-sm">
                            <span className="tsm-kt" style={farbe ? ({ "--kf": farbe.farbe } as CSSProperties) : undefined}>
                              <KlassenFarbTag className={z.className} mitAchse={false} />
                            </span>
                            {z.race ? (
                              <span className="tsm-rs">
                                {rs ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={rs} alt="" width={16} height={16} loading="lazy" />
                                ) : null}
                                {z.race}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </span>
                    </td>
                    {mitAlter ? <td className="bc-t tsv-alter" data-testid="team-vertrag-alter">{z.alter ?? "—"}</td> : null}
                    <td>
                      <Laufzeit rest={z.rest} bis={z.vertragBis} />
                    </td>
                    <td className="bc-t">
                      {eigenesTeam || z.stufe >= 2 ? (
                        (eigenesTeam ? z.gehalt : z.gehaltRoh) != null ? (
                          <span className="tsv-geh">
                            <b>{de((eigenesTeam ? z.gehalt : z.gehaltRoh) as number)}</b>
                            <small>{de(gehaltJeSpieltag((eigenesTeam ? z.gehalt : z.gehaltRoh) as number) ?? 0, 2)} <JeSpieltag /></small>
                            {eigenesTeam && eintrag ? <KlauselZeile gameState={gameState} eintrag={eintrag} /> : null}
                          </span>
                        ) : (
                          "—"
                        )
                      ) : z.gehaltRoh != null ? (
                        <span className="tsv-geh" title="Nicht gescoutet: Gehalt nur als Stufe zu 4 C je Saison">
                          <b className="tsv-stufe">{formatSpanne(gehaltsStufe4(z.gehaltRoh))}</b>
                          <small>
                            {de(gehaltJeSpieltag(gehaltsStufe4(z.gehaltRoh).von) ?? 0, 2)}–{de(gehaltJeSpieltag(gehaltsStufe4(z.gehaltRoh).bis) ?? 0, 2)} <JeSpieltag />
                          </small>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    {eigenesTeam ? <td className="bc-t">{anteil != null ? `${de(anteil, 0)} %` : "—"}</td> : null}
                    <td>{contractShapeLabel(eintrag?.contractShape, "Ausgeglichen")}</td>
                    <td className="bc-t">
                      {z.mw != null && ligaFeldMw ? <WertKaestchen wert={z.mw} skala="liga" feld={ligaFeldMw} feldName={feldName} text={de(z.mw)} /> : z.mw != null ? de(z.mw) : "—"}
                    </td>
                    {eigenesTeam && !vkWeg ? <td className="bc-t">{z.vk != null ? de(z.vk) : "—"}</td> : null}
                    {eigenesTeam && !vkWeg ? (
                      <td className="bc-t">
                        {z.netto != null ? (
                          <span className="tsv-geh">
                            <b>{de(z.netto)}</b>
                            {z.nettoGegenMw != null ? <Delta wert={z.nettoGegenMw} tag="small" suffix="zum MW" /> : null}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    ) : null}
                    {mitForderungen ? (
                      <td onClick={(e) => e.stopPropagation()} data-testid="team-vertrag-forderung">
                        <ForderungsKnoepfe
                          forderungen={forderungen?.get(z.playerId) ?? []}
                          darfHandeln={forderungenSchreibbar}
                          beschaeftigt={forderungBusy}
                          onAnnehmen={onForderungAnnehmen ? (f) => onForderungAnnehmen(z.playerId, f) : undefined}
                          onAblehnen={onForderungAblehnen ? (f) => onForderungAblehnen(z.playerId, f) : undefined}
                        />
                      </td>
                    ) : null}
                    {eigenesTeam ? (
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <span className="tsv-akt">
                          <button type="button" className="tsm-knopf" disabled={!verl.aktiv || frei} title={frei ? "Freigegeben: erst zurücknehmen" : verl.titel} onClick={() => onVerlaengern(z)} data-testid="team-vertrag-verlaengern">
                            Verlängern
                          </button>
                          {onFreigabe && (frei || darfFreigegebenWerden(gameState, eintrag)) ? (
                            <button type="button" className="tsm-knopf" disabled={freigabeLaeuft} title={frei ? "Doch behalten: kostet Vertrauen" : "Dem Spieler sagen, dass ihr nicht verlängert"} onClick={() => setRueckfrage({ z, action: frei ? "zuruecknehmen" : "freigeben" })} data-testid="team-vertrag-freigeben">
                              {frei ? "Zurücknehmen" : "Freigeben"}
                            </button>
                          ) : null}
                          <button type="button" className="tsm-knopf tsv-verk" disabled={!verk.aktiv} title={verk.titel} onClick={() => onVerkaufen(z)} data-testid="team-vertrag-verkaufen">
                            Verkaufen
                          </button>
                          <TransferlisteKnopf
                            gameState={gameState}
                            playerId={z.playerId}
                            onOeffnen={onTransferliste ? () => onTransferliste(z.playerId) : undefined}
                            className="tsm-knopf"
                            kurz
                          />
                        </span>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {freigabeMeldung ? <p className="tsv-fuss" data-testid="team-vertrag-freigabe-meldung">{freigabeMeldung}</p> : null}
        {rueckfrage ? (
          <Rueckfrage
            titel={rueckfrage.action === "freigeben" ? `${rueckfrage.z.name} freigeben?` : `Freigabe für ${rueckfrage.z.name} zurücknehmen?`}
            text={
              rueckfrage.action === "freigeben"
                ? "Alle sehen dann „Wird nicht verlängert“ und die Stimmung sinkt. Zurücknehmen geht, kostet aber Vertrauen."
                : "Ein Teil der schlechten Stimmung bleibt bis Saisonende, die Forderung steigt."
            }
            jaText={rueckfrage.action === "freigeben" ? "Freigeben" : "Zurücknehmen"}
            onJa={() => void freigabe(rueckfrage.z, rueckfrage.action)}
            onNein={() => setRueckfrage(null)}
          />
        ) : null}
        <footer className="tsv-fuss">Verlängern führt in die Verhandlung{fruehVerlaengernAktivFuer(gameState) ? "" : " (nur im letzten Vertragsjahr)"} · Verkaufen öffnet das Verkaufsfenster{vkWeg ? " und zeigt dort den Marktwert und die Ablöse" : " und zeigt dort die Einschätzung"}</footer>
      </BcPanel>

      <aside className="tsv-seite">
        <BcPanel titel="Wer läuft wann aus" aktionen={<span className="tsm-u" title="Ohne Verlängerung gehen die Spieler nach Vertragsende ablösefrei (das zählt als Verkauf). Der Pflichtkader ist nie gesperrt.">Auslauf</span>}>
          <div className="tsv-auslauf" data-testid="team-auslauf">
            {[0, 1, 2, 3].map((i) => i === 3 || auslaufBasis == null ? (i === 3 ? "Später" : `${i + 1}. Jahr`) : bisEinschlText(auslaufBasis + i)).map((text, i) => (
              <div key={text} className={`tsv-ak${i === 0 && stand.nach[0] > 0 ? " w" : ""}`}>
                <small className="tsv-ak-wann">{text}</small>
                <strong className="bc-t">{stand.nach[i]}</strong>
                <span className="bc-t">Verträge</span>
              </div>
            ))}
          </div>
          <h4 className="tsv-ueb">Gebundene Gehälter je Saison {eigenesTeam ? <small>in C</small> : null}</h4>
          {eigenesTeam ? (
            <div className="tsv-saeulen" data-testid="team-gebunden">
              {stand.gebunden.map((g, i) => (
                <div key={i} className="tsv-saeule">
                  <span className="bc-t">{de(g, 0)}</span>
                  <i style={{ height: `${g > 0 ? Math.max(2, (g / maxGebunden) * 100) : 0}%` }} />
                  <small>{auslaufBasis != null ? `S${auslaufBasis + i}` : `${i + 1}. Jahr`}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="tsv-satz">Die Gehaltssumme fremder Teams ist nur in 10er-Schritten sichtbar.</p>
          )}
        </BcPanel>
        <BcPanel titel={eigenesTeam ? "Zwei Budgets" : "Geld-Lage"}>
          {budget ? (
            <div className="tsv-bud" data-testid="team-budgets">
              <div className="tsv-bz">
                <span>Transfer- und Investitionstopf</span>
              </div>
              <div className="tsv-bal" title={budget.investition.grund}>
                <i style={{ width: `${budget.investition.gesamt > 0 ? Math.max(0, Math.min(100, (budget.investition.ausgegeben / budget.investition.gesamt) * 100)) : 0}%` }} />
              </div>
              <small className="tsv-bn">
                {de(budget.investition.ausgegeben)} von {de(budget.investition.gesamt)} C ausgegeben
                {budget.investition.ausgegeben > budget.investition.gesamt + 0.05
                  ? ` (${de(budget.investition.ausgegeben - budget.investition.gesamt)} C über dem Topf)`
                  : ""}
                .
              </small>
              {budget.investition.raten ? (
                <small className="tsv-bn" data-testid="team-ablose-raten" title="Bei einer Ablöse in Raten zählt in jeder Saison nur der Teil, der in dieser Saison fällig wird: die Anzahlung beim Kauf und die Raten zur Saisonmitte.">
                  Ablöse-Raten: {de(budget.investition.raten.dieseSaison)} C gehen diese Saison vom Topf ab
                  {budget.investition.raten.ratenSpaeter.length > 0
                    ? `, danach ${budget.investition.raten.ratenSpaeter.map((r) => `${de(r.betrag)} C in Saison ${r.saison}`).join(", ")}`
                    : ""}
                  .
                </small>
              ) : null}
              <div className="tsv-bz">
                <span>Gehaltstopf je Saison</span>
              </div>
              <div className="tsv-bal g" title={budget.gehalt.grund}>
                <i style={{ width: `${wunsch ? Math.min(100, (wunsch.gehalt / Math.max(0.1, wunsch.wunsch)) * 100) : gehalt && gehalt.budget > 0 ? Math.max(0, Math.min(100, (gehalt.gebunden / gehalt.budget) * 100)) : 0}%` }} />
              </div>
              <small className="tsv-bn" title={gehalt?.erklaerung ?? undefined}>
                Gebunden {de(budget.gehalt.ausgegeben)}{wunsch ? ", Wunsch des Vorstands höchstens " : " von "}{de(wunsch ? wunsch.wunsch : gehalt?.budget ?? budget.gehalt.gesamt)} C je Saison, das sind {de(gehaltJeSpieltag(budget.gehalt.ausgegeben) ?? 0, 2)} C je Spieltag.
                {draftKasse ? ` ${draftKasseSatz(draftKasse, (v) => `${de(v)} C`)}` : gehalt?.gedeckelt ? ` Frei für den nächsten Kauf: ${de(gehalt.frei)} C.` : ""}
              </small>
              <div className="tsv-bz">
                <span>Vertragsmix</span>
                <b>{formMix.map(([t, n]) => `${n} ${t}`).join(" · ") || "—"}</b>
              </div>
            </div>
          ) : (
            <div className="tsv-bud" data-testid="team-geldlage">
              <div className="tsv-bz">
                <span>Kasse</span>
                <b className="bc-t">{kasse != null ? `${formatSpanne(kasseSpanne(kasse, team.teamId, gameState.season?.id ?? ""))} C` : "—"}</b>
              </div>
              <div className="tsv-bz">
                <span>Vorstand</span>
                <b>{grob ? `Vertrauen ${grob}` : "—"}</b>
              </div>
              <p className="tsv-satz">Budgets und Freigabe eines fremden Teams sind nicht einsehbar. Öffentlich sind Laufzeiten, Marktwerte und bezahlte Ablösen.</p>
            </div>
          )}
          {eigenesTeam && onOpenBereich ? (
            <button type="button" className="tsm-knopf haupt tsv-gross" onClick={() => onOpenBereich("finanzen")} data-testid="team-finanzen-oeffnen">
              Finanzen öffnen
            </button>
          ) : null}
        </BcPanel>
      </aside>
    </div>
  );
}

/** LIGAKLAUSEL (29.12.): unter dem Gehalt das der anderen Liga, mit dem ganzen Satz als Hinweis. */
/** WER SAUER IST (Stempel `moralAbsage`): Warnung am eigenen Spieler, der Weg heraus im Hover. */
function MoralWarnMarke({ gameState, teamId, playerId }: { gameState: GameState; teamId: string; playerId: string }) {
  const warnung = moralWarnung(gameState, teamId, playerId);
  return warnung ? (
    <span className={`tsm-tag ${warnung.stufe === "absage" ? "w" : "a"}`} style={{ marginLeft: 8 }} title={warnung.hilfe} data-testid="team-vertrag-moral-warnung">
      {warnung.kurz}
    </span>
  ) : null;
}

function KlauselZeile({ gameState, eintrag }: { gameState: GameState; eintrag: GameState["rosters"][number] }) {
  const satz = abstiegsKlauselSatz(gameState, { teamId: eintrag.teamId, eintrag, gehalt: eintrag.negotiatedAnnualSalary ?? eintrag.salary });
  if (!satz || !hatAbstiegsKlausel(gameState, eintrag)) return null;
  const paar = ligaGehaltVon(gameState, eintrag);
  const andere = paar.aktiv === "liga1" ? "liga2" : "liga1";
  return <small title={satz} data-testid="team-vertrag-klausel">{andere === "liga1" ? "Liga 1" : "Liga 2"}: {klauselGeld(paar[andere])}</small>;
}
