import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { buildArenaAufstellung, buildArenaAufstellungBeide } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { buildArenaStrategieBeide } from "@/lib/foundation/battle-arena/arena-strategie-adapter";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { buildArenaMatchSeed, buildBahnPodMatchSeed, buildBattlefieldPodMatchSeed, buildMiniDmFfaPodMatchSeed } from "@/lib/battle/arena-seed";
import { getMiniDmPodsForMatchday, getPodsForMatchday } from "@/lib/season/mini-dm-pod-schedule";
import { battlefieldFormatFuer } from "@/lib/resolve/battlefield-format";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { ppTagesankerFuer, ppTagesverteilungFuer } from "@/lib/resolve/pp-tagesanker";
import { climbingFormatFuer } from "@/lib/resolve/climbing-format";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";
import { basketballPusteFuer } from "@/lib/resolve/basketball-puste";
import { tdmFormatIdFuer } from "@/lib/resolve/tdm-format";
import { basketballReboundAktivFuer } from "@/lib/resolve/basketball-rebound";
import { ispyRuheAktivFuer } from "@/lib/resolve/ispy-ruhe";
import { bestechungUmschlag } from "@/lib/resolve/bestechung-spieltag";
import { dirtySportUmschlag } from "@/lib/resolve/dirty-sport";
import { streitZeitUmschlag } from "@/lib/resolve/streit-zeit";
import { wettessenKoennenUmschlag } from "@/lib/resolve/wettessen-koennen";
import { wettessenGerichteUmschlag } from "@/lib/resolve/wettessen-gerichte";
import { ispyGemeinsamAktivFuer } from "@/lib/resolve/ispy-gemeinsam";
import { fechtenPlankeAktivFuer } from "@/lib/resolve/fechten-planke";
import { kampfartUmschlag } from "@/lib/resolve/kampfart-nachtrag";
import { spurtTackleNaeheUmschlag } from "@/lib/resolve/spurt-tackle-naehe";
import { spurtDraengelnUmschlag } from "@/lib/resolve/spurt-draengeln";
import { takeshiPoolAktivFuer } from "@/lib/resolve/takeshi-pool";
import { sozialBausteinUmschlag } from "@/lib/resolve/sozial-baustein";
import { charakterAnweisungenUmschlag } from "@/lib/resolve/charakter-anweisungen";
import { zurufeUmschlag } from "@/lib/resolve/eingriffe-zurufe";
import { zurufKiFehlerUmschlag } from "@/lib/resolve/ki-stufen-zuruf";
import { eingriffeUmschlag } from "@/lib/resolve/eingriffe-regel";
import { kampfLeichtAktivFuer } from "@/lib/resolve/kampf-leicht";
import { tdmFaelltFuer } from "@/lib/resolve/tdm-faellt";
import { tdmAngriffstempoFuer } from "@/lib/resolve/tdm-angriffstempo";
import { tdmWendigkeitFuer } from "@/lib/resolve/tdm-wendigkeit";
import { tdmSammelnFuer } from "@/lib/resolve/tdm-sammeln";
import { tdmAnteileFuer } from "@/lib/resolve/tdm-anteile";
import { tdmRollenAufstellungAktivFuer } from "@/lib/resolve/tdm-rollen-aufstellung";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";
import { schiriNachsichtUmschlag } from "@/lib/resolve/schiri-nachsicht";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { kampfRollenUmschlag } from "@/lib/resolve/kampf-rollen";
import { podFormatUmschlag } from "@/lib/battle/pod-format-umschlag";
import { minidmFallenUmschlag } from "@/lib/resolve/minidm-fallen";
import { minidmSchuetzenUmschlag } from "@/lib/resolve/minidm-schuetzen";
import { battlefieldBundUmschlag } from "@/lib/resolve/battlefield-bund";
import { zeitfahrenStreckeFuer } from "@/lib/resolve/zeitfahren-strecke";
import { zeitfahrenRundfahrtUmschlag } from "@/lib/resolve/zeitfahren-rundfahrt";
import { streckenAbschnitteUmschlag } from "@/lib/resolve/strecken-abschnitte";
import { staffelStreckeUmschlag } from "@/lib/resolve/staffel-strecke";
import { zeitfahrenEtappenProfilUmschlag } from "@/lib/resolve/zeitfahren-etappen-profil";
import { zeitfahrenKontaktNaeheUmschlag } from "@/lib/resolve/zeitfahren-kontakt-naehe";
import { zeitfahrenEchteKarteUmschlag } from "@/lib/resolve/zeitfahren-echte-karte";
import { bahnKontaktAktivFuer } from "@/lib/resolve/bahn-kontakt";
import { takeshiKursFuer } from "@/lib/resolve/takeshi-kurs";
import { DAUER_DISZIPLINEN, dauerRegelFuer, istDauerDisziplin, istDauerNeu2Disziplin } from "@/lib/resolve/dauer-nach-kadergroesse";
import { climbingRouteFuer } from "@/lib/resolve/climbing-route";
import { climbingMauersturmUmschlag } from "@/lib/resolve/climbing-mauersturm";
import { climbingWertungFuer } from "@/lib/resolve/climbing-wertung";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import { istSpielzeitDisziplin, spielzeitRegelFuer } from "@/lib/resolve/spielzeit-regel";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { hockeyFormatFuer } from "@/lib/resolve/hockey-rollen";
import { hockeyModusFuer } from "@/lib/resolve/hockey-modus";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { showcaseJuryAktivFuer, showcaseRegelFuer } from "@/lib/resolve/showcase-regel";
import { gastRueckfallUmschlag } from "@/lib/resolve/gast-rueckfall";
import { basketballFormatUmschlag, footballFormatUmschlag, gewichthebenFormatUmschlag, spurtFormatUmschlag, zeitfahrenTypUmschlag } from "@/lib/resolve/format-varianten";
import { WERTUNG_EIN_MASS_DISZIPLINEN, wertungEinMassFuer } from "@/lib/resolve/wertung-ein-mass";
import { wertungsModusAnders, wertungsModusFuer } from "@/lib/resolve/wertungs-modus";

