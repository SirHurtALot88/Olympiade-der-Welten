import type {
  LegacyLineupContext,
  LegacyLineupValidationOptions,
  LegacyLineupValidationResult,
} from "@/lib/lineups/legacy-lineup-types";

export function validateLegacyLineupContext(
  input: LegacyLineupContext,
  options: LegacyLineupValidationOptions = {},
): LegacyLineupValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const enforceCompleteness = options.enforceCompleteness ?? true;
  const lineupIsLocked = options.lineupIsLocked ?? false;

  const activePlayerById = new Map(input.activePlayers.map((player) => [player.id, player]));
  const rosterPlayerById = new Map((input.rosterPlayers ?? []).map((player) => [player.id, player]));
  const playerUsageByMatchday = new Map<string, string>();
  const entriesByDisciplineSide = new Map<string, number>();
  const captainCountByDisciplineSide = new Map<string, number>();

  for (const entry of input.entries) {
    const rosterPlayer = rosterPlayerById.get(entry.playerId);
    if (rosterPlayer?.availabilityBlocker === "player_injured_unavailable") {
      const meldung = rosterPlayer.gesperrt
        ? `player_injured_unavailable: Player ${entry.playerId} ${rosterPlayer.gesperrt.grund === "neuzugang" ? "was signed after this matchday was set and is" : rosterPlayer.gesperrt.grund === "leiden" ? "refuses to compete (health) and is" : rosterPlayer.gesperrt.grund === "torwache" ? "is guarding the gate of Drokon and is" : "is suspended (cards) and"} unavailable for this matchday.`
        : `player_injured_unavailable: Player ${entry.playerId} is injured and unavailable until ${rosterPlayer.injuryUntilMatchday ?? "next matchday"}.`;
      /**
       * VERLETZT WAEHREND DIESES SPIELTAGS = derselbe Fall wie ein gesperrter Entwurf (Begruendung
       * unten), nur ohne das `locked`-Flag. KI-Entwuerfe tragen `submitted`, nie `locked` — und sind
       * trotzdem eingefroren, sobald eine Seite gebucht ist (`shouldSkipExistingAiDraft`,
       * `matchdayAlreadyStarted`).
       *
       * SAISONTEST-FUND 02.11. (Battle Mode VW): 104 D2-Zeilen trugen `invalid_lineup`, obwohl
       * normal gewertet wurde. Ursache: der D2-Commit prueft den GANZEN Entwurf (beide Seiten), und
       * ein Teamkollege, der sich in der bereits gebuchten D1 verletzt hatte, stand dort mit
       * `player_injured_unavailable` (Sperre fuer die Restdisziplin). Die D1-Zeilen waren schon
       * eingefroren, also landete das Urteil nur auf D2 — einer Disziplin, in der der Verletzte gar
       * nicht stand. Die Punkte stimmten (Score-Engine und Readiness sind getrennt), nur das
       * Cockpit meldete ein Problem.
       *
       * Eine Sperre aus einem VORSPIELTAG bleibt ein Fehler: dort hatte die Aufstellung einen
       * Ausweg, und ein solcher Spieler wuerde gewertet (die Score-Engine kennt keine Sperre).
       */
      // Nur auf dem bisherigen Platz (der Seite, auf der er sich verletzt hat) — s.
      // `LegacyLineupValidationOptions.bisherigeEintraege`. Ein neu gesetzter Platz fuer einen heute
      // Verletzten ist ein Einsatz, und den gibt es nicht (Chris, 18.11.: „gar nicht einsetzbar").
      const standSoSchonImEntwurf =
        !options.bisherigeEintraege ||
        options.bisherigeEintraege.some(
          (bisher) =>
            bisher.playerId === entry.playerId &&
            bisher.disciplineId === entry.disciplineId &&
            bisher.disciplineSide === entry.disciplineSide,
        );
      const verletztAnDiesemSpieltag =
        rosterPlayer.injuredAtMatchdayId != null &&
        rosterPlayer.injuredAtMatchdayId === input.matchdayId &&
        standSoSchonImEntwurf;
      if (!lineupIsLocked && !verletztAnDiesemSpieltag) {
        // ENTWURF OFFEN: hier hat die Sperre einen Sinn UND einen Ausweg — der Spieler kann nicht
        // antreten, also stellt man jemand anderen auf.
        errors.push(meldung);
        continue;
      }
      // ENTWURF GESPERRT: der Spieltag laeuft bereits. Der Spieler war gesund, als er aufgestellt
      // wurde; verletzt hat er sich WAEHREND des Spieltags. Ihn jetzt zum Fehler zu erklaeren
      // bestraft einen Zustand, den niemand vermeiden konnte, und es gibt keinen Ausweg: die Arena
      // ueberschreibt eine gesperrte Aufstellung bewusst nicht.
      //
      // ES WAR SOGAR EIN WIDERSPRUCH IM EIGENEN HAUS. Der Kopf von
      // `legacy-matchday-partial-lineup-rule.ts` verlangt ausdruecklich, dass die Namen der
      // Ausgefallenen im Entwurf STEHEN BLEIBEN — sie belegen, wer aufgestellt war, und die bereits
      // gebuchte D1 rechnet mit ihnen weiter (#505, wo das Herausfiltern die D1-Werte zerstoerte).
      // Eine Regel verlangte also, dass sie drin bleiben, und diese hier erklaerte den Entwurf
      // ungueltig, WEIL sie drin sind. Gemessen an Chris' Spielstand (season-1, matchday-10, V-W):
      // zwei Ausfaelle in D1 — der bereits gebuchten Disziplin — blockierten D2, in dem beide gar
      // nicht antraten. D1 und D2 laufen parallel und sind disjunkt besetzt; ein Ausfall in D1 kann
      // die D2-Aufstellung logisch nie betreffen.
      //
      // CHRIS: „verletzungen duerfen ein lineup niemals blockieren erst recht nicht beim scoring da
      // ist der spieltag ja schon gelaufen".
      //
      // DER SLOT ZAEHLT WEITER ALS BESETZT (kein `continue` in die Aktiv-Pruefung, die den
      // Verletzten nicht mehr fuehrt): aufgestellt WAR er. Was er nicht mehr liefert, ist Wertung —
      // und das ist die sportliche Strafe, die der Entwurf ohnehin vorsieht.
      warnings.push(meldung);
      const countKeyVerletzt = `${entry.disciplineId}::${entry.disciplineSide}`;
      entriesByDisciplineSide.set(countKeyVerletzt, (entriesByDisciplineSide.get(countKeyVerletzt) ?? 0) + 1);
      if (entry.isCaptain) {
        captainCountByDisciplineSide.set(countKeyVerletzt, (captainCountByDisciplineSide.get(countKeyVerletzt) ?? 0) + 1);
      }
      continue;
    }

    if (!entry.activePlayerId) {
      errors.push(`Entry ${entry.disciplineId}/${entry.disciplineSide}/slot-${entry.slotIndex} is missing activePlayerId.`);
      continue;
    }

    const activePlayer = activePlayerById.get(entry.activePlayerId);
    if (!activePlayer) {
      errors.push(`activePlayerId ${entry.activePlayerId} does not exist in the provided team roster.`);
      continue;
    }

    if (activePlayer.saveId !== input.saveId || activePlayer.seasonId !== input.seasonId || activePlayer.teamId !== input.teamId) {
      errors.push(
        `activePlayerId ${entry.activePlayerId} does not belong to save ${input.saveId}, season ${input.seasonId}, team ${input.teamId}.`,
      );
    }

    if (activePlayer.playerId !== entry.playerId) {
      errors.push(`playerId ${entry.playerId} does not match activePlayerId ${entry.activePlayerId}.`);
    }

    const usageKey = entry.playerId;
    const usageSlot = `${entry.disciplineId}/${entry.disciplineSide}/slot-${entry.slotIndex}`;
    const previousUsage = playerUsageByMatchday.get(usageKey);
    if (previousUsage) {
      errors.push(`Player ${entry.playerId} is used more than once in matchday ${input.matchdayId}: ${previousUsage} and ${usageSlot}.`);
    } else {
      playerUsageByMatchday.set(usageKey, usageSlot);
    }

    const countKey = `${entry.disciplineId}::${entry.disciplineSide}`;
    entriesByDisciplineSide.set(countKey, (entriesByDisciplineSide.get(countKey) ?? 0) + 1);
    if (entry.isCaptain) {
      captainCountByDisciplineSide.set(countKey, (captainCountByDisciplineSide.get(countKey) ?? 0) + 1);
    }
  }

  const expectedCountsBySide =
    input.disciplineSidePlayerCounts ??
    Object.fromEntries(
      Object.entries(input.disciplinePlayerCounts).flatMap(([disciplineId, expectedCount]) =>
        (["d1", "d2"] as const).map((side) => [`${disciplineId}::${side}`, expectedCount] as const),
      ),
    );

  for (const [key, expectedCount] of Object.entries(expectedCountsBySide)) {
    const [disciplineId, side] = key.split("::");
    if (side !== "d1" && side !== "d2") {
      continue;
    }

      const actualCount = entriesByDisciplineSide.get(key) ?? 0;

    if (actualCount !== expectedCount) {
      const message = `Discipline ${disciplineId} on ${side} expects ${expectedCount} entries, but received ${actualCount}.`;
      if (enforceCompleteness) {
        errors.push(message);
      } else {
        warnings.push(message);
      }
    }

    const expectedCaptains = input.disciplineSideCaptainCounts?.[key] ?? 0;
    const actualCaptains = captainCountByDisciplineSide.get(key) ?? 0;
    if (actualCaptains > 1) {
      errors.push(`Discipline ${disciplineId} on ${side} allows at most 1 captain, but received ${actualCaptains}.`);
    }
    if (expectedCaptains > 0 && actualCaptains !== expectedCaptains) {
      const message = `Discipline ${disciplineId} on ${side} expects ${expectedCaptains} captains, but received ${actualCaptains}.`;
      if (enforceCompleteness) {
        errors.push(message);
      } else {
        warnings.push(message);
      }
    }
  }

  const seasonCaptainLimit = options.seasonCaptainLimit ?? null;
  if (seasonCaptainLimit != null) {
    const currentDraftCaptainSides = Array.from(captainCountByDisciplineSide.entries())
      .filter(([, value]) => value > 0)
      .map(([key]) => key);
    const captainUsedBeforeCurrentDraftSides = options.captainUsedBeforeCurrentDraftSides ?? [];
    const totalCaptainSides = new Set([
      ...captainUsedBeforeCurrentDraftSides,
      ...currentDraftCaptainSides,
    ]);
    const totalCaptainCount = totalCaptainSides.size;
    const captainUsedBeforeCurrentDraft = options.captainUsedBeforeCurrentDraft ?? 0;
    const fallbackCaptainCount = captainUsedBeforeCurrentDraft + currentDraftCaptainSides.length;
    const effectiveCaptainCount =
      captainUsedBeforeCurrentDraftSides.length > 0 ? totalCaptainCount : fallbackCaptainCount;

    if (effectiveCaptainCount > seasonCaptainLimit) {
      errors.push(
        `Season captain limit ${seasonCaptainLimit} would be exceeded (${effectiveCaptainCount}).`,
      );
    }
  }

  for (const entry of input.entries) {
    if (!input.disciplinePlayerCounts[entry.disciplineId]) {
      warnings.push(`Discipline ${entry.disciplineId} has no configured playerCount in the provided context.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
