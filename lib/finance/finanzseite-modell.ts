/**
 * Finanzseite (Finanzkonzept V2): das Lesemodell der neuen Seite. Reine Funktion auf dem Spielstand, client-sicher, kein Schreiben.
 *
 * Jede Zahl kommt aus einer Quelle, die es schon gibt (Kontoauszug, Vorstand-Freigabe, GuV-Posten des Finanz-Modells) —
 * die Seite rechnet nichts ein zweites Mal („gezeigt = gebucht“). Einheit ist C. Gehaelter stehen gross je Saison und klein je
 * Spieltag (Chris, 18.11.).
 *
 * VERLAUF: Heute bucht das Spiel Sponsor, Gehalt, Gebaeude und Kredit am Saisonende; Spieltags-Zeilen gibt es nur fuer Transfers
 * (die Taktung auf 20 Spieltage ist Stufe 4 des Konzepts). Der Verlauf zeigt deshalb Start, die gespielten Spieltage mit ihren
 * Transfer-Buchungen, die Prognose bis zum Saisonende und die Saisonabrechnung als eigenen Balken — ohne Spieltags-Posten zu erfinden.
 */

import { getTeamActualSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { offeneVorschussRaten } from "@/lib/ereignisse/buch";
import { gehaltJeSpieltag as jeSpieltagAnzeige } from "@/lib/foundation/spielerprofil-modell";
import { offeneRatenBisSaisonende } from "@/lib/finance/abloese-raten";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { tiefAbHeute } from "@/lib/finance/saison-kredit-tief";
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwarteteSpieltagBuchung } from "@/lib/finance/finanzen-je-spieltag-erwartung";
import { spieltagStand } from "@/lib/season/spieltag-stand";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { dauerkartenSchonInKasse, erwartungJeHeimspiel } from "@/lib/arena/arena-guv";
import { heimSpieltage } from "@/lib/arena/arena-stand";
import { istJeSpieltagSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { kreditSaisonTilgungRaten } from "@/lib/finance/kredit-raten";
import { SEASON_GUV_LAUFEND_POSTEN } from "@/lib/finance/season-end-guv";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { boniZahlungBisSaisonende, offeneBoniFuer, type OffenerBonus } from "@/lib/finance/einsatz-boni-offen";
import { abfindungsRatenDerSaison } from "@/lib/finance/abfindungs-raten";
import { sponsorBasisJahr } from "@/lib/sponsor/sponsor-settlement-service";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { buildTeamKontoauszug, type KontoauszugZeile, type TeamKontoauszug } from "@/lib/finance/kontoauszug";
import { berechneVorstandBudgetStand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import type { FinancesViewModel, TeamFinancesState } from "@/lib/foundation/finances/finances-types";
import { vormerkAnzeigeFuer, type VormerkAnzeige } from "@/lib/market/vormerk-anzeige";
import { tvKorrekturStand } from "@/lib/sponsors/tv-geld";
import { zinsJeSpieltag, zinsProzent, type ZinsSaetze } from "@/lib/finance/zinsen";
import { bekommtPflichtkredit } from "@/lib/finance/geld-selbst";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";

export type VerlaufPunkt = {
  id: string;
  /** "Start", "1" bis "20" oder "Ende". */
  label: string;
  spieltag: number | null;
  art: "start" | "spieltag" | "ende";
  /** Kassenstand nach dieser Station. */
  kasse: number;
  /** Bewegung an dieser Station. */
  bewegung: number;
  gebucht: boolean;
  /** Die Zeilen, die zu dieser Station gehoeren (Kontoauszug). */
  zeilen: KontoauszugZeile[];
  /**
   * Hoehe des Balkens in der Bewegungsleiste (19.12., Chris): beim noch ungebuchten "Ende" nur das, was zur Linie ueber den
   * Spieltagen NOCH FEHLT (Kasse Ende minus Kasse des letzten Spieltags), weil die erwarteten Spieltagsbuchungen schon in den
   * Spieltagsbalken stehen. Sonst gleich `bewegung`.
   */
  balken?: number;
  /** Nur fuer "ende": die erwarteten Posten, wenn noch nichts gebucht ist. */
  prognosePosten?: { key: string; label: string; betrag: number }[];
};

export type FinanzLage = { titel: string; ton: "gut" | "acht" | "warn"; text: string };

export type FinanzSeiteModell = {
  teamId: string;
  teamName: string;
  saisonId: string;
  saisonNummer: number;
  spieltag: number;
  /** Der Tag, der gerade laeuft (abgeschlossene Tage stehen in `spieltag`); null nach gewertetem Tag oder am Saisonende. */
  spieltagLaeuft: number | null;
  spieltageGesamt: number;
  kasse: number;
  gehaltSaison: number;
  gehaltJeSpieltag: number;
  gehaltsraten: number;
  einnahmenBisher: number;
  ausgabenBisher: number;
  guvPrognose: number | null;
  prognoseEnde: number;
  /** Stempel `zinsen`: Leitzins, Dispo und Guthabenzins dieser Saison; `null` ohne die Regel. */
  zinsSaetze?: ZinsSaetze | null;
  prognoseSpanne: number;
  tiefsterStand: number;
  saisonendeGebucht: boolean;
  lage: FinanzLage;
  verlauf: VerlaufPunkt[];
  kontoauszug: TeamKontoauszug;
  /** Offene Einsatz-Boni und -Praemien (zu zahlen oder zu bekommen), Stempel `einsatzBoni`. */
  offeneBoni: Array<OffenerBonus & { spielerName: string; gegenName: string }>;
  /** Buchungen zum Ende der Vorsaison (Abrechnung, Ziele, Vertragsenden): schon in der Startkasse, in keiner Summe dieser Saison. */
  vorsaisonEnde: KontoauszugZeile[];
  stand: VorstandBudgetStand;
  /** Die GuV-Posten, soweit das Finanz-Modell sie liefert. */
  finanzen: TeamFinancesState | null;
  /** Finanzen je Spieltag (22.11.): laeuft diese Saison mit Spieltagsbuchung? */
  jeSpieltag: boolean;
  /** Erwartete Nettobuchung je offenem Spieltag (nur im Modus je Spieltag, sonst 0). */
  erwartetJeSpieltag: number;
  /** Bereits je Spieltag gebuchtes Netto der Saison (Gehalt, Sponsor-Basis, Gebaeude). */
  jeSpieltagGebucht: number;
  /**
   * VORGEMERKTE TRANSFERS (19.12., Stempel `transferImmer`): dieselbe Rechenstelle wie Chronik, Kader und Kopfzeile (`vormerkAnzeigeFuer`).
   * Reservierte Kaeufe und erwartete Erloese direkter Verkaeufe stehen in der Prognose; die Gehaelter nach den Vormerkungen daneben.
   */
  vormerk: VormerkAnzeige;
  /** Jahresgehalt, wenn alle Vormerkungen gelaufen sind (Zugaenge dazu, Abgaenge weg); gleich dem heutigen Jahresgehalt ohne Vormerkung. */
  gehaltSaisonNachVormerk: number;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Aufteilung des Startbalkens (Chris 16.12.): Startbudget, Kaeufe und Verkaeufe des Startfensters.
 * Nur Anzeige; die Summe aller Teile ist die Netto-Startkasse (der Balken „Start“).
 */
export function startAufteilung(zeilen: KontoauszugZeile[]): { budget: number; kaeufe: number; verkaeufe: number; rest: number } {
  const summe = (f: (z: KontoauszugZeile) => boolean) => r2(zeilen.filter(f).reduce((x, z) => x + z.betrag, 0));
  const kader = (z: KontoauszugZeile) => z.art === "kaderaufbau" || z.art === "transfer_kauf" || z.art === "transfer_verkauf";
  return {
    budget: summe((z) => z.art === "startkasse"),
    kaeufe: summe((z) => kader(z) && z.betrag < 0),
    verkaeufe: summe((z) => kader(z) && z.betrag > 0),
    rest: summe((z) => z.art !== "startkasse" && !kader(z)),
  };
}

function saisonNummer(id: string): number {
  return Number(/(\d+)\s*$/.exec(id)?.[1] ?? 1);
}

function spieltagVon(gameState: GameState, matchdayId: string | null): number | null {
  if (!matchdayId) return null;
  const idx = gameState.season.matchdayIds?.indexOf(matchdayId) ?? -1;
  if (idx >= 0) return idx + 1;
  return spieltagNummer(matchdayId);
}

export function buildFinanzSeiteModell(gameState: GameState, teamId: string, finanzen: FinancesViewModel): FinanzSeiteModell {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const kasse = team?.cash ?? 0;
  const saisonId = gameState.season.id;
  const gesamt = Math.max(1, gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 20);
  const tagStand = spieltagStand(gameState);
  const aktuell = tagStand.abgeschlossen;
  const kontoauszug = buildTeamKontoauszug(gameState, teamId, saisonId);
  const vorSaisonNummer = saisonNummer(saisonId) - 1;
  const vorsaisonEnde = vorSaisonNummer >= 1 ? buildTeamKontoauszug(gameState, teamId, `season-${vorSaisonNummer}`).zeilen.filter((z) => z.phase === "saisonende") : [];
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  let f = finanzen.status === "ready" ? finanzen.team : null;

  // Zwei Größen (02.01.): „Gehälter je Saison“ ist schon gebucht plus Rest (dieselbe Funktion wie Kopfleiste, Geldfluss und Tabellen);
  // die Rate je Spieltag, die Gehaltsraten und die Vormerkungen rechnen mit dem heutigen Jahresgehalt der Verträge.
  const jahresgehalt = gameState.rosters.filter((r) => r.teamId === teamId).reduce((x, r) => x + (r.salary ?? 0), 0);
  const gehaltSaison = getTeamActualSalaryTotal(gameState, teamId);
  const gehaltJeSpieltag = jahresgehalt / gesamt;
  const gehaltsraten = gehaltJeSpieltag > 0 ? Math.max(0, kasse) / gehaltJeSpieltag : 0;

  const saisonendeGebucht = (gameState.seasonState.sponsorPayoutLogs ?? []).some(
    (l) => l.teamId === teamId && l.seasonId === saisonId && l.phase === "season_end",
  );

  // Verlauf: Start -> gespielte Spieltage -> Prognose -> Ende.
  const zeilenNachSt = new Map<number, KontoauszugZeile[]>();
  const startZeilen: KontoauszugZeile[] = [];
  const endeZeilen: KontoauszugZeile[] = [];
  for (const z of kontoauszug.zeilen) {
    if (z.phase === "saisonende") endeZeilen.push(z);
    else if (z.phase === "saison") {
      const t = spieltagVon(gameState, z.matchdayId);
      // Startfenster (Chris 16.12.): Kaeufe/Verkaeufe des Kaderaufbaus vor Spieltag 1 gehoeren zum Start, nicht zu Spieltag 1.
      if (t == null || (t === 1 && z.art === "kaderaufbau")) startZeilen.push(z);
      else (zeilenNachSt.get(t) ?? zeilenNachSt.set(t, []).get(t)!).push(z);
    } else startZeilen.push(z);
  }
  // Was schon fuer einen spaeteren Spieltag gebucht ist, steckt bereits in der Kasse: es gehoert zum letzten gespielten Stand (bzw. zum Start),
  // sonst zeigt die Station „heute“ einen anderen Betrag als die Kasse im Kopf.
  for (const [t, zs] of [...zeilenNachSt].sort((a, b) => a[0] - b[0])) {
    if (t <= aktuell) continue;
    if (aktuell >= 1) (zeilenNachSt.get(aktuell) ?? zeilenNachSt.set(aktuell, []).get(aktuell)!).push(...zs);
    else startZeilen.push(...zs);
    zeilenNachSt.delete(t);
  }
  const summe = (zs: KontoauszugZeile[]) => r2(zs.reduce((x, z) => x + z.betrag, 0));
  const bisherSumme = summe(kontoauszug.zeilen.filter((z) => z.phase !== "saisonende"));
  const endeSumme = summe(endeZeilen);
  const kasseStart = r2(kasse - bisherSumme - (saisonendeGebucht ? endeSumme : 0));

  const verlauf: VerlaufPunkt[] = [];
  let lauf = kasseStart;
  verlauf.push({ id: "start", label: "Start", spieltag: null, art: "start", kasse: r2(lauf + summe(startZeilen)), bewegung: summe(startZeilen), gebucht: true, zeilen: startZeilen });
  lauf = verlauf[0]!.kasse;
  for (let t = 1; t <= gesamt; t += 1) {
    const zs = zeilenNachSt.get(t) ?? [];
    const gespielt = t <= aktuell;
    lauf = r2(lauf + summe(zs));
    verlauf.push({ id: `st-${t}`, label: String(t), spieltag: t, art: "spieltag", kasse: lauf, bewegung: summe(zs), gebucht: gespielt, zeilen: zs });
  }
  // Prognose Saisonende: gebucht = Kasse ist schon drin; sonst Kasse + erwartetes GuV. Die GuV zählt Transfers nicht (Abgrenzung,
  // season-end-guv.ts), die schon verbuchten stecken in der Kasse; sie dürfen hier nicht noch einmal abgezogen werden (20.12.).
  // FINANZEN JE SPIELTAG (22.11.): die GuV ist die GANZE Saison; was davon je Spieltag schon gebucht ist, steckt in der Kasse
  // und kommt am Saisonende nicht noch einmal. Die Prognose zeigt nur den Rest.
  const jeSpieltag = istJeSpieltagSaison(gameState);
  // TV-GELDER VOR DER SPONSORWAHL (22.12., Rundgang 3 M5): das Ligageld wird je Spieltag auch ohne Vertrag gebucht (`sponsorBasisJahr`),
  // die GuV fuehrt es erst mit Vertrag. Ohne den Posten stieg die Linie um das TV-Geld und "Ende" fiel wieder darunter.
  if (f && f.guv != null && jeSpieltag && !saisonendeGebucht && getTeamSponsorContract(gameState, teamId) == null) {
    const bisher = f.guvPosten ?? [];
    const steckt = bisher.some((p) => (p.key === "sponsor" || p.key === "tvgeld") && Math.abs(p.amount) > 0.004);
    const tv = steckt ? 0 : r2(sponsorBasisJahr(gameState, teamId));
    if (tv > 0.004) {
      const posten = { key: "tvgeld" as const, label: "TV-Gelder", amount: tv, counted: true, note: "je Spieltag gezahlt, auch vor der Sponsorwahl" };
      f = { ...f, guv: r2(f.guv + tv), totalIncome: r2(f.totalIncome + tv), guvPosten: [posten, ...bisher.filter((p) => p.key !== "tvgeld")] };
    }
  }
  const guv = f?.guv ?? null;
  // Behandlungskosten (Leiden) und Zinsen stehen nicht in der GuV: sie stecken in der Kasse und zählen hier nicht als „schon gebuchte GuV“.
  const gebuchtJe = jeSpieltag ? summeSpieltagBuchungen(gameState, teamId) : null;
  // Der Kreditrueckfluss (Geber) steht ebenfalls nicht in der GuV: mit abgezogen zaehlte die Prognose ihn als fehlendes Geld.
  const jeSpieltagGebucht = gebuchtJe ? r2(gebuchtJe.cashDelta - gebuchtJe.leidenBehandlung - gebuchtJe.zinsen - gebuchtJe.kreditEingang) : 0;
  // KREDITRATEN JE SPIELTAG (22.11.): die GuV zaehlt nur den Zins, die Tilgung steht aber in der Kasse (gebucht) und kommt noch (offen).
  // Die ganze Saisontilgung zieht die Prognose deshalb zusaetzlich ab; ohne Raten-Saison ist es 0 und nichts aendert sich.
  const kreditTilgung = jeSpieltag && !saisonendeGebucht ? kreditSaisonTilgungRaten(gameState, teamId) : 0;
  // ABFINDUNGSRATEN (22.12.): nicht in der GuV, aber gebucht bzw. offen in der Kasse; die Prognose zieht die ganze Saisonsumme ab (Muster Kredittilgung).
  const abfindungRaten = jeSpieltag && !saisonendeGebucht ? abfindungsRatenDerSaison(gameState, teamId) : 0;
  // Vorgemerkte Kaeufe (reserviert) und Verkaeufe (Schaetzung): gebucht wird erst im Fenster, die Prognose rechnet sie schon ein.
  const vormerk = vormerkAnzeigeFuer(gameState, teamId);
  const vormerkKauf = saisonendeGebucht ? 0 : vormerk.reserviert;
  const vormerkVerkauf = saisonendeGebucht ? 0 : vormerk.erloesErwartet;
  // Eine Abgabe ohne Käufer ist eine Auflösung (kostet Abfindung) und heißt auch hier so.
  const aufloesungen = vormerk.verkaeufe.filter((v) => v.aufloesung).length;
  const vormerkAbgangText = aufloesungen === 0 ? "Verkäufe" : aufloesungen === vormerk.verkaeufe.length ? "Auflösungen" : "Verkäufe und Auflösungen";
  // OFFENE BONI (22.12.): was bis Saisonende an Einsatz-Boni noch faellig werden kann, zaehlt als Ausgabe (Hoechstbetrag); eigene Anspruechen zaehlen nicht (ungewiss).
  const boni = saisonendeGebucht ? 0 : boniZahlungBisSaisonende(gameState, teamId);
  // SAISON_KREDIT (22.12.): Abloese-Raten, die bis Saisonende faellig werden, sind sicher und gehoeren in die Vorschau (die GuV kennt sie nicht).
  const raten = saisonKreditAktivFuer(gameState) && !saisonendeGebucht ? offeneRatenBisSaisonende(gameState, teamId, aktuell) : [];
  const ratenSumme = r2(raten.reduce((x, p) => x + p.betrag, 0));
  // LAUFENDE POSTEN, EREIGNIS-BRIEFE und SPONSORENTERMIN sind beim Entstehen schon gebucht (Kasse) und zaehlen nur in der GuV; offen sind allein die
  // Boni und Abfindungsraten (unten) und die Vorschuss-Raten, die noch zurueckkommen. Ohne den Abzug stand der Sponsorentermin doppelt in der Prognose.
  const schonGebucht = new Set<string>([...SEASON_GUV_LAUFEND_POSTEN, "ereignisse", "sponsorereignisse"]);
  const guvOffen = (f?.guvPosten ?? []).filter((p) => p.counted && schonGebucht.has(p.key)).reduce((x, p) => x + p.amount, 0);
  const vorschussOffen = saisonendeGebucht ? [] : offeneVorschussRaten(gameState, teamId);
  const vorschussSumme = r2(vorschussOffen.reduce((x, p) => x + p.betrag, 0));
  // DAUERKARTEN (25.12.): die Wahl zahlt sofort in die Kasse und steht in keiner Spieltagsbuchung, die GuV fuehrt sie trotzdem. Ohne diesen Abzug
  // zaehlte die Prognose das Geld doppelt.
  const dauerInKasse = saisonendeGebucht ? 0 : dauerkartenSchonInKasse(gameState, teamId);
  const erwartung = saisonendeGebucht ? 0 : r2((guv ?? 0) - (saisonendeGebucht ? 0 : guvOffen) + vorschussSumme - jeSpieltagGebucht - dauerInKasse - kreditTilgung - abfindungRaten - vormerkKauf + vormerkVerkauf + ratenSumme - boni);
  const prognosePosten = saisonendeGebucht
    ? undefined
    : [
        ...(f?.guvPosten ?? [])
          .filter((p) => p.counted && p.key !== "transfers" && !schonGebucht.has(p.key) && Math.abs(p.amount) > 0.004)
          // Tickets stehen getrennt: Tageskasse der Spiele und Dauerkarten.
          .flatMap((p) =>
            p.teile
              ? p.teile
                  .filter((t) => Math.abs(t.amount) > 0.004)
                  .map((t) => ({ key: t.key === "spiele" ? p.key : "dauerkarten", label: t.key === "spiele" ? "Ticket-Einnahmen Spiele" : t.label, betrag: r2(t.amount) }))
              : [{ key: p.key as string, label: p.label, betrag: r2(p.amount) }],
          ),
        // Sofort bezahlte Dauerkarten liegen schon in der Kasse: sie stehen oben in der GuV, kommen aber nicht noch einmal.
        ...(dauerInKasse > 0.004 ? [{ key: "dauerkarten_erhalten", label: "Abzüglich: Dauerkarten schon in der Kasse", betrag: r2(-dauerInKasse) }] : []),
        ...(Math.abs(jeSpieltagGebucht) > 0.004
          ? [{ key: "spieltag_gebucht", label: "Abzüglich: schon je Spieltag gebucht", betrag: r2(-jeSpieltagGebucht) }]
          : []),
        ...(Math.abs(kreditTilgung) > 0.004 ? [{ key: "kredittilgung", label: "Kredittilgung (Bilanz, nicht GuV)", betrag: r2(-kreditTilgung) }] : []),
        ...(abfindungRaten > 0.004 ? [{ key: "abfindungsraten", label: "Raten für aufgelöste Verträge", betrag: r2(-abfindungRaten) }] : []),
        ...(vormerkKauf > 0.004 ? [{ key: "vormerk_kauf", label: "Zugesagte und geplante Käufe (reserviert)", betrag: r2(-vormerkKauf) }] : []),
        ...(Math.abs(vormerkVerkauf) > 0.004 ? [{ key: "vormerk_verkauf", label: `Zugesagte ${vormerkAbgangText} (Schätzung)`, betrag: r2(vormerkVerkauf) }] : []),
        ...(boni > 0.004 ? [{ key: "einsatz_boni", label: "Offene Einsatz-Boni (höchstens)", betrag: r2(-boni) }] : []),
        ...(Math.abs(ratenSumme) > 0.004 ? [{ key: "abloese_raten", label: "Offene Ablöse-Raten", betrag: ratenSumme }] : []),
        ...(vorschussSumme > 0.004 ? [{ key: "vorschuss_raten", label: "Offene Vorschuss-Rückzahlungen", betrag: vorschussSumme }] : []),
      ];
  let prognoseEnde = saisonendeGebucht ? kasse : r2(kasse + erwartung);
  // Gespielte Spieltage nach heute tragen die heutige Kasse fort (flach), damit die Linie bis zum Ende sichtbar bleibt.
  // Im Modus je Spieltag laeuft die Linie mit der erwarteten Spieltagsbuchung weiter (Gehalt, Sponsor-Basis, Gebaeude).
  const erwartung1 = jeSpieltag && !saisonendeGebucht ? erwarteteSpieltagBuchung(gameState, teamId) : null;
  const erwartetJeSpieltag = erwartung1 ? r2(erwartung1.netto) : 0;
  // HEIMSPIEL (19.12., Chris): Tickets kommen nur an Heimspieltagen (im Mittel je Spieltag erwartet), die Linie zeigt sie deshalb
  // an den Heimspieltagen voll und an den Auswaertsspieltagen gar nicht. Ohne Arena-Regel oder ohne Spielplan bleibt es beim Mittel.
  const heimTage = erwartung1 && arenaAktiv(gameState) ? new Set(heimSpieltage(gameState, teamId)) : null;
  const heimWert = heimTage && heimTage.size > 0 ? erwartungJeHeimspiel(gameState, teamId) : 0;
  const ohneTickets = erwartung1 ? erwartung1.netto - erwartung1.tickets : 0;
  // TV-SCHLUSSKORREKTUR (22.12.): am letzten Spieltag wird das TV-Geld auf den Anspruch nach Endtabelle ausgeglichen. Ohne den Posten uebersieht die Linie
  // (und damit `tiefAbHeute`, also der Saison-Kredit) dort eine Delle; das Saisonende selbst (`prognoseEnde`) enthaelt sie schon ueber die GuV.
  const tvSchluss = saisonendeGebucht ? null : tvKorrekturStand(gameState, teamId);
  const tvSchlussBetrag = tvSchluss && !tvSchluss.gebucht ? tvSchluss.betrag : 0;
  // ZINSEN (Stempel `zinsen`): je offenem Spieltag auf den Stand, mit dem die Linie in ihn hineingeht (gleiche Rechnung wie die Buchung).
  const saetze = zinsSaetzeFuer(gameState);
  const mitZinsen = jeSpieltag && !saisonendeGebucht ? saetze : null;
  let zinsSumme = 0;
  let laufKasse = kasse;
  for (const p of verlauf) {
    if (p.art === "spieltag" && !p.gebucht) {
      const rateHeute = raten.reduce((x, posten) => x + (posten.spieltag === p.spieltag ? posten.betrag : 0), 0);
      const tvHeute = p.spieltag === gesamt ? tvSchlussBetrag : 0;
      const vorschussHeute = vorschussOffen.reduce((x, posten) => x + (posten.spieltag === p.spieltag ? posten.betrag : 0), 0);
      const zinsHeute = mitZinsen ? r2(zinsJeSpieltag(laufKasse, gesamt, mitZinsen)) : 0;
      zinsSumme = r2(zinsSumme + zinsHeute);
      const heuteWert = r2((heimTage && heimTage.size > 0 ? r2(ohneTickets + (heimTage.has(p.spieltag ?? -1) ? heimWert : 0)) : erwartetJeSpieltag) + rateHeute + vorschussHeute + tvHeute + zinsHeute);
      laufKasse = r2(laufKasse + heuteWert);
      p.kasse = laufKasse;
      p.bewegung = heuteWert;
    }
  }
  if (zinsSumme !== 0) {
    prognoseEnde = r2(prognoseEnde + zinsSumme);
    prognosePosten?.push({ key: "zinsen", label: zinsSumme < 0 ? "Strafzinsen aufs Minus (Schätzung)" : "Guthabenzinsen (Schätzung)", betrag: zinsSumme });
    // Die geschaetzten Zinsen gehoeren auch in die GuV dieser Seite, sonst wichen GuV-Zahl und Geldfluss voneinander ab.
    if (f && f.guv != null) {
      const key = zinsSumme < 0 ? ("strafzinsen" as const) : ("guthabenzinsen" as const);
      const bisher = f.guvPosten ?? [];
      const posten = bisher.some((p) => p.key === key)
        ? bisher.map((p) => (p.key === key ? { ...p, amount: r2(p.amount + zinsSumme), note: "gebucht plus Schätzung" } : p))
        : [...bisher, { key, label: zinsSumme < 0 ? "Strafzinsen aufs Minus" : "Guthabenzinsen", amount: zinsSumme, counted: true, note: "Schätzung" }];
      f = {
        ...f,
        guv: r2(f.guv + zinsSumme),
        totalIncome: r2(f.totalIncome + Math.max(0, zinsSumme)),
        totalExpenses: r2(f.totalExpenses - Math.min(0, zinsSumme)),
        guvPosten: posten,
      };
    }
  }
  verlauf.push({
    id: "ende",
    label: "Ende",
    spieltag: null,
    art: "ende",
    kasse: prognoseEnde,
    bewegung: saisonendeGebucht ? endeSumme : r2(erwartung + zinsSumme),
    // Chris 19.12.: der Endbalken zeigt, was zur Linie noch fehlt (nicht den Rest inklusive der Spieltage, die schon als Balken stehen).
    balken: saisonendeGebucht ? undefined : r2(prognoseEnde - laufKasse),
    gebucht: saisonendeGebucht,
    zeilen: endeZeilen,
    prognosePosten,
  });

  const tiefsterStand = Math.min(...verlauf.map((p) => p.kasse));
  const offen = Math.max(0, gesamt - aktuell);
  const prognoseSpanne = r2(offen * 0.3);

  // ABNAHME 19.11., Fehler F8 (docs/design/abnahme-saison-19-11.md): die Lage zaehlte nur Gehaltsraten in der Kasse und hiess
  // „Solide · Kein Handlungsdruck“, waehrend dieselbe Seite eine Prognose von −89,9 C zum Saisonende zeigte (Gehalt und Apron
  // werden erst am Saisonende gebucht, ohne Sponsor fehlt die Einnahme). Eine negative Prognose, die noch nicht gebucht ist,
  // geht jetzt vor: sie ist der Handlungsdruck.
  const pflichtkredit = bekommtPflichtkredit(gameState, teamId);
  const strafzinsText = saetze ? ` Solange kostet das ${zinsProzent(saetze.dispo)} Strafzins je Saison.` : "";
  const lage: FinanzLage =
    kasse < 0
      ? { titel: "Im Minus", ton: "warn", text: `Die Kasse ist negativ.${strafzinsText} ${pflichtkredit ? "Am Kassensturz kommt der Pflichtkredit." : "Nimm einen Kredit auf oder verkaufe einen Spieler."}` }
      : saisonKreditAktivFuer(gameState) && !saisonendeGebucht && tiefAbHeute({ kasse, prognoseEnde, saisonendeGebucht, verlauf }) < -0.049
        ? {
            titel: "Kasse vor Saisonende im Minus",
            ton: "warn",
            text: `Bis zur Schlussabrechnung rutscht die Kasse bis auf ${zahlDe(tiefAbHeute({ kasse, prognoseEnde, saisonendeGebucht, verlauf }))} C, danach ${prognoseEnde >= 0 ? "steigt sie auf" : "steht sie bei"} ${zahlDe(prognoseEnde)} C. Den passenden Kreditvorschlag findest du im Reiter Kredite.`,
          }
      : !saisonendeGebucht && prognoseEnde < 0
        ? {
            titel: "Saisonende im Minus",
            ton: "warn",
            text: `Die Prognose zum Saisonende liegt bei ${zahlDe(prognoseEnde)} C. ${pflichtkredit ? "Ohne Gegensteuern kommt am Kassensturz der Pflichtkredit." : "Einen Kredit bekommst du nicht von selbst."}`,
          }
      : gehaltJeSpieltag <= 0
        ? { titel: "Solide", ton: "gut", text: "Noch keine Gehälter. Die Kasse steht ganz für den Kader bereit." }
      : gehaltsraten < 1
        ? { titel: "Knapp", ton: "acht", text: "Weniger als eine Gehaltsrate Reserve. Jeder Kauf geht auf die Rate." }
        : gehaltsraten < 2
          ? { titel: "Eng", ton: "acht", text: "Eine bis zwei Gehaltsraten Reserve. Wenig Spielraum." }
          : { titel: "Solide", ton: "gut", text: "Mehr als zwei Gehaltsraten Reserve. Kein Handlungsdruck." };

  return {
    teamId,
    teamName: team?.name ?? "Dein Team",
    saisonId,
    saisonNummer: saisonNummer(saisonId),
    spieltag: aktuell,
    spieltagLaeuft: tagStand.laeuft,
    spieltageGesamt: gesamt,
    kasse: r2(kasse),
    gehaltSaison: r2(gehaltSaison),
    // Dieselbe Rundung wie Kopfzeile und Transfermarkt (23.12.).
    gehaltJeSpieltag: Math.round((jeSpieltagAnzeige(jahresgehalt, gesamt) ?? 0) * 100) / 100,
    gehaltsraten: r2(gehaltsraten),
    // Geliehenes Geld ist keine Einnahme (Spieltest 22.12.): die Kredit-Aufnahme bleibt im Kontoauszug, zählt hier aber nicht mit.
    einnahmenBisher: r2(kontoauszug.summeZufluss - Math.max(0, kontoauszug.jeArt.kredit_aufnahme ?? 0)),
    ausgabenBisher: kontoauszug.summeAbfluss,
    guvPrognose: f?.guv ?? null,
    prognoseEnde,
    zinsSaetze: saetze,
    prognoseSpanne,
    tiefsterStand: r2(tiefsterStand),
    saisonendeGebucht,
    lage,
    verlauf,
    kontoauszug,
    offeneBoni: offeneBoniFuer(gameState, teamId).map((b) => {
      const gegen = b.rolle === "zahlt" ? b.vertrag.empfaengerTeamId : b.vertrag.zahlerTeamId;
      return { ...b, spielerName: b.vertrag.playerName ?? "Spieler", gegenName: gegen ? vereinsName(gameState, gegen) : "den Spieler selbst" };
    }),
    vorsaisonEnde,
    stand,
    finanzen: f,
    jeSpieltag,
    erwartetJeSpieltag,
    jeSpieltagGebucht: r2(jeSpieltagGebucht),
    vormerk,
    gehaltSaisonNachVormerk: r2(jahresgehalt + vormerk.gehaltZugang - vormerk.gehaltAbgang),
  };
}

/** Rundet wie die Zahlen auf der Seite (halbe Werte weg von der Null), sonst steht -2,8 im Satz und -2,9 im Reiter. */
export function zahlDe(wert: number): string {
  const text = wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return text === "-0,0" ? "0,0" : text.replace("-", "−");
}