/**
 * PP-SKALA IM EINGABE-HASH (18.11.): der Vorlauf rechnet die Spieler-PP mit (Boxscore -> PP). Wechselt
 * die Skala eines Spielstands, nachdem der Vorlauf gelaufen ist (Umstellung mitten in der Saison,
 * lib/resolve/wertungs-skalen.ts), ist die Vorberechnung veraltet und wird neu gerechnet. In einer
 * alten Saison bleibt der Hash Zeichen fuer Zeichen der alte (kein neuer Schluessel).
 */
function ppSkalaTeil(gameState: GameState, matchdayId: string): { ppSkala?: "c2"; ppTagesanker?: "t1"; ppTagesverteilung?: "v1" } {
  const modus = ppSkalaModus(gameState, matchdayId);
  if (modus !== "an") return {};
  // PP-TAGESANKER (scharf 22.11., lib/resolve/pp-tagesanker.ts): nur bei gestempeltem Tagesanker
  // ein eigener Schluessel -- ohne Stempel bleibt der Hash Zeichen fuer Zeichen der bisherige.
  if (!ppTagesankerFuer(gameState, matchdayId)) return { ppSkala: "c2" };
  return { ppSkala: "c2", ppTagesanker: "t1", ...(ppTagesverteilungFuer(gameState, matchdayId) ? { ppTagesverteilung: "v1" as const } : {}) };
}

/**
 * OPUS-AUFLAGE B2 (`docs/design/battle-arena-auto-run-anbindung-plan-16-10.md` Abschnitt 9,
 * Punkt 2; Plan Abschnitt 5.2 "Eingabe-Fingerabdruck fehlt"): EIN Fingerabdruck ueber ALLES, was
 * ein Arena-Duell dieser Disziplin dieses Spieltags tatsaechlich bestimmt — nicht nur die
 * Aufstellungs-Signatur des Snapshots (`buildMatchdayResolveSignature`, die nur Slots/Formkarten/
 * Verfuegbarkeit deckt, s. dortiger Kommentar), sondern zusaetzlich:
 *
 *   - die Saat jedes Fixtures dieser Disziplin (`buildArenaMatchSeed`) — deckt Formkarten
 *     (seit 15.10. in die Saat gekoppelt) UND den Mutator-Wurf implizit mit ab, weil beide in den
 *     ECHTEN Kader/Aufstellungs-Daten unten landen, nicht weil der String selbst sie enthaelt;
 *   - den vollen Kader BEIDER Seiten jedes Fixtures (`buildArenaTeam`) — Attribute, Form,
 *     Trait-Zuschlaege;
 *   - die Teilaufstellung beider Seiten (`buildArenaAufstellungBeide`) — Slot-Zuordnung je Spieler;
 *   - den ECHTEN Spieltagswurf der Mutatoren (`mutatoren`, vom Aufrufer uebergeben — der Vorlauf
 *     zieht ihn ohnehin schon fuer `runBattleModeArenaMatchday()`, s. dort);
 *   - den Verletzungsstand des Spieltags (`ermittleArenaVerletzungsstand`, Chris 18.11.,
 *     docs/design/verletzung-regel-18-11.md) implizit ueber den Kader: ein heute Verletzter steht
 *     dort mit 50 % seiner Eignung, ein aus einem Vorspieltag Gesperrter fehlt (und hat keinen Platz
 *     in der Aufstellung). Faellt der Wurf anders als beim Vorlauf, kippt der Hash;
 *   - einen Hash der Motor-Dateien selbst (`battle-mode.engine.js`/`battle-mode.rezepte.js`), weil
 *     ein Deploy zwischen Vorlauf und Buchung die Rechenvorschrift aendern koennte.
 *
 * Wird VOM VORLAUF beim Start/Ende gespeichert (`ArenaVorlaufDisziplinEintrag.eingabeHash`) UND
 * ERNEUT von `resolveMatchdayPreviewToBook()` (`lib/foundation/matchday-resolve-snapshot.ts`) beim
 * Buchen berechnet — weicht er ab, wird die Vorberechnung fuer diesen Spieltag NICHT gebucht
 * (Plan Abschnitt 9, Punkt 2: "nicht nur diagnostisch speichern"). Rein lesend, keine
 * Seiteneffekte, kein Playwright-Import -- importierbar ueberall, wo `GameState` schon bekannt ist.
 */

let motorDateiHashCache: string | null = null;

/**
 * REINE LESESONDEN AUSSERHALB DES HASHES (07.12., docs/design/arena-overlays-live-07-12.md): ein Block der Engine zwischen einer
 * Zeile `// <hash-aus> ...` und einer Zeile `// </hash-aus>` (je ganze Zeilen samt Zeilenende) zaehlt nicht zum Motor-Hash. Dort
 * stehen nur reine Anzeige-Sonden ohne rr() und ohne Schreibzugriff (Waechter: Wertungs-Fingerabdruck unveraendert). Ohne Block ist
 * das Ergebnis Byte fuer Byte die Datei; MIT Block ist es genau die Datei vor dem Einfuegen -- ein laufender Spieltag, dessen Vorlauf
 * vor dem Deploy gerechnet wurde, behaelt seinen Eingabe-Hash und wird nicht verworfen oder neu gerechnet.
 */
