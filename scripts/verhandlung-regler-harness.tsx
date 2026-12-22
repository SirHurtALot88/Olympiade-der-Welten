/** HARNESS Sichtprüfung Verhandlung mit Reglern (21.12., Stempel verhandlungGeduld): der ECHTE Kasten `AngebotMachen` mit einem kleinen Spielstand. Aufruf nur über aufnahme-verhandlung-regler.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import "@/app/foundation/spielerprofil/spielerprofil.css";
import { AngebotMachen } from "@/app/foundation/spielerprofil/AngebotMachen";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";
import { KADERROLLEN, rollenFaktor, sollEinsaetze } from "@/lib/market/kaderrolle";
import type { SpielerGespraechAnsicht } from "@/lib/market/spieler-gespraech";

const stempel = (extra: Record<string, unknown> = {}) => ({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ...extra });

function spielstand(angebote: unknown[]): GameState {
  return {
    season: { id: "season-1", currentMatchday: 4, matchdayIds: Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`) },
    matchdayState: { matchdayId: "season-1-matchday-4", status: "planning" },
    seasonState: { seasonId: "season-1", angebotVorgang: stempel(), abloeseRaten: stempel({ ursprung: "neu" }), verhandlungGeduld: stempel({ ursprung: "neu" }), verhandlungSpieler: stempel({ ursprung: "neu" }), verhandlungKlauseln: stempel({ ursprung: "neu" }), angebote },
    teams: [{ teamId: "M1", name: "Death Peaches", cash: 120 }, { teamId: "V1", name: "Eisenfaust FC", cash: 80 }],
    rosters: [],
    players: [],
  } as unknown as GameState;
}

const daten = { playerId: "p1", name: "Pia Sturmfels", teamId: "V1", teamName: "Eisenfaust FC", marketValue: 60, gender: "f" } as unknown as PlayerDetailDrawerData;
const angebot = (extra: Record<string, unknown>) => ({
  id: "a1", seasonId: "season-1", anbieterart: "mensch", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r1",
  betrag: 60, gestelltAm: null, status: "offen", reserviert: 15, runde: 1, ...extra,
});

function wunsch(geduld: number, extra: Record<string, unknown> = {}): VerhandlungsWunsch {
  return { ok: true, richtpreis: 69.4, wunsch: { betrag: 70, sofort: 70, raten: 0 }, lage: "normal", satz: 0.12, geduld, sperreRest: 0, ...extra } as VerhandlungsWunsch;
}

/** S1 (21.12.): der Spieler im Kasten: Gehalt, Laufzeit, Handgeld und die Grenzen des Vorstands; `eng` = Kasse und Gehaltsbudget reichen nicht. */
const paket = (eng: boolean) => ({
  gehalt: 9.4, laufzeit: 3, handgeld: 3.8, handgeldKlasse: "star", kasseFrei: eng ? 60 : 120, rahmen: { abloeseFrei: eng ? 55 : 90, gehaltFrei: eng ? 6 : 12 }, unterPflichtkader: false,
});

/** S5 (21.12.): das Spielergespraech nach der Klub-Einigung, so wie es der Server liefert (Rollen mit Einsaetzen und Gehaltswirkung, erwartet = Stammspieler). */
function gespraech(phase: SpielerGespraechAnsicht["phase"], extra: Partial<SpielerGespraechAnsicht> = {}): SpielerGespraechAnsicht {
  return {
    phase,
    spielerName: "Pia Sturmfels",
    wunsch: { gehalt: 11.6, laufzeit: 3, form: "balanced", mindestLaufzeit: 2 },
    erwartet: "stamm",
    rang: 4,
    kader: 12,
    rollen: KADERROLLEN.map((r) => ({
      key: r.key, name: r.name, satz: r.satz, einsaetze: sollEinsaetze(r.quote, 10),
      gehaltAbweichungProzent: Math.round((rollenFaktor("stamm", r.key) - 1) * 1000) / 10, erwartet: r.key === "stamm",
    })),
    runde: 1, geduld: 100, gebot: null, gegen: null, einig: null, antwort: null, neinGrund: null, fristRest: 2, forderung: null,
    ...extra,
  };
}

