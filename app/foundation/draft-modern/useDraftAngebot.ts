"use client";

/**
 * ANGEBOT NEBEN DER LISTE (24.12., „so will ich das haben“): dieselbe Verhandlung wie am Tisch, ohne Fenster.
 *
 * Gezeigt = gebucht: Vorschau, Verdikt und Buchung kommen wie am Verhandlungstisch aus `/api/transfermarkt/buy`, das Gedächtnis aus
 * `contract-negotiation-outcome`. Hier wird nichts nachgerechnet; nur die Reihenfolge der Klicks ist kürzer: „bieten“ verhandelt und
 * bucht bei Zusage sofort, ein Gegenangebot wird mit einem zweiten Klick angenommen.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { angebotAmTisch } from "@/app/foundation/transfermarkt-modern/tisch-angebot";
import { postJson, schreibKontext } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { betragC } from "@/app/foundation/transfermarkt-modern/tm-format";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import { absageSignal, verhandlungsSchritt } from "@/app/foundation/transfermarkt-modern/verhandlung-kern";
import { hinweisText, normalisiere, type Stand } from "@/app/foundation/transfermarkt-modern/VerhandlungsTisch";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { GeldFreigabe, KaufPruefung } from "@/lib/market/transfermarkt-geld-freigabe";
import { saisonsText } from "@/lib/contracts/vertragsende";
import { vertragsKennung, type VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import type { ContractShape } from "@/lib/data/olyDataTypes";
import { pronomen } from "@/lib/text/pronomen";

export type DraftAntwort = {
  art: "gegen" | "nein";
  titel: string;
  text: string;
  gegenGehalt?: number | null;
  gegenBedingungen?: { contractLength: number; contractShape: ContractShape } | null;
  /** Absage wegen der Laufzeit: seine Mindestlaufzeit, die man stattdessen anbieten kann. */
  mindestLaufzeit?: number | null;
};

type Eingabe = {
  playerId: string | null;
  laenge: number | null;
  form: ContractShape | null;
  /** Nur ein selbst gesetztes Gehalt; `null` = seine Forderung. */
  gehalt: number | null;
  /** Rolle & Klauseln; `null` = seine Forderung. */
  punkte: VertragsPunkteWahl | null;
  antwort: DraftAntwort | null;
};

const LEER: Omit<Eingabe, "playerId"> = { laenge: null, form: null, gehalt: null, punkte: null, antwort: null };

/** Was ein Angebot an den Server schickt. */
type Werte = Pick<Eingabe, "laenge" | "form" | "gehalt" | "punkte">;

/** Nach einer Vorschau, die an Netz oder Server gescheitert ist, rechnet das Feld so lange später noch einmal. */
const VORSCHAU_NEUER_VERSUCH_MS = 3000;

/** Schritt der Gehalts-Knöpfe und Pfeiltasten in C je Saison. */
export const GEHALT_SCHRITT = 0.1;

export type DraftAngebot = {
  stand: Stand | null;
  laedt: boolean;
  fehler: string | null;
  antwort: DraftAntwort | null;
  beschaeftigt: boolean;
  /** Gehalt, das bieten würde (selbst gesetzt oder seine Forderung). */
  angebot: number | null;
  laenge: number | null;
  /** Grund, warum so nicht gebucht werden kann (Vorstand, Kader, Kasse); dann führt der Weg über die Vertragsdetails. */
  sperre: string | null;
  /** Dieselbe Geldprüfung wie der Kaufweg für dieses Angebot. */
  pruefung: KaufPruefung | null;
  setzeGehalt: (wert: number) => void;
  setzeLaenge: (wert: number) => void;
  /** Die eigene Wahl für Rolle & Klauseln, `null` = seine Forderung. */
  punkte: VertragsPunkteWahl | null;
  setzePunkte: (wahl: VertragsPunkteWahl) => void;
  bieten: () => Promise<void>;
  annehmen: () => Promise<void>;
  /** Nach dem Schließen des Tisches: neu rechnen, das Gedächtnis kann sich geändert haben. */
  neu: () => void;
};