export function motorTextOhneHashAus(text: string): string {
  return text.replace(/^[ \t]*\/\/ <hash-aus>[^\n]*\n[\s\S]*?^[ \t]*\/\/ <\/hash-aus>[^\n]*\n/gm, "");
}

function leseMotorDateiHash(): string {
  if (motorDateiHashCache) return motorDateiHashCache;
  const hash = createHash("sha256");
  for (const datei of ["battle-mode.engine.js", "battle-mode.rezepte.js"]) {
    const dateiPfad = path.resolve(process.cwd(), "public", "mockups", datei);
    if (existsSync(dateiPfad)) {
      const roh = readFileSync(dateiPfad);
      const text = roh.toString("utf8");
      hash.update(text.includes("// <hash-aus>") ? Buffer.from(motorTextOhneHashAus(text), "utf8") : roh);
    } else {
      hash.update(`fehlt:${datei}`);
    }
  }
  motorDateiHashCache = hash.digest("hex");
  return motorDateiHashCache;
}

export function berechneArenaEingabeHash(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
  mutatoren: readonly string[];
}): string {
  const fixtures = findeSpieltagsFixtures(input.gameState, input.matchdayId);
  const verletzungsstand = ermittleArenaVerletzungsstand(input);
  const teile: string[] = [];
  for (const fixture of [...fixtures].sort((left, right) =>
    `${left.homeTeamId}:${left.awayTeamId}`.localeCompare(`${right.homeTeamId}:${right.awayTeamId}`),
  )) {
    const seed = buildArenaMatchSeed({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      disciplineId: input.disciplineId,
      homeTeamId: fixture.homeTeamId,
      awayTeamId: fixture.awayTeamId,
    });
    const heim = buildArenaTeam(input.gameState, fixture.homeTeamId, undefined, verletzungsstand);
    const gast = buildArenaTeam(input.gameState, fixture.awayTeamId, undefined, verletzungsstand);
    const aufstellung = buildArenaAufstellungBeide(input.gameState, fixture.homeTeamId, fixture.awayTeamId, input.matchdayId, verletzungsstand);
    // STRATEGIE-VORLAGE (Pilot Wettessen, 17.11.): bestimmt das Duell mit, gehoert also in den Hash --
    // eine nach dem Vorlauf geaenderte Vorlage verwirft die Vorberechnung wie jede andere Eingabe.
    // Neutral/Flagge aus -> null -> der Teil ist Zeichen fuer Zeichen der alte (Hash unveraendert).
    const strategie = buildArenaStrategieBeide(
      input.gameState,
      fixture.homeTeamId,
      fixture.awayTeamId,
      input.matchdayId,
      [input.disciplineId],
    );
    // ZURUFE (30.12., lib/resolve/eingriffe-zurufe.ts): ohne Ruf ein leeres Objekt, der Teil bleibt Zeichen fuer Zeichen der alte.
    const zurufe = zurufeUmschlag(input.gameState, input.disciplineId, input.matchdayId, fixture.homeTeamId, fixture.awayTeamId);
    const kiFehler = zurufKiFehlerUmschlag(input.gameState, input.disciplineId, input.matchdayId, fixture.homeTeamId, fixture.awayTeamId);
    teile.push(JSON.stringify(strategie ? { seed, heim, gast, aufstellung, strategie, ...zurufe, ...kiFehler } : { seed, heim, gast, aufstellung, ...zurufe, ...kiFehler }));
  }
  const mutatoren = [...input.mutatoren].map((trait) => String(trait).trim()).filter(Boolean).sort();

  return createHash("sha256")
    .update(JSON.stringify({ disciplineId: input.disciplineId, teile, mutatoren, motorHash: leseMotorDateiHash(), ...ppSkalaTeil(input.gameState, input.matchdayId),
      // CLIMBING-FORMAT (Canyon live, 18.11., lib/resolve/climbing-format.ts): nur fuer Climbing, damit ein
      // Formatwechsel nach dem Vorlauf die Vorberechnung verwirft; jede andere Disziplin behaelt ihren Hash.
      ...(input.disciplineId === "climbing" ? { climbingFormat: climbingFormatFuer(input.gameState, input.matchdayId) } : {}),
      // HOCKEY-TORWART (22.11., lib/resolve/hockey-torwart.ts): nur fuer Hockey, aus demselben Grund.
      ...(input.disciplineId === "hockey" ? { hockeyTorwart: hockeyTorwartFuer(input.gameState, input.matchdayId) } : {}),
      // BASKETBALL-PUSTE (22.11., lib/resolve/basketball-puste.ts): nur fuer Basketball, aus demselben Grund.
      ...(input.disciplineId === "basketball" ? { basketballPuste: basketballPusteFuer(input.gameState, input.matchdayId) } : {}),
      // BASKETBALL-REGEL "DEFENSE" (28.11., lib/resolve/basketball-regel.ts): nur wenn sie gilt -- ein Vorlauf mit der Regel
      // "puste" behaelt seinen bisherigen Hash.
      ...(input.disciplineId === "basketball" && basketballFormatFuer(input.gameState, input.matchdayId) === "defense" ? { basketballRegel: "defense" } : {}),
      // BASKETBALL-REGEL "RANG" (07.12.): eigener Wert, damit ein Vorlauf mit der Regel "defense" seinen Hash behaelt.
      ...(input.disciplineId === "basketball" && basketballFormatFuer(input.gameState, input.matchdayId) === "rang" ? { basketballRegel: "rang" } : {}),
      // HOCKEY-ROLLEN (28.11., lib/resolve/hockey-rollen.ts): nur wenn sie gilt -- ein Vorlauf ohne Rollen behaelt seinen Hash.
      ...(input.disciplineId === "hockey" && hockeyFormatFuer(input.gameState, input.matchdayId) === "rollen" ? { hockeyRollen: "rollen" } : {}),
      // HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): nur im Shootout -- ein Feldspiel-Vorlauf behaelt seinen Hash.
      ...(input.disciplineId === "hockey" && hockeyModusFuer(input.gameState, input.matchdayId) === "shootout" ? { hockeyModus: "shootout" } : {}),
      // FORMAT-VARIANTEN (29.11., lib/resolve/format-varianten.ts): Spurt nur in einer Saison mit Ziehung -- ohne Ziehung behaelt
      // der Spurt-Vorlauf seinen Hash (der Motor zieht dann per Saat, wie vorher). Hockey und Breaking laufen ueber ihre Felder.
      ...(input.disciplineId === "spurt" ? spurtFormatUmschlag(input.gameState, input.matchdayId) : {}),
      // SPURT TACKLE NUR BEI NAEHE (23.12., lib/resolve/spurt-tackle-naehe.ts): nur unter "neu" -- ein Vorlauf mit der alten Reichweite behaelt seinen Hash.
      ...(input.disciplineId === "spurt" ? spurtTackleNaeheUmschlag(input.gameState, input.matchdayId) : {}),
      ...(input.disciplineId === "spurt" ? spurtDraengelnUmschlag(input.gameState, input.matchdayId) : {}),
      // BASKETBALL-DREIER (29.11.): nur im Dreier-Shootout -- ein Standard-Vorlauf behaelt seinen Hash.
      ...(input.disciplineId === "basketball" ? basketballFormatUmschlag(input.gameState, input.matchdayId) : {}),
      // FOOTBALL-GOAL-LINE-STAND (30.11.): nur im Goal-Line-Stand -- ein Standard-Vorlauf behaelt seinen Hash.
      ...(input.disciplineId === "football" ? footballFormatUmschlag(input.gameState, input.matchdayId) : {}),
      // GEWICHTHEBEN-SCHICHT (29.11.): nur in der Schicht -- ein Hantel-Vorlauf behaelt seinen Hash.
      ...(input.disciplineId === "gewichtheben" ? gewichthebenFormatUmschlag(input.gameState, input.matchdayId) : {}),
      // BREAKING-FORMAT (22.11., lib/resolve/breaking-format.ts): nur fuer Breaking, aus demselben Grund.
      ...(input.disciplineId === "breaking" ? { breakingFormat: breakingFormatFuer(input.gameState, input.matchdayId) } : {}),
      // WERTUNG EIN MASS (0b/0h, 28.11., lib/resolve/wertung-ein-mass.ts): nur fuer die betroffenen Disziplinen; jede andere
      // behaelt ihren Hash.
      ...(WERTUNG_EIN_MASS_DISZIPLINEN.has(input.disciplineId) ? { wertungEinMass: wertungEinMassFuer(input.gameState, input.matchdayId) } : {}),
      // WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts): nur ein von der heutigen Zuordnung ABWEICHENDER Modus steht im Hash
      // (wie im Umschlag) -- die heutige Zuordnung behaelt ihren Hash, ein Moduswechsel verwirft die Vorberechnung.
      ...(wertungsModusAnders(input.gameState, input.disciplineId, input.matchdayId) ? { wertungsModus: wertungsModusFuer(input.gameState, input.disciplineId, input.matchdayId) } : {}),
      // KAMPF-REGEL (28.11., lib/resolve/kampf-regel.ts): nur fuer TDM; jede andere Disziplin behaelt ihren Hash.
      ...(input.disciplineId === "tdm" ? { kampfRegel: kampfRegelFuer(input.gameState, input.matchdayId) } : {}),
      // TDM-FORMAT (13.12., P7, lib/resolve/tdm-format.ts): nur fuer TDM -- Respawn oder das Best of 3 aendern das Ergebnis, ein Formatwechsel nach dem
      // Vorlauf verwirft die Vorberechnung. (P1 liess den Stempel arenaKern bewusst aus dem Hash: reine Anzeige. Dieser hier nicht.)
      ...(input.disciplineId === "tdm" ? { tdmFormat: tdmFormatIdFuer(input.gameState, input.matchdayId) } : {}),
      // SHOWCASE DOPPELBUEHNE (18.12., lib/resolve/showcase-regel.ts): nur fuer Showcase -- die Regel aendert das Mannschaftsergebnis (Publikum-Gunst statt Summe der Acts), ein Wechsel nach dem Vorlauf verwirft die Vorberechnung.
      ...(input.disciplineId === "showcase" ? { showcaseRegel: showcaseRegelFuer(input.gameState, input.matchdayId) } : {}),
      // SHOWCASE JURY (20.12., S4): nur mit Doppelbuehne UND juryRegel "neu" -- die Jury kippt knappe Ergebnisse, ein Wechsel nach dem Vorlauf verwirft die Vorberechnung; ohne Jury bleibt der Hash wie vorher.
      ...(input.disciplineId === "showcase" && showcaseJuryAktivFuer(input.gameState, input.matchdayId) ? { juryRegel: "neu" } : {}),
      // SCHIRI (15.12., lib/resolve/schiri-regel.ts): nur fuer TDM und nur unter "an" -- ein Vorlauf ohne Schiedsrichter behaelt seinen Hash.
      ...(input.disciplineId === "tdm" && schiriAktivFuer(input.gameState, input.matchdayId) ? { schiri: "an", ...schiriNachsichtUmschlag(input.gameState, input.matchdayId) } : {}),
      // KAMPF LEICHT (16.12., lib/resolve/kampf-leicht.ts): nur fuer TDM und nur unter "neu" -- ein Vorlauf ohne Ruestung behaelt seinen Hash.
      ...(input.disciplineId === "tdm" && kampfLeichtAktivFuer(input.gameState, input.matchdayId) ? { kampfLeicht: "an" } : {}),
      // TDM ROLLEN-STAFFEL (20.12., lib/resolve/tdm-rollen-aufstellung.ts): nur fuer TDM und nur unter "neu" -- ein Vorlauf ohne Staffel behaelt seinen Hash.
      ...(input.disciplineId === "tdm" && tdmRollenAufstellungAktivFuer(input.gameState, input.matchdayId) ? { tdmRollen: "an" } : {}),
      ...(input.disciplineId === "tdm" && tdmAngriffstempoFuer(input.gameState, input.matchdayId) === "neu" ? { tdmAngriffstempo: "an" } : {}),
      ...(input.disciplineId === "tdm" && tdmWendigkeitFuer(input.gameState, input.matchdayId) === "neu" ? { tdmWendigkeit: "an" } : {}),
      ...(input.disciplineId === "tdm" && tdmFaelltFuer(input.gameState, input.matchdayId) === "neu" ? { tdmFaellt: "an" } : {}),
      ...(input.disciplineId === "tdm" && tdmSammelnFuer(input.gameState, input.matchdayId) === "neu" ? { tdmSammeln: "an" } : {}),
      ...(input.disciplineId === "tdm" && tdmAnteileFuer(input.gameState, input.matchdayId) === "neu" ? { tdmAnteile: "an" } : {}),
      // BASKETBALL REBOUND "KRAFT" (19.12., lib/resolve/basketball-rebound.ts): nur fuer Basketball und nur unter "neu" -- ein Vorlauf mit der reinen Zweitchance behaelt seinen Hash.
      ...(input.disciplineId === "basketball" && basketballReboundAktivFuer(input.gameState, input.matchdayId) ? { basketballRebound: "kraft" } : {}),
      // ISPY_RUHE (27.12., lib/resolve/ispy-ruhe.ts): nur fuer I-Spy und nur unter "neu" -- ein Vorlauf der alten Schatzsuche behaelt seinen Hash.
      ...(input.disciplineId === "i-spy" && ispyRuheAktivFuer(input.gameState, input.matchdayId) ? { ispyRuhe: "ruhig" } : {}),
      // DIRTY_SPORT (27.12., lib/resolve/dirty-sport.ts): nur angeschlossene Disziplinen neuer Spiele; sonst bleibt der Hash.
      ...dirtySportUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...bestechungUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...kampfartUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...streitZeitUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...wettessenGerichteUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...wettessenKoennenUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      ...(input.disciplineId === "i-spy" && ispyGemeinsamAktivFuer(input.gameState, input.matchdayId) ? { ispyGemeinsam: "an" } : {}),
      // FECHTEN PLANKE (15.12., lib/resolve/fechten-planke.ts): nur fuer Fechten und nur unter "neu" -- ein Vorlauf der Treffer-Treppe behaelt seinen Hash.
      ...(input.disciplineId === "fechten" && fechtenPlankeAktivFuer(input.gameState, input.matchdayId) ? { fechtenPlanke: "planke" } : {}),
      // ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): nur fuer das Zeitfahren; jede andere Disziplin behaelt ihren Hash.
      ...(input.disciplineId === "time-trial" ? { zeitfahrenStrecke: zeitfahrenStreckeFuer(input.gameState, input.matchdayId) } : {}),
      // BAHN-KONTAKT (13.12., lib/resolve/bahn-kontakt.ts): nur fuer Zeitfahren und nur unter "neu" (unter "alt" bleibt der Hash wie vorher).
      ...(input.disciplineId === "time-trial" && bahnKontaktAktivFuer(input.gameState, input.matchdayId) ? { bahnKontakt: "neu" } : {}),
      // SCHIRI (15.12., lib/resolve/schiri-regel.ts): nur fuer Zeitfahren und nur unter "neu" (Zeitstrafe und Platzverweis aendern das Ergebnis; unter "alt" bleibt der Hash wie vorher).
      ...(input.disciplineId === "time-trial" && schiriAktivFuer(input.gameState, input.matchdayId) ? { schiri: "neu", ...schiriNachsichtUmschlag(input.gameState, input.matchdayId) } : {}),
      // ZEITFAHREN-STRECKENTYP (14.12., lib/resolve/format-varianten.ts): nur in einem der vier Typen -- eine Klassik-Strecke behaelt ihren Hash.
      ...(input.disciplineId === "time-trial" ? zeitfahrenTypUmschlag(input.gameState, input.matchdayId) : {}),
      // ZEITFAHREN-RUNDFAHRT (14.12., lib/resolve/zeitfahren-rundfahrt.ts): nur in einer Rundfahrt (Satz aus drei Etappen) -- ohne bleibt der Hash wie vorher.
      ...(input.disciplineId === "time-trial" ? zeitfahrenRundfahrtUmschlag(input.gameState, input.matchdayId) : {}),
      // STRECKEN-ABSCHNITTE (14.12., lib/resolve/strecken-abschnitte.ts): nur in einer Rundfahrt mit Stempel an -- sonst bleibt der Hash wie vorher.
      ...(input.disciplineId === "time-trial" ? streckenAbschnitteUmschlag(input.gameState, input.matchdayId) : {}),
      // ZEITFAHREN-ETAPPEN-PROFIL (19.12., lib/resolve/zeitfahren-etappen-profil.ts): nur in einer Rundfahrt mit Stempel an -- sonst bleibt der Hash wie vorher.
      ...(input.disciplineId === "time-trial" ? zeitfahrenEtappenProfilUmschlag(input.gameState, input.matchdayId) : {}),
      // ZEITFAHREN-KONTAKT-NAEHE (20.12., lib/resolve/zeitfahren-kontakt-naehe.ts): nur in einer Rundfahrt mit Stempel an, sonst bleibt der Hash wie vorher.
      ...(input.disciplineId === "time-trial" ? zeitfahrenKontaktNaeheUmschlag(input.gameState, input.matchdayId) : {}),
      ...(input.disciplineId === "time-trial" ? zeitfahrenEchteKarteUmschlag(input.gameState, input.matchdayId) : {}),
      // CLIMBING-ROUTE (30.11., lib/resolve/climbing-route.ts): nur fuer Climbing; jede andere Disziplin behaelt ihren Hash.
      ...(input.disciplineId === "climbing" ? { climbingRoute: climbingRouteFuer(input.gameState, input.matchdayId) } : {}),
      // MAUERSTURM (30.12.): nur wenn die Regel gilt; sonst bleibt der Hash unveraendert.
      ...(input.disciplineId === "climbing" ? climbingMauersturmUmschlag(input.gameState, input.matchdayId) : {}),
      // CLIMBING-WERTUNG (01.01.): nur im Mauersturm und nur unter "neu".
      ...(input.disciplineId === "climbing" && climbingMauersturmUmschlag(input.gameState, input.matchdayId).climbingMauersturm && climbingWertungFuer(input.gameState, input.matchdayId) === "neu" ? { climbingWertung: "neu" } : {}),
      // TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): nur fuer Takeshi; jede andere Disziplin behaelt ihren Hash.
      ...(input.disciplineId === "takeshis-castle" ? { takeshiKurs: takeshiKursFuer(input.gameState, input.matchdayId) } : {}),
      // TAKESHI-POOL (18.12., lib/resolve/takeshi-pool.ts): nur fuer Takeshi und nur unter "pool" -- ein Vorlauf des heutigen Takeshi behaelt seinen Hash.
      ...(input.disciplineId === "takeshis-castle" && takeshiPoolAktivFuer(input.gameState, input.matchdayId) ? { takeshiPool: "pool" } : {}),
      // SOZIAL-BAUSTEIN (23.12., lib/resolve/sozial-baustein.ts): nur angeschlossene Disziplinen und nur die neue Regel -- alles andere behaelt seinen Hash.
      ...sozialBausteinUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      // CHARAKTER UND ANWEISUNGEN (23.12., lib/resolve/charakter-anweisungen.ts): nur TDM und Zeitfahren, nur die neue Regel -- Anweisungen und Charakterwerte aendern das Ergebnis.
      ...(input.disciplineId === "tdm" || input.disciplineId === "time-trial" ? charakterAnweisungenUmschlag(input.gameState, input.disciplineId, input.matchdayId) : {}),
      // EINGRIFFE_REGEL (30.12., lib/resolve/eingriffe-regel.ts): nur angeschlossene Disziplinen neuer Spiele; sonst bleibt der Hash.
      ...eingriffeUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): nur Showcase, Wettessen, Speed-Schach; jede andere Disziplin behaelt ihren Hash.
      ...(istBuehneInhaltDisziplin(input.disciplineId) ? { buehneInhalt: buehneInhaltFuer(input.gameState, input.disciplineId, input.matchdayId) } : {}),
      // SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): nur Hockey, Basketball, Gewichtheben, Spurt; jede andere Disziplin behaelt ihren Hash.
      ...(istSpielzeitDisziplin(input.disciplineId) ? { spielzeitRegel: spielzeitRegelFuer(input.gameState, input.matchdayId) } : {}),
      // DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): nur die betroffenen Disziplinen; jede andere behaelt ihren Hash.
      // DAUER BREAKING/I-SPY (01.12.): Breaking und I-Spy tragen die Regel nur unter "neu2" im Hash (unter "alt"/"neu" rechnen sie wie vorher: gleicher Hash).
      ...(istDauerDisziplin(input.disciplineId) &&
      ((DAUER_DISZIPLINEN as readonly string[]).includes(input.disciplineId) || dauerRegelFuer(input.gameState, input.matchdayId) === "neu2")
        ? { dauerRegel: dauerRegelFuer(input.gameState, input.matchdayId) }
        : {}),
      // GAST-RUECKFALL (07.12., lib/resolve/gast-rueckfall.ts): nur der Rueckweg "alt" steht im Hash; unter "neu" behaelt jede Disziplin ihren Hash.
      ...gastRueckfallUmschlag(input.gameState, input.matchdayId),
      // BEST OF 3 (01.12.): TDM und Mini-DM nur in der Stufe "neu2" (Serie bzw. lange Runden mit Finale); in "alt"/"neu" rechnen sie wie vorher und behalten ihren Hash.
      ...(istDauerNeu2Disziplin(input.disciplineId) && dauerRegelFuer(input.gameState, input.matchdayId) === "neu2" ? { dauerRegel: "neu2" } : {}) }))
    .digest("hex");
}

