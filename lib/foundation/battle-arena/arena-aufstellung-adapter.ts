import { BREAKING_DISCIPLINE_ID, normalisiereBreakingWaffen } from "@/lib/lineups/breaking-waffen";
import { ANWEISUNG_DISZIPLINEN, normalisiereAnweisung } from "@/lib/lineups/anweisungen";
import { duellPaarungGilt, duellReihenfolge, type DuellKandidat } from "@/lib/lineups/duell-paarung";
import { eignungImSlot } from "@/lib/lineups/slot-eignung";
import { charakterAnweisungenFuer } from "@/lib/resolve/charakter-anweisungen";
import type { GameState, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { hasSlotCountSpecificRoles, resolveSlotRoleShortId, resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { ermittleVerletzungsgesperrteAmSpieltag, type ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { KAPITAEN_ARENA_FAKTOR, kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";
import { kapitaenArenaZuschlagFuer } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { nutztEchteFormkarten } from "@/lib/battle/formkarten-echt-disziplinen";
import {
  buildFormkartenPlayers,
  calculateFormModifierForSide,
  getFormCardColorForDisciplineCategory,
  getModifierSelectionForSide,
  getPlayerClassColor,
  getTeamFormCardOptions,
  resolveEffectiveLineupModifiers,
} from "@/lib/lineups/legacy-lineup-modifiers";
import {
  formkartenSummeFuerSpieler,
  isFormkartenFarbregelEnabled,
  resolveFormkartenFarbregel,
  type FormkartePlay,
} from "@/lib/lineups/formkarten-farbregel";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";
import { kapitaensFormFuer } from "@/lib/morale/kapitaens-form";
import { formToStufe, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import { farbregelAusRegeln, resolveFormMoralRegeln } from "@/lib/morale/form-moral-regeln";
import {
  buildStaffelWechselPaarBonusByNehmer,
  STAFFEL_DISCIPLINE_ID,
} from "@/lib/season/staffel-wechsel-paar-bonus-service";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";
import { rollenEintragen } from "@/lib/foundation/battle-arena/arena-rollen";

/**
 * DAS ROHR VON DER AUFSTELLUNG ZUR ARENA.
 *
 * Chris' Fund: „den Slot in den ich einen Spieler einsetze wuerde ich gerne quasi auf dem
 * Feld wieder erkennen, im Basketball ist ein Center auch eher unterm Korb als an der
 * 3P Linie zu finden".
 *
 * Nachgesehen, warum das bisher nicht ging: der Motor FRAGT laengst nach der Aufstellung.
 * `slotFuer(p,i)` in `bauFeldspiel` (battle-mode.engine.js) liest `place[p.n].slot` und
 * faellt nur dann auf Reihum zurueck, wenn dort nichts steht — und `place` wurde
 * ausschliesslich von der Aufstellungstafel des Mockups selbst gefuellt. Der
 * Produktivpfad (`buildArenaTeam` in arena-kader-adapter.ts) reichte NUR den Kader durch;
 * die Datei enthaelt kein einziges Vorkommen von `place` oder `slot`. Es fehlte also das
 * Rohr, nicht die Buchse.
 *
 * Diese Datei baut das Rohr: aus dem `LineupDraft` des Spieltags wird die Zuordnung
 * `Spielername -> {d: Disziplin, slot: Rollenkennung}`, in genau der Form, die der Motor
 * ohnehin erwartet.
 *
 * ZWEI KENNUNGEN, EINE ABBILDUNG. Produktionsseitig heisst eine Rolle
 * `hockey-6-powerforward`, im Motor kurz `powerforward`. Die Umrechnung steht bewusst
 * NICHT hier, sondern als `resolveSlotRoleShortId` in `matchday-slot-roles.ts` — dort
 * liegt die Themenliste, aus der beide Kennungen entstehen, und dort gehoert das Wissen
 * ueber ihre Form hin. Diese Datei bleibt reine Verdrahtung.
 */

/**
 * Was der Motor als `place`-Eintrag erwartet: Disziplin plus kurze Rollenkennung.
 *
 * `haltung` (optional, 04.10.): die Spieler-Anweisung des Managers, drittes Feld der Übergabe
 * `{d, slot, haltung}` aus dem Grundgerüst der Konsultation 02.10. (Zeile 0). Gelesen nur von
 * Bühnen-Mechaniken hinter `BUEHNE_FLAGS` in battle-mode.engine.js (standardmäßig aus):
 * Speed-Schach (`"rechnen" | "normal" | "blitzen"`) und Wettessen
 * (`"sprint" | "gleichmaessig" | "schlussspurt"`). Fehlt das Feld, entscheidet die KI-Vorgabe
 * der Disziplin. Diese Datei füllt es noch nicht — der Aufstellungsentwurf hat (noch) kein
 * Haltungsfeld; das Rohr steht, die Buchse in der Einsatzliste folgt mit dem Grundgerüst.
 *
 * `wechselPaarBonus`/`wechselPaarGeber`/`wechselPaarEingespielt` (optional, 11.10., Staffel O7
 * "Eingespielte Paare", lib/season/staffel-wechsel-paar-bonus-service.ts): nur am NEHMER eines
 * Staffel-Paares mit gemeinsamer Geschichte gesetzt — Bonus auf `Q` der Wechselformel, der Name
 * des erwarteten Gebers (der Motor wendet den Bonus nur an, wenn genau dieser Laeufer ihm den Stab
 * reicht) und ob das Paar "eingespielt" ist (engere Streuung). Fehlen die Felder (jeder Spielstand
 * ohne Paar-Geschichte, jede andere Disziplin), ist der Eintrag exakt das alte `{d, slot}`.
 */
export { KAPITAEN_ARENA_FAKTOR, kapitaenZuschlag };

export type ArenaAufstellungEintrag = {
  d: string;
  slot: string;
  haltung?: string;
  wechselPaarBonus?: number;
  wechselPaarGeber?: string;
  wechselPaarEingespielt?: boolean;
  /** ROLLE im Time Trial (02.01., Stempel `rennRollen`, lib/rollen/time-trial.ts): Wahl des Managers, sonst Vorschlag. `rolleFuer`/`rolleGehtMit` sind Namen ("gegner" = jeder Gegner). */
  rolle?: string;
  rolleFuer?: string;
  rolleGehtMit?: string;
  /** ANWEISUNG des Managers (23.12., lib/lineups/anweisungen.ts); nur TDM und Zeitfahren unter dem Stempel `charakterAnweisungen`. Fehlt sie, entscheidet der Motor. */
  anweisung?: string;
  /**
   * P4 (lib/battle/formkarten-echt-disziplinen.ts): die in der Einsatzliste GESPIELTE Form je
   * Spieler (`formPerPlayer` der Seite) und die Intensitaet der Seite. Nur gesetzt fuer Disziplinen
   * in `FORMKARTEN_ECHT_DISCIPLINE_IDS`; sonst fehlen beide Felder und der Eintrag ist exakt der alte.
   */
  form?: number;
  intensitaet?: "schonen" | "normal" | "push";
  /**
   * BREAKING-WAFFENFOLGE (22.11., lib/lineups/breaking-waffen.ts): Waffe je eigenem Gang ("wucht" | "hieb" | "zermuerbung" |
   * null = die KI waehlt). Nur fuer Breaking und nur, wenn der Manager mindestens eine Waffe gesetzt hat.
   */
  waffen?: Array<string | null>;
  /** Duell-Rang im eigenen Team (0 = Staerkster), nur unter der Regel `duellPaarung` (lib/lineups/duell-paarung.ts). */
  paar?: number;
};

/** Spielername -> Platzierung. Der Motor schluesselt `place` ueber den NAMEN, nicht die ID. */
export type ArenaAufstellung = Record<string, ArenaAufstellungEintrag>;

/**
 * Baut die Zuordnung fuer EIN Team aus dem Aufstellungsentwurf des Spieltags.
 *
 * Gibt ein leeres Objekt zurueck, wenn es keinen Entwurf gibt oder keine Eintraege
 * passen. Das ist der wichtige Fall: ohne Aufstellung muss sich die Arena verhalten wie
 * bisher, sonst waere jede bestehende Messung entwertet. Der Motor faellt dann auf seine
 * Reihum-Vergabe zurueck, genau wie vorher.
 */
export function buildArenaAufstellung(
  gameState: GameState,
  teamId: string,
  matchdayId: string | null | undefined,
  /**
   * VERLETZUNG (29.11., docs/design/verletzung-transparenz-28-11.md): derselbe Stand, den der Kader-Adapter bekommt
   * (`ermittleArenaVerletzungsstand`). Gelesen wird nur `heuteVerletzt`, und nur fuer den Captain-Zuschlag: ein heute verletzter
   * Captain bekommt ihn aus seiner halben Eignung (Stempel `kapitaenRegel.verletzung: "halb"`). Ohne Stand oder ohne Verletzung ist die
   * Aufstellung Zeichen fuer Zeichen die alte. Die Sperre aus einem Vorspieltag rechnet diese Funktion weiter selbst.
   */
  verletzungsstand?: ArenaVerletzungsstand | null,
  /** Nachgeladene Boegen fremder Teams (Arena-Host); der Spielstand im Browser traegt sie nur fuer das eigene Team. */
  attributeSheets?: ReadonlyMap<string, PlayerAttributeSheetStats | null | undefined> | null,
): ArenaAufstellung {
  if (!matchdayId) return {};
  const entwuerfe = gameState.seasonState?.lineupDrafts ?? [];
  const entwurf = entwuerfe.find(
    (draft) => draft.teamId === teamId && draft.matchdayId === matchdayId,
  );
  if (!entwurf || entwurf.entries.length === 0) return {};

  const nameVon = new Map(gameState.players.map((player) => [player.id, player.name]));
  // `activePlayerId` ist die Id der KADER-ZEILE, nicht die des Spielers.
  //
  // Das ist die Falle, in die ein erster Entwurf dieser Datei voll hineingelaufen ist: er
  // las `activePlayerId ?? playerId` und schlug damit eine Kader-Eintrags-Id
  // (`season-loop-roster-7`) in der Spieler-Tabelle nach. Am echten Spielstand gemessen
  // kamen dadurch NULL von 480 Eintraegen an — alle 64 Aufstellungen blieben leer, und
  // zwar lautlos: der Motor faellt bei leerem `place` auf sein Reihum zurueck und sieht
  // voellig gesund aus. Aufgefallen ist es erst, weil ein Review gegen einen echten Export
  // gemessen hat statt gegen den Beispielkader des Mockups, wo `activePlayerId` null ist.
  //
  // Die Semantik ist im Rest des Codes eindeutig (`legacy-lineup-lab.ts:97`,
  // `ai-legacy-lineup-engine.ts:587`): `activePlayerId` zeigt auf die Roster-Zeile
  // DESSELBEN Spielers, es ist kein „Eingewechselter". Der Umweg ueber `rosters` ist
  // deshalb kein Zusatz, sondern die einzige richtige Aufloesung.
  const spielerZuKaderzeile = new Map(gameState.rosters.map((zeile) => [zeile.id, zeile.playerId]));
  const aufstellung: ArenaAufstellung = {};
  const spielerVonId = new Map(gameState.players.map((player) => [player.id, player] as const));

  // KADERGROESSE JE DISZIPLIN (Battlefield, 27.10.): eine Disziplin mit eigener Rollen-
  // zusammensetzung je k (`hasSlotCountSpecificRoles`) kennt keine k-unabhaengige
  // Index->Rolle-Zuordnung mehr — Index 1 ist bei 2 Spielern Morale Anchor, bei 6 Field
  // Control. Massgeblich ist die Kadergroesse des Spielplans fuer diesen Spieltag (dieselbe,
  // mit der die Aufstellung ihre Slots gebaut hat); fehlt sie, zaehlt der Entwurf selbst
  // (Eintraege bzw. hoechster slotIndex + 1 dieser Disziplinseite).
  // Spaet und defensiv gelesen: nur wenn wirklich eine solche Disziplin im Entwurf steht, und
  // ein unvollstaendiger Spielstand (Messsonden bauen nur players/rosters/lineupDrafts) faellt
  // auf die Zaehlung zurueck statt zu werfen.
  let spielplanGelesen = false;
  let spielplan: ReturnType<typeof getSeasonDisciplineScheduleEntry> = null;
  const kadergroesseVon = (disciplineId: string, side: "d1" | "d2"): number => {
    if (!spielplanGelesen) {
      spielplanGelesen = true;
      try {
        spielplan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
      } catch {
        spielplan = null;
      }
    }
    const slot = side === "d1" ? spielplan?.discipline1 : spielplan?.discipline2;
    const ausPlan = slot?.disciplineId === disciplineId ? slot.playerCount : null;
    if (ausPlan != null && Number.isInteger(ausPlan) && ausPlan >= 1) return ausPlan;
    const eigene = entwurf.entries.filter((e) => e.disciplineId === disciplineId && e.disciplineSide === side);
    return Math.max(eigene.length, ...eigene.map((e) => e.slotIndex + 1));
  };

  // P4 ECHTE FORMKARTE/INTENSITAET: je Seite EINMAL gerechnet, mit genau der Funktion der Wertung
  // (calculateFormModifierForSide, "Plan schlaegt Entwurf" ueber resolveEffectiveLineupModifiers),
  // damit Motor und Spieltagswertung dieselbe Zahl sehen. Nur fuer freigeschaltete Disziplinen.
  const formJeSeite = new Map<
    string,
    { form: number; jeSpieler: Record<string, { summe: number }> | null; intensitaet: "schonen" | "normal" | "push"; karten: FormkartePlay[]; disziplinFarbe: string | null }
  >();
  // FARBREGEL: eine Wahrheit in calculateFormModifierForSide (formByPlayerId je Spieler der Seite).
  const echteFormDerSeite = (disciplineId: string, side: "d1" | "d2") => {
    const schluessel = `${disciplineId}|${side}`;
    const vorhanden = formJeSeite.get(schluessel);
    if (vorhanden) return vorhanden;
    const modifiers = resolveEffectiveLineupModifiers({
      modifiers: entwurf.modifiers,
      formCardPlans: (gameState.seasonState?.formCardPlans ?? []).filter(
        (plan) => plan.seasonId === entwurf.seasonId && plan.teamId === teamId,
      ),
      seasonId: entwurf.seasonId,
      teamId,
      matchdayId,
    });
    const kategorie = (gameState.disciplines ?? []).find((discipline) => discipline.id === disciplineId)?.category;
    const disziplinFarbe = getFormCardColorForDisciplineCategory(kategorie);
    const formCards = getTeamFormCardOptions({ gameState, seasonId: entwurf.seasonId, teamId, lineupId: entwurf.lineupId });
    const seitenSpieler = entwurf.entries
      .filter((e) => e.disciplineId === disciplineId && e.disciplineSide === side)
      .map((e) => (e.activePlayerId ? spielerZuKaderzeile.get(e.activePlayerId) ?? e.playerId : e.playerId));
    const ergebnis = calculateFormModifierForSide({
      modifiers,
      disciplineSide: side,
      disciplineColor: disziplinFarbe,
      playerCount: 1,
      formCards,
      players: buildFormkartenPlayers({ playerIds: seitenSpieler, gameState }),
      // Regel dieser Saison aus dem Spielstand-Stempel (22.11.): dieselbe Zahl wie Wertung und Einsatzliste.
      farbregel: farbregelAusRegeln(resolveFormMoralRegeln(undefined, gameState, matchdayId)),
    });
    const auswahl = getModifierSelectionForSide(modifiers, side);
    const karten: FormkartePlay[] = [auswahl.primaryFormCardId, auswahl.secondaryFormCardId]
      .map((id) => (id ? formCards.find((card) => card.id === id) ?? null : null))
      .filter((card): card is NonNullable<typeof card> => card != null && !card.isUsed)
      .map((card) => ({ wert: card.value, farbe: card.color }));
    const stufe = modifiers[side].intensity;
    const wert = {
      form: Number.isFinite(ergebnis.formPerPlayer) ? ergebnis.formPerPlayer : 0,
      jeSpieler: ergebnis.formByPlayerId,
      karten,
      disziplinFarbe,
      intensitaet: stufe === "conserve" ? ("schonen" as const) : stufe === "push" ? ("push" as const) : ("normal" as const),
    };
    formJeSeite.set(schluessel, wert);
    return wert;
  };

  // LUECKE B (Verletzung, Chris 18.11., docs/design/verletzung-regel-18-11.md): wer aus einem
  // VORSPIELTAG verletzungsgesperrt ist, aber in einem gesperrten Entwurf (oder per Override) noch auf
  // dem Zettel steht, bekommt keinen Platz — der Motor laesst ihn nicht antreten, sein Slot bleibt leer
  // (Unterzahl bzw. die Ersatzregel des Motors, wie bei jedem fehlenden Eintrag). Die Wertung zaehlt ihn
  // ohnehin nicht (`istVerletzungsgesperrtAusVorspieltag`). Ohne eingetragene Verletzung ist die Menge
  // leer und die Aufstellung Zeichen fuer Zeichen die alte. Wer sich AN diesem Spieltag verletzt hat,
  // ist nicht gesperrt: er ist gelaufen und behaelt seinen Platz.
  const gesperrt = ermittleVerletzungsgesperrteAmSpieltag(gameState, matchdayId);

  const duellKandidaten = new Map<string, Array<DuellKandidat & { name: string }>>();

  for (const eintrag of entwurf.entries) {
    const spielerId = eintrag.activePlayerId
      ? spielerZuKaderzeile.get(eintrag.activePlayerId) ?? eintrag.playerId
      : eintrag.playerId;
    if (gesperrt.size > 0 && gesperrt.has(`${teamId}::${spielerId}`)) continue;
    const name = nameVon.get(spielerId);
    if (!name) continue;

    const slotCount = hasSlotCountSpecificRoles(eintrag.disciplineId, null)
      ? kadergroesseVon(eintrag.disciplineId, eintrag.disciplineSide)
      : undefined;
    const slot = resolveSlotRoleShortId(eintrag.disciplineId, null, eintrag.slotIndex, slotCount);
    if (!slot) continue;

    aufstellung[name] = { d: eintrag.disciplineId, slot };
    if (duellPaarungGilt(gameState, eintrag.disciplineId, matchdayId)) {
      const spieler = spielerVonId.get(spielerId);
      const rolle = resolveSlotRolesForDiscipline(eintrag.disciplineId, null, kadergroesseVon(eintrag.disciplineId, eintrag.disciplineSide), matrixStandFuer(gameState))[eintrag.slotIndex] ?? null;
      const staerke = spieler
        ? eignungImSlot({ disciplineId: eintrag.disciplineId, player: spieler, stats: attributeSheets?.get(spielerId) ?? spieler.attributeSheetStats, role: rolle }).eignung
        : null;
      const liste = duellKandidaten.get(eintrag.disciplineId) ?? [];
      liste.push({ id: spielerId, name, staerke, slotIndex: eintrag.slotIndex });
      duellKandidaten.set(eintrag.disciplineId, liste);
    }
    // BREAKING-WAFFENFOLGE (22.11., docs/design/breaking-tagteam-22-11.md): die vom Manager gesetzte Waffe je eigenem Gang.
    // Nur fuer Breaking und nur, wenn mindestens ein gueltiger Eintrag gesetzt ist; sonst ist der Eintrag exakt der alte.
    if (eintrag.disciplineId === BREAKING_DISCIPLINE_ID && (eintrag.disciplineSide === "d1" || eintrag.disciplineSide === "d2")) {
      const plan = entwurf.modifiers?.[eintrag.disciplineSide]?.breakingWaffen;
      // Rueckfall auf die Spieler-Id auch dann, wenn die Folge unter der Kader-Zeilen-Id nur aus "KI" besteht.
      const folge = normalisiereBreakingWaffen(plan?.[eintrag.activePlayerId ?? spielerId]) ?? normalisiereBreakingWaffen(plan?.[spielerId]);
      if (folge) aufstellung[name] = { ...aufstellung[name], waffen: folge };
    }
    // ANWEISUNG (23.12.): wie die Waffenfolge; nur unter dem Stempel, sonst exakt der alte Eintrag.
    if (ANWEISUNG_DISZIPLINEN.has(eintrag.disciplineId) && (eintrag.disciplineSide === "d1" || eintrag.disciplineSide === "d2") && charakterAnweisungenFuer(gameState, matchdayId) === "neu") {
      const plan = entwurf.modifiers?.[eintrag.disciplineSide]?.anweisungen;
      const wahl = normalisiereAnweisung(plan?.[eintrag.activePlayerId ?? spielerId]) ?? normalisiereAnweisung(plan?.[spielerId]);
      if (wahl) aufstellung[name] = { ...aufstellung[name], anweisung: wahl };
    }
    // Ohne gueltige Seite (alte/teilweise Staende, Messsonden) laesst sich keine Kartenwahl zuordnen:
    // der Eintrag bleibt dann exakt das alte {d, slot} statt zu werfen.
    if (nutztEchteFormkarten(eintrag.disciplineId) && (eintrag.disciplineSide === "d1" || eintrag.disciplineSide === "d2")) {
      const echt = echteFormDerSeite(eintrag.disciplineId, eintrag.disciplineSide);
      // Farbregel AN: Kartenwert je Spieler aus calculateFormModifierForSide (dieselbe Zahl wie Wertung
      // und Einsatzliste); AUS: der alte Seitenwert `echt.form`.
      const form = echt.jeSpieler ? (echt.jeSpieler[spielerId]?.summe ?? 0) : echt.form;
      // KAPITAEN (28.11., lib/resolve/kapitaen-regel.ts): nur mit Saison-Stempel "an". Der Zuschlag ist so kalibriert, dass der Beitrag des
      // Captains im Motor etwa das 1,5-fache betraegt wie ohne (Legacy: captainMultiplier 1,5), docs/design/kapitaen-arena-28-11.md.
      const kapitaen = kapitaenArenaZuschlagFuer({
        gameState,
        isCaptain: eintrag.isCaptain,
        eignung: spielerVonId.get(spielerId)?.disciplineRatings?.[eintrag.disciplineId],
        disciplineId: eintrag.disciplineId,
        heuteVerletzt: verletzungsstand?.heuteVerletzt.has(`${teamId}::${spielerId}`) ?? false,
        matchdayId,
      });
      // AUSRUESTUNG (Phase 2, 06.12., lib/ausruestung/ausruestung-wirkung.ts): der flache Eignungs-Aufschlag der getragenen Teile geht
      // GENAU HIER in den Formkanal (im Motor 1 Punkt = 1 Eignungspunkt, `breitPunkteVon`), nach dem Captain (der verdoppelt ihn nicht),
      // in der Verletzungs-Disziplin halbiert. Ohne Teile (oder Regel aus) ist er 0 und wird gar nicht addiert: Zeichen fuer Zeichen
      // der alte Wert, der Fingerabdruck bleibt gleich. Dieselbe Funktion zeigt Einsatzliste und Ausruesten-Seite an (gezeigt = gebucht).
      const ausruestung = gameState.ausruestung
        ? ausruestungWirkung(gameState, teamId, spielerId, eintrag.disciplineId, matchdayId, {
            verletzt: verletzungsstand?.heuteVerletzt.has(`${teamId}::${spielerId}`) ?? false,
          }).eignungDelta
        : 0;
      // SAISON-KAPITAEN (07.12., lib/morale/kapitaens-form.ts): Spielplan + Nervenstaerke als Form (−1,4 … +3,0), nur mit Regel "profil".
      // Eigener Posten neben dem C (kein Stapeln, kein Faktor auf die Eignung). Ohne Wirkung 0 und gar nicht addiert: Zeichen fuer Zeichen
      // der alte Wert. Einsatzliste, Wert-Aufschluesselung und Vorstellungs-Tafel lesen dieselbe Funktion (gezeigt = gebucht).
      const saisonKapitaen = kapitaensFormFuer(gameState, teamId, matchdayId, eintrag.disciplineId, eintrag.disciplineSide, spielerId);
      const formkanal = form + kapitaen;
      const mitAusruestung = ausruestung !== 0 ? formkanal + ausruestung : formkanal;
      aufstellung[name] = { ...aufstellung[name], form: saisonKapitaen !== 0 ? mitAusruestung + saisonKapitaen : mitAusruestung, intensitaet: echt.intensitaet };
    }
  }

  rollenEintragen(gameState, teamId, matchdayId, entwurf, aufstellung, attributeSheets ?? null);

  // BESTER GEGEN BESTEN (29.12.): Duell-Rang je Disziplin; der Motor paart danach statt nach dem Slot.
  for (const liste of duellKandidaten.values()) {
    const nameVonId = new Map(liste.map((k) => [k.id, k.name] as const));
    duellReihenfolge(liste).forEach((id, rang) => {
      const name = nameVonId.get(id)!;
      aufstellung[name] = { ...aufstellung[name]!, paar: rang };
    });
  }

  // STAFFEL O7 "EINGESPIELTE PAARE": der Paar-Bonus faehrt am NEHMER mit (s. Typkommentar oben).
  // Ohne gespeicherte Paar-Geschichte ist die Map leer und `aufstellung` bleibt Zeichen fuer
  // Zeichen das, was die Schleife darueber gebaut hat.
  for (const [nehmerId, paar] of buildStaffelWechselPaarBonusByNehmer(gameState, entwurf)) {
    const nehmerName = nameVon.get(nehmerId);
    const geberName = nameVon.get(paar.geberPlayerId);
    if (!nehmerName || !geberName) continue;
    const vorhanden = aufstellung[nehmerName];
    if (!vorhanden || vorhanden.d !== STAFFEL_DISCIPLINE_ID) continue;
    aufstellung[nehmerName] = {
      ...vorhanden,
      wechselPaarBonus: paar.bonus,
      wechselPaarGeber: geberName,
      ...(paar.eingespielt ? { wechselPaarEingespielt: true } : {}),
    };
  }
  return aufstellung;
}

/**
 * Beide Seiten zusammen, so wie der Umschlag sie transportiert. Heim und Gast landen in
 * EINEM Objekt, weil der Motor `place` als eine einzige Tabelle ueber Spielernamen fuehrt
 * — dieselbe Bauform, die die Aufstellungstafel des Mockups schon benutzt.
 *
 * NAMENSGLEICHHEIT IST MOEGLICH, nur selten. Ein frueherer Kommentar hier behauptete,
 * Namen seien ueber beide Kader eindeutig, „weil ein Spieler nur in einem Team steht" —
 * das begruendet das Falsche: die Frage ist nicht, ob derselbe Spieler zweimal antritt,
 * sondern ob ZWEI Spieler denselben Namen tragen. Der Namensgenerator baut aus 280
 * Kombinationen ohne Eindeutigkeitspruefung (`buildGeneratedName`); entdoppelt wird nur
 * die Id. Im echten Export war kein Doppel, aber ab einigen Dutzend generierten Spielern
 * wird eines wahrscheinlich.
 *
 * Deshalb: HEIM GEWINNT, ausdruecklich statt zufaellig. Bei einer Kollision behaelt der
 * Heim-Eintrag seinen Slot, der Gast faellt fuer diesen einen Spieler auf Reihum zurueck.
 * Ein blosses Zusammenfuegen haette dem Gast den Vorrang gegeben (Spread-Reihenfolge) und
 * dem Heimteam still seine Aufstellung genommen.
 */
export function buildArenaAufstellungBeide(
  gameState: GameState,
  heimTeamId: string,
  gastTeamId: string,
  matchdayId: string | null | undefined,
  verletzungsstand?: ArenaVerletzungsstand | null,
  attributeSheets?: ReadonlyMap<string, PlayerAttributeSheetStats | null | undefined> | null,
): ArenaAufstellung {
  const heim = buildArenaAufstellung(gameState, heimTeamId, matchdayId, verletzungsstand, attributeSheets);
  const gast = buildArenaAufstellung(gameState, gastTeamId, matchdayId, verletzungsstand, attributeSheets);
  return { ...gast, ...heim };
}