export function useDraftAngebot(input: {
  /** Nur dann wird gerechnet: Regel an, du bist am Zug, der Spieler ist frei und der Tisch zu. */
  aktiv: boolean;
  playerId: string | null;
  saveId: string;
  seasonId: string;
  teamId: string | null;
  teamName: string;
  name: string;
  /** `player.gender`: fuer „Er/Sie will mehr“. */
  geschlecht?: string | null;
  source: "sqlite" | "prisma";
  roomContext: FoundationRoomContext | null | undefined;
  /** Stand des Drafts: ein neuer Stand rechnet die Vorschau neu. */
  draftStand: number | undefined;
  geld: GeldFreigabe | null;
  /** Darf das Nachladen zurückgeben: solange gilt das Angebot als unterwegs. */
  onGepickt: (vertrag: { laenge: number | null; gehalt: number | null }) => void | Promise<void>;
  onGedaechtnis: () => void;
}): DraftAngebot {
  const { aktiv, playerId, saveId, seasonId, teamId, source, roomContext, draftStand, name } = input;
  const [eingabeRoh, setEingabe] = useState<Eingabe>({ playerId, ...LEER });
  // Ein anderer Spieler beginnt leer: keine Länge und kein Gehalt vom vorherigen.
  const eingabe: Eingabe = eingabeRoh.playerId === playerId ? eingabeRoh : { playerId, ...LEER };
  const [ergebnis, setErgebnis] = useState<{ schluessel: string; stand: Stand | null; fehler: string | null } | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [nachlauf, setNachlauf] = useState(0);
  const beschaeftigtRef = useRef(false);
  const roomRef = useRef(roomContext);
  const eingabeRef = useRef(eingabe);
  const wechselRef = useRef<{ playerId: string | null; zeit: number }>({ playerId: null, zeit: 0 });
  useEffect(() => {
    roomRef.current = roomContext;
    eingabeRef.current = eingabe;
  });

  const aendere = useCallback(
    (teil: Partial<Eingabe>) => setEingabe((alt) => ({ ...(alt.playerId === playerId ? alt : { playerId, ...LEER }), ...teil, playerId })),
    [playerId],
  );

  const kontext = useCallback(() => ({ teamId: teamId ?? "", controlMode: "manual", roomContext: roomRef.current }), [teamId]);

  const anfrage = useCallback(
    async (werte: Werte, dryRun: boolean, signal?: AbortSignal) => {
      const koerper = schreibKontext(
        {
          saveId,
          seasonId,
          teamId: teamId ?? "",
          playerId,
          ...(werte.laenge != null ? { contractLength: werte.laenge } : {}),
          ...(werte.form != null ? { contractShape: werte.form } : {}),
          ...(werte.gehalt != null ? { offeredSalary: werte.gehalt } : {}),
          ...(werte.punkte != null ? { vertragsPunkte: werte.punkte } : {}),
          dryRun,
          source,
        },
        kontext(),
      );
      const { ok, daten } = await postJson<{ error?: string; summary?: unknown }>("/api/transfermarkt/buy", koerper, signal);
      return { ok, fehlerCode: daten?.error ?? null, stand: normalisiere("kauf", daten) };
    },
    [saveId, seasonId, teamId, playerId, source, kontext],
  );

  const schluessel = `${saveId}|${teamId}|${playerId}|${eingabe.laenge}|${eingabe.gehalt}|${draftStand}|${nachlauf}|${eingabe.punkte ? vertragsKennung(eingabe.punkte) : ""}`;
  useEffect(() => {
    if (!aktiv || !playerId || !teamId) return undefined;
    const abbruch = new AbortController();
    // Kurz warten: beim Durchgehen der Liste mit den Pfeiltasten rechnet der Server nicht jeden Spieler an.
    const jetzt = Date.now();
    const blaettert = wechselRef.current.playerId !== playerId && jetzt - wechselRef.current.zeit < 900;
    if (wechselRef.current.playerId !== playerId) wechselRef.current = { playerId, zeit: jetzt };
    // Ohne neuen Versuch bliebe „Angebot wird gerechnet …“ stehen: Am Zug ändert sich der Schlüssel von allein nicht.
    let neuerVersuch: number | undefined;
    const spaeterNochmal = () => {
      neuerVersuch = window.setTimeout(() => setNachlauf((n) => n + 1), VORSCHAU_NEUER_VERSUCH_MS);
    };
    const timer = window.setTimeout(async () => {
      try {
        const werte = eingabeRef.current;
        const { ok, fehlerCode, stand } = await anfrage(werte, true, abbruch.signal);
        if (abbruch.signal.aborted) return;
        // Erste Vorschau: seine Wunschlänge und Wunschform vorwählen, wie am Tisch.
        if (stand?.neg.contractPreference && werte.laenge == null) {
          const laenge = stand.laufzeit?.wunsch ?? stand.neg.contractPreference.idealLength;
          if (typeof laenge === "number") aendere({ laenge: Math.min(5, Math.max(1, laenge)), form: werte.form ?? stand.neg.contractPreference.shapePreference ?? null });
        }
        setErgebnis({ schluessel, stand, fehler: !stand && (!ok || fehlerCode) ? marktGrundText(fehlerCode) ?? "Vorschau konnte nicht geladen werden." : null });
        // Ein benannter Grund (Spieler weg, falsches Team) bleibt stehen; alles andere kann beim nächsten Mal klappen.
        if (!stand && !ok && !marktGrundText(fehlerCode)) spaeterNochmal();
      } catch {
        if (abbruch.signal.aborted) return;
        setErgebnis({ schluessel, stand: null, fehler: "Vorschau konnte nicht geladen werden." });
        spaeterNochmal();
      }
    }, blaettert ? 500 : 220);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(neuerVersuch);
      abbruch.abort();
    };
    // `schluessel` fasst alle Eingaben zusammen.
  }, [aktiv, schluessel]); // eslint-disable-line react-hooks/exhaustive-deps

  const gleicherSpieler = ergebnis?.schluessel.split("|")[2] === String(playerId);
  const stand = gleicherSpieler ? ergebnis!.stand : null;
  const laedt = Boolean(aktiv && playerId && ergebnis?.schluessel !== schluessel);
  const fehler = gleicherSpieler ? ergebnis!.fehler : null;

  const neg = stand?.neg;
  const angebot = angebotAmTisch({ manuell: eingabe.gehalt != null, gehalt: eingabe.gehalt, angeboten: neg?.offeredSalary ?? null, forderung: neg?.expectedSalary ?? null });
  const geldPruefung =
    input.geld && stand && stand.purchasePrice != null
      ? input.geld.pruefe({ fee: stand.purchasePrice, salary: neg?.yearlySalarySchedule?.[0]?.salary ?? stand.gehaltK ?? angebot, playerId: playerId ?? "" })
      : null;
  // Eine voraussichtliche Absage sperrt nichts: wie am Tisch darf man trotzdem bieten.
  const gruende = stand?.blocking.filter((b) => b !== "negotiation_verdict_rejected") ?? [];
  const sperre =
    stand && !stand.canDo && gruende.length
      ? hinweisText(gruende[0]!)
      : geldPruefung && !geldPruefung.passt && geldPruefung.art !== "kasse"
        ? geldPruefung.text
        : null;

  const merkeErgebnis = useCallback(
    async (status: "countered" | "accepted_pending_confirm" | "rejected_bad_experience", summary: Stand["neg"], extra: string[] = []) => {
      if (source !== "sqlite" || !teamId) return;
      await postJson(
        `/api/singleplayer-state?${new URLSearchParams({ source }).toString()}`,
        schreibKontext({ action: "contract-negotiation-outcome", saveId, teamId, summary, status, extraWarnings: extra }, kontext()),
      ).catch(() => {});
    },
    [saveId, teamId, source, kontext],
  );

  /** Zusage buchen: das ist der Pick. */
  const buche = useCallback(
    async (werte: Werte, summary: Stand["neg"]) => {
      await merkeErgebnis("accepted_pending_confirm", summary);
      const { ok, fehlerCode, stand: gebucht } = await anfrage(werte, false);
      if (!ok || fehlerCode || !gebucht?.canDo) {
        setErgebnis((alt) => (alt ? { ...alt, fehler: marktGrundText(fehlerCode) ?? marktGrundText(gebucht?.blocking[0]) ?? "Kauf konnte nicht bestätigt werden." } : alt));
        input.onGedaechtnis();
        return;
      }
      await input.onGepickt({ laenge: werte.laenge, gehalt: werte.gehalt });
    },
    [anfrage, merkeErgebnis, input],
  );

  const einmal = useCallback(async (aktion: () => Promise<void>) => {
    // Gegen Doppelklick und gehaltene Leertaste.
    if (beschaeftigtRef.current) return;
    beschaeftigtRef.current = true;
    setBeschaeftigt(true);
    try {
      await aktion();
    } catch {
      setErgebnis((alt) => (alt ? { ...alt, fehler: "Keine Verbindung zum Server." } : alt));
    } finally {
      beschaeftigtRef.current = false;
      setBeschaeftigt(false);
    }
  }, []);

  const bieten = useCallback(
    () =>
      einmal(async () => {
        if (!stand || laedt) return;
        const verdikt = stand.neg.verdict ?? "accept";
        const lz = stand.laufzeit;
        const schritt = verhandlungsSchritt(verdikt, Boolean(lz?.abgelehnt));
        if (schritt === "absage_laufzeit" && lz) {
          // Kein Vertrauensbruch: er nennt eine Bedingung, lehnt aber keine Zahl ab.
          aendere({ antwort: { art: "nein", titel: "Absage: zu kurz", text: `${name} will mindestens ${saisonsText(lz.mindest)}.`, mindestLaufzeit: lz.mindest } });
          return;
        }
        if (schritt === "absage") {
          aendere({
            antwort: {
              art: "nein",
              titel: verdikt === "reject_not_about_money" ? "Absage: am Geld liegt es nicht" : verdikt === "reject_affront" ? "Absage: Rückzieher" : "Angebot abgelehnt",
              text:
                verdikt === "reject_not_about_money"
                  ? `${name} will einfach nicht zu ${input.teamName}. Mehr Geld ändert daran nichts.`
                  : verdikt === "reject_affront"
                    ? `${name} zieht sich zurück: Dein Angebot lag niedriger als zuletzt.`
                    : `${name} lehnt ab. Erst bei deinem nächsten Pick ist wieder ein Angebot möglich, oder mit mehr Gehalt.`,
            },
          });
          await merkeErgebnis("rejected_bad_experience", stand.neg, [absageSignal(verdikt)]);
          input.onGedaechtnis();
          setNachlauf((n) => n + 1);
          return;
        }
        if (schritt === "gegen_gehalt") {
          const gegen = stand.neg.counterSalary ?? null;
          aendere({ antwort: { art: "gegen", titel: stand.neg.concededFromLastCounter ? `${pronomen(input.geschlecht).Er} kommt dir entgegen` : `${pronomen(input.geschlecht).Er} will mehr`, text: `${name} will eher ${betragC(gegen)} je Saison.`, gegenGehalt: gegen } });
          await merkeErgebnis("countered", stand.neg);
          return;
        }
        if (schritt === "gegen_vertrag") {
          const b = stand.neg.counterConditions ?? null;
          aendere({ antwort: { art: "gegen", titel: "Beim Gehalt einig, Vertrag noch nicht", text: b ? `${name} will ${saisonsText(b.contractLength)}.` : `${name} will eine andere Laufzeit oder Form.`, gegenBedingungen: b } });
          await merkeErgebnis("countered", stand.neg);
          return;
        }
        await buche({ laenge: eingabe.laenge, form: eingabe.form, gehalt: angebot, punkte: eingabe.punkte }, stand.neg);
      }),
    [einmal, stand, laedt, aendere, name, input, merkeErgebnis, buche, eingabe.laenge, eingabe.form, eingabe.punkte, angebot],
  );

  const annehmen = useCallback(
    () =>
      einmal(async () => {
        const antwort = eingabe.antwort;
        if (!stand || antwort?.art !== "gegen") return;
        const werte = {
          laenge: antwort.gegenBedingungen?.contractLength ?? eingabe.laenge,
          form: antwort.gegenBedingungen?.contractShape ?? eingabe.form,
          // „Beim Gehalt einig“: das Gehalt bleibt stehen, auch wenn sich mit der Laufzeit seine Forderung verschiebt.
          gehalt: antwort.gegenGehalt ?? angebot,
          punkte: eingabe.punkte,
        };
        const vorschau = await anfrage(werte, true);
        await buche(werte, vorschau.stand?.neg ?? stand.neg);
      }),
    [einmal, stand, eingabe.antwort, eingabe.laenge, eingabe.form, eingabe.punkte, angebot, anfrage, buche],
  );

  return {
    stand,
    laedt,
    fehler,
    antwort: eingabe.antwort,
    beschaeftigt,
    angebot,
    laenge: eingabe.laenge,
    punkte: eingabe.punkte,
    sperre,
    pruefung: geldPruefung,
    setzeGehalt: useCallback(
      (wert: number) => {
        // Dieselbe Spanne wie der Schieber am Tisch: 70 bis 125 % seiner Forderung.
        const forderung = neg?.expectedSalary ?? null;
        const unten = forderung != null ? Math.ceil(forderung * 7) / 10 : GEHALT_SCHRITT;
        const oben = forderung != null ? Math.floor(forderung * 12.5) / 10 : Number.POSITIVE_INFINITY;
        aendere({ gehalt: Math.max(unten, Math.min(oben, Math.round(wert * 10) / 10)), antwort: null });
      },
      [aendere, neg?.expectedSalary],
    ),
    // Eine andere Länge verschiebt seine Forderung: das eigene Gehalt gilt dann nicht mehr (wie am Tisch ohne Handeingabe).
    setzeLaenge: useCallback((wert: number) => aendere({ laenge: wert, gehalt: null, antwort: null }), [aendere]),
    // Andere Zusagen verschieben seine Forderung genauso.
    setzePunkte: useCallback((wahl: VertragsPunkteWahl) => aendere({ punkte: wahl, gehalt: null, antwort: null }), [aendere]),
    bieten,
    annehmen,
    neu: useCallback(() => {
      aendere({ antwort: null });
      setNachlauf((n) => n + 1);
    }, [aendere]),
  };
}