/**
 * MINI-DM-FFA-EINGABE-HASH (PR 5 des 6-PR-Opus-Plans 21.10., "Vorlauf-Verdrahtung"). Eigene
 * Funktion statt `berechneArenaEingabeHash()` fuer `disciplineId === MINI_DM_DISCIPLINE_ID`: ein
 * Mini-DM-Pod ist KEIN `findeSpieltagsFixtures()`-Zweier-Duell (vier Teams, s.
 * `lib/season/mini-dm-pod-schedule.ts`) — die generische Funktion fuende dafuer keine (oder die
 * falschen) Fixtures und bliebe strukturell blind fuer `playerCount`/die k-Rollen-Aufstellung.
 *
 * DECKT (Opus-Auflage B2 analog, hier um `playerCount` erweitert, s. Kommentar an
 * `berechneArenaEingabeHash()` oben fuer die volle Begruendung des Musters):
 *   - jeden Pod-Seed (`buildMiniDmFfaPodMatchSeed()`);
 *   - den vollen Kader UND die volle Teilaufstellung ALLER VIER Pod-Teams (nicht nur zweier Seiten);
 *   - `playerCount` (k = 2..6) SELBST — ohne dieses Feld wuerde ein Kadergroessenwechsel
 *     zwischen zwei Spieltagen mit sonst identischer Aufstellung (seltener, aber moeglich bei
 *     einem erneuten Saison-Wurf) denselben Hash liefern und eine veraltete Vorberechnung faelschlich
 *     als noch gueltig buchen (CLAUDE.md-Pflichtpruefung, Opus-Plan Punkt 4: "k UND die vollstaendige
 *     k-Rollen-Aufstellung mit einbeziehen, sonst kollidieren Cache-Eintraege zwischen verschiedenen
 *     Kadergroessen");
 *   - denselben Motor-Datei-Hash wie oben (derselbe Deploy-Schutz).
 *
 * Faellt (wie `berechneArenaEingabeHash()`) niemals auf `null` zurueck, selbst wenn an diesem
 * Spieltag gar kein Mini-DM-Pod (mehr) steht (`teile` bleibt dann leer) — derselbe Fall wie ein
 * Spieltag ohne Fixtures fuer die generische Funktion oben: ein leerer, aber wohldefinierter Hash,
 * kein Sonderfall fuer den Aufrufer.
 */