function Wurzel() {
  const modus = new URLSearchParams(location.search).get("modus") ?? "vorschlag";
  const angebote =
    modus === "gegenangebot" ? [angebot({ status: "gegenforderung", betrag: 64, sofort: null, raten: null, gegenBetrag: 70, gegenSofort: 70, gegenRaten: 0, geduld: 75 })]
    : modus === "letztes" ? [angebot({ status: "gegenforderung", betrag: 54, runde: 3, sofort: 0, raten: 4, reserviert: 13.5, gegenBetrag: 82.5, gegenSofort: 0, gegenRaten: 4, geduld: 0, letztes: true })]
    : modus === "gescheitert" ? [angebot({ status: "abgelehnt", betrag: 40, grund: "verhandlung_geplatzt", reserviert: 0, runde: 2 })]
    : modus === "spielraum-runde2" ? [angebot({ status: "gegenforderung", betrag: 66, runde: 2, sofort: null, raten: null, gegenBetrag: 68, gegenSofort: 68, gegenRaten: 0, geduld: 65, verhandlungForderung: 67.6 })]
    : modus === "interessen-gegenangebot" ? [angebot({ status: "gegenforderung", betrag: 66, runde: 1, sofort: null, raten: null, gegenBetrag: 76, gegenSofort: 76, gegenRaten: 0, geduld: 90, verhandlungForderung: 76, verhandlungMitbieter: 2, verhandlungRivale: true })]
    : modus === "gespraech-offen" || modus === "gespraech-gegen" || modus === "gespraech-einig" || modus.startsWith("forderung") ? [angebot({ status: "angenommen", betrag: 66, runde: 2, reserviert: 16.5 })]
    : modus === "gespraech-nein" ? [angebot({ status: "gescheitert", betrag: 66, runde: 2, reserviert: 0, grund: "spieler_nein", spieler: { phase: "nein" } })]
    : [];
  const ausstieg = { art: "ausstieg" as const, satz: "Sie kommt aus einem stärkeren Umfeld und will sich den Weg zurück offenhalten: eine Ausstiegsklausel über der Ablöse (66 C), über die ganze Vertragslaufzeit. Sie wünscht sich das 1,6-Fache. Wer so viel auf einen Schlag bietet, holt sie ohne Verhandlung.", gewaehrtProzent: -3, abgelehntProzent: 6.4, ausstieg: { basis: 66, wunsch: 1.6, min: 1.3, max: 2, schritt: 0.1, vielfaches: 1.6 } };
  const praemie = { art: "praemie" as const, satz: "Sie will sich ihren Platz verdienen: eine Prämie für jeden Einsatz in den ersten 10 Einsätzen (0,06 C je Einsatz).", gewaehrtProzent: -3, abgelehntProzent: 5.2, ausstieg: null };
  const spielerAnsicht: SpielerGespraechAnsicht =
    modus === "forderung-ausstieg" ? gespraech("offen", { forderung: ausstieg })
    : modus === "forderung-praemie" ? gespraech("offen", { forderung: praemie })
    : modus === "forderung-einig" ? gespraech("einig", { runde: 2, geduld: 76, forderung: ausstieg, gebot: { gehalt: 11.2, laufzeit: 3, rolle: "stamm", klausel: true, klauselVielfaches: 1.8 }, einig: { gehalt: 11.2, laufzeit: 3, form: "balanced", rolle: "stamm", klausel: "ausstieg", klauselVielfaches: 1.8 }, antwort: "zusage" })
    : modus === "gespraech-gegen"
      ? gespraech("offen", { runde: 2, geduld: 76, gebot: { gehalt: 10.2, laufzeit: 3, rolle: "rotation" }, gegen: { gehalt: 12.4, laufzeit: null, form: null }, antwort: "gegen" })
      : modus === "gespraech-einig"
        ? gespraech("einig", { runde: 2, geduld: 76, gebot: { gehalt: 11.0, laufzeit: 4, rolle: "schluessel" }, einig: { gehalt: 11.0, laufzeit: 4, form: "balanced", rolle: "schluessel" }, antwort: "zusage" })
        : gespraech("offen");
  const antwort: VerhandlungsWunsch =
    modus === "gescheitert" ? { ok: false, grund: "verhandlung_gesperrt", sperreRest: 3 }
    : modus === "gegenangebot" ? wunsch(75)
    : modus === "letztes" ? wunsch(0)
    : modus === "paket" ? wunsch(100, { satz: 0.18, vorliebe: "cash", hinweis: "Uns wäre Geld jetzt lieber.", paket: paket(false) })
    : modus === "paket-rot" ? wunsch(100, { satz: 0.06, vorliebe: "raten", hinweis: "Verteilt über ein paar Jahre können wir damit rechnen.", paket: paket(true) })
    : modus === "interessen" ? wunsch(100, { richtpreis: 78.2, wunsch: { betrag: 78.5, sofort: 78.5, raten: 0 }, interessen: [{ art: "mitbieter", text: "Zwei andere Klubs fragen nach ihm." }, { art: "rivale", text: "Verkauft wird ungern an einen alten Rivalen, das kostet extra." }], paket: { ...paket(false), handgeld: 0 } })
    : modus === "interessen-gegenangebot" ? wunsch(90, { richtpreis: 78.2, wunsch: { betrag: 78.5, sofort: 78.5, raten: 0 }, interessen: [{ art: "mitbieter", text: "Zwei andere Klubs fragen nach ihm." }, { art: "rivale", text: "Verkauft wird ungern an einen alten Rivalen, das kostet extra." }], paket: { ...paket(false), handgeld: 0 } })
    : modus === "interessen-wechsel" ? wunsch(100, { richtpreis: 41.4, wunsch: { betrag: 41.5, sofort: 41.5, raten: 0 }, interessen: [{ art: "wechselwunsch", text: "Er ist unzufrieden und denkt an einen Wechsel." }, { art: "ehrgeiz", text: "Er will noch um etwas spielen, nicht im Tabellenkeller." }], paket: { ...paket(false), handgeld: 0 } })
    : modus === "klauseln" ? wunsch(100, { richtpreis: 69.4, klauselWorte: { weiterverkauf: "spuerbar", bonus: "etwas" } })
    : modus === "ausstieg" ? wunsch(100, { richtpreis: 69.4, ausstieg: { betrag: 90, bisSaisonNr: 3 }, paket: paket(false) })
    : modus === "spielraum-runde2" ? wunsch(65, { satz: 0.18, vorliebe: "cash", hinweis: "Uns wäre Geld jetzt lieber.", paket: paket(false) })
    : wunsch(100);
  const weg = {
    meinTeamId: "M1",
    biete: async () => ({ ok: true, reason: null }),
    wunsch: async () => antwort,
    antworte: async () => ({ ok: true, reason: null }),
    spieler: async () => ({ ok: true, reason: null, gespraech: spielerAnsicht }),
  };
  document.title = "harness-bereit";
  return (
    <div className="bc spr" style={{ minHeight: "100vh", padding: "4vh 4vw", fontSize: "calc(100vw / 80)", boxSizing: "border-box" }}>
      <div className="spr-ent" style={{ maxWidth: "46em" }}>
        <AngebotMachen data={daten} gameState={spielstand(angebote)} weg={weg} />
      </div>
    </div>
  );
}
createRoot(document.getElementById("wurzel")!).render(<Wurzel />);