export function berechneMiniDmFfaEingabeHash(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerCount: number | null;
  mutatoren: readonly string[];
}): string {
  const pods = getMiniDmPodsForMatchday(input.gameState, input.matchdayId, { saveId: input.saveId });
  const verletzungsstand = ermittleArenaVerletzungsstand(input);
  const teile: string[] = [];
  for (const pod of [...pods].sort((left, right) => left.id.localeCompare(right.id))) {
    const seed = buildMiniDmFfaPodMatchSeed({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      podId: pod.id,
    });
    const kaderJeTeam = pod.teamIds.map((teamId) => buildArenaTeam(input.gameState, teamId, undefined, verletzungsstand));
    const aufstellungJeTeam = pod.teamIds.map((teamId) => buildArenaAufstellung(input.gameState, teamId, input.matchdayId, verletzungsstand));
    teile.push(JSON.stringify({ podId: pod.id, seed, kaderJeTeam, aufstellungJeTeam }));
  }
  const mutatoren = [...input.mutatoren].map((trait) => String(trait).trim()).filter(Boolean).sort();

  return createHash("sha256")
    .update(
      JSON.stringify({
        disciplineId: "mini-dm",
        ...ppSkalaTeil(input.gameState, input.matchdayId),
        playerCount: input.playerCount,
        teile,
        mutatoren,
        motorHash: leseMotorDateiHash(),
        // KAMPF-REGEL (28.11., lib/resolve/kampf-regel.ts): Zielwahl/Laufwege bestimmen den Pod mit.
        kampfRegel: kampfRegelFuer(input.gameState, input.matchdayId),
        // KAMPF-ROLLEN (23.12., lib/resolve/kampf-rollen.ts): nur unter dem Stempel (ohne bleibt der Hash wie vorher).
        ...sozialBausteinUmschlag(input.gameState, "mini-dm", input.matchdayId),
        ...kampfRollenUmschlag(input.gameState, input.matchdayId),
        ...minidmFallenUmschlag(input.gameState, input.matchdayId),
        ...minidmSchuetzenUmschlag(input.gameState, input.matchdayId),
        // POD-KAMPFART (02.01.): der ganze Umschlag, nur unter dem Stempel.
        ...podFormatUmschlag(input.gameState, "mini-dm", input.matchdayId),
      }),
    )
    .digest("hex");
}

/**
 * BAHN-POD-EINGABE-HASH (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md
 * Abschnitt 6): wie `berechneMiniDmFfaEingabeHash()`, fuer das Vier-Team-Rennen von Takeshi's Castle
 * und Staffel -- jede Pod-Saat (`buildBahnPodMatchSeed`), Kader und Aufstellung ALLER VIER Teams je
 * Pod, k des Spielplan-Slots, der Mutator-Wurf und der Motor-Datei-Hash. Gespeichert im Vorlauf
 * (`ArenaVorlaufDisziplinEintrag.format === "bahn_pod"`) und beim Buchen neu gerechnet
 * (`findeArenaEingabeHashDivergenz()`, matchday-resolve-snapshot.ts).
 */
export function berechneBahnPodEingabeHash(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
  playerCount: number | null;
  mutatoren: readonly string[];
}): string {
  const pods = getPodsForMatchday(input.gameState, input.matchdayId, input.disciplineId, { saveId: input.saveId });
  const verletzungsstand = ermittleArenaVerletzungsstand(input);
  const teile: string[] = [];
  for (const pod of [...pods].sort((left, right) => left.id.localeCompare(right.id))) {
    const seed = buildBahnPodMatchSeed({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      disciplineId: input.disciplineId,
      podId: pod.id,
    });
    const kaderJeTeam = pod.teamIds.map((teamId) => buildArenaTeam(input.gameState, teamId, undefined, verletzungsstand));
    const aufstellungJeTeam = pod.teamIds.map((teamId) => buildArenaAufstellung(input.gameState, teamId, input.matchdayId, verletzungsstand));
    teile.push(JSON.stringify({ podId: pod.id, seed, kaderJeTeam, aufstellungJeTeam }));
  }
  const mutatoren = [...input.mutatoren].map((trait) => String(trait).trim()).filter(Boolean).sort();
  return createHash("sha256")
    .update(
      JSON.stringify({
        disciplineId: input.disciplineId,
        ...ppSkalaTeil(input.gameState, input.matchdayId),
        format: "bahn_pod",
        // STAFFEL-STRECKE (20.12., lib/resolve/staffel-strecke.ts): nur die Staffel unter dem Stempel -- sonst bleibt der Hash wie vorher.
        ...(input.disciplineId === "staffel" ? staffelStreckeUmschlag(input.gameState, input.matchdayId) : {}),
        playerCount: input.playerCount,
        teile,
        mutatoren,
        motorHash: leseMotorDateiHash(),
        // TAKESHI-POOL (18.12., lib/resolve/takeshi-pool.ts): nur fuer Takeshi und nur unter "pool" -- ein Vorlauf des heutigen Takeshi (und jede andere
        // Bahn-Pod-Disziplin) behaelt Zeichen fuer Zeichen seinen Hash.
        ...(input.disciplineId === "takeshis-castle" && takeshiPoolAktivFuer(input.gameState, input.matchdayId) ? { takeshiPool: "pool" } : {}),
        ...sozialBausteinUmschlag(input.gameState, input.disciplineId, input.matchdayId),
      }),
    )
    .digest("hex");
}

/**
 * BATTLEFIELD-POD-EINGABE-HASH (02.11. abends): derselbe Fingerabdruck wie
 * `berechneMiniDmFfaEingabeHash()`, fuer die Battlefield-Pods (`getPodsForMatchday(...,
 * "battlefield")`, Saat `buildBattlefieldPodMatchSeed()`) — Kader und Aufstellung aller vier Teams
 * je Pod, k, der Mutator-Wurf und der Motor-Datei-Hash. Deckt alles, was das Gefecht je Ort
 * bestimmt; weicht er beim Buchen ab, ist die Vorberechnung veraltet.
 */
export function berechneBattlefieldPodEingabeHash(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerCount: number | null;
  mutatoren: readonly string[];
}): string {
  const pods = getPodsForMatchday(input.gameState, input.matchdayId, "battlefield", { saveId: input.saveId });
  const verletzungsstand = ermittleArenaVerletzungsstand(input);
  const teile: string[] = [];
  for (const pod of [...pods].sort((left, right) => left.id.localeCompare(right.id))) {
    const seed = buildBattlefieldPodMatchSeed({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      podId: pod.id,
    });
    const kaderJeTeam = pod.teamIds.map((teamId) => buildArenaTeam(input.gameState, teamId, undefined, verletzungsstand));
    const aufstellungJeTeam = pod.teamIds.map((teamId) => buildArenaAufstellung(input.gameState, teamId, input.matchdayId, verletzungsstand));
    teile.push(JSON.stringify({ podId: pod.id, seed, kaderJeTeam, aufstellungJeTeam }));
  }
  const mutatoren = [...input.mutatoren].map((trait) => String(trait).trim()).filter(Boolean).sort();
  return createHash("sha256")
    .update(
      JSON.stringify({
        disciplineId: "battlefield",
        ...ppSkalaTeil(input.gameState, input.matchdayId),
        // Format-Umschalter (17.11.): "orte3" bleibt der Hash Zeichen fuer Zeichen der alte. Seit 22.11. je Spieltag
        // aus dem Spielstand-Stempel (lib/resolve/battlefield-format.ts): ein Wechsel nach dem Vorlauf verwirft ihn.
        format: ((f) => (f === "orte3" ? "pod-gefecht-je-ort" : `pod-${f}`))(battlefieldFormatFuer(input.gameState, input.matchdayId)),
        // KAMPF-ROLLEN (23.12.): nur unter dem Stempel.
        ...kampfRollenUmschlag(input.gameState, input.matchdayId),
        // BATTLEFIELD-BUND (23.12., lib/resolve/battlefield-bund.ts): ebenso nur unter dem Stempel.
        ...battlefieldBundUmschlag(input.gameState, input.matchdayId),
        // POD-KAMPFART (02.01.): der ganze Umschlag, nur unter dem Stempel.
        ...podFormatUmschlag(input.gameState, "battlefield", input.matchdayId),
        playerCount: input.playerCount,
        teile,
        mutatoren,
        motorHash: leseMotorDateiHash(),
      }),
    )
    .digest("hex");
}
