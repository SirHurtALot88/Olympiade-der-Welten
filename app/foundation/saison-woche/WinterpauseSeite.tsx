"use client";

/**
 * WINTERPAUSE (Paket P5, Mockups saison-26-12 Ansicht 6 und saisonwochen-26-12 Bild 3). Ein Bildschirm, drei Zustände: je Bahn eine
 * Zeile (höchstens vier), drei Wochenspalten, die breite wandert mit der Woche. Die Klubs antworten beim Wochenende.
 * Zahlen und Zustände kommen aus `winterpauseBrett`; geschrieben wird nur über die vorhandenen Wege.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { KlubVerhandlung } from "@/app/foundation/transfermarkt-modern/KlubVerhandlung";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import VerlaengerungsTischHost from "@/app/foundation/transfermarkt-modern/VerlaengerungsTischHost";
import { holeVerlaengerungsForderung, sageVerlaengerungZu } from "@/app/foundation/transfermarkt-modern/VerhandlungsTisch";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { useZuHaben } from "@/app/foundation/saison-woche/zu-haben/use-zu-haben";
import { ZuHabenKarte, ZuHabenListe } from "@/app/foundation/saison-woche/zu-haben/ZuHaben";
import { useMarktFeed } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { winterPost, type WinterAntwort } from "@/app/foundation/saison-woche/winterpause-api";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { kaderZuVollText } from "@/lib/market/kader-zu-voll";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { wuenscheMarktReiter } from "@/lib/foundation/markt-ansicht-wunsch";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { winterNaechsteSchritte, winterpauseBrett, type WinterBahn, type WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";
import { gebotVorschlag, gegenVorschlag, halbzeitStand, preisSchritt, preisVorschlag, winterNachrichten } from "@/lib/foundation/saison-woche/winterpause-spalte";
import { wochenStreifen, type WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import type { AbschlussAnsicht } from "@/lib/market/abschluss-ansicht";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { pronomen } from "@/lib/text/pronomen";
import { marktwertSichtText, marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { readFoundationRoomContextFromLocation } from "@/lib/room/foundation-room-context-client";
import { zuHabenWochenSatz } from "@/lib/market/zu-haben";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";

import "./winterpause.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

// Nordlicht-Berge wie im Mockup (Herkunft: `public/sprites/welten/quellen.json`).
const BERGE = "/sprites/welten/zf-frostpass/horizont.png";
const c = (wert: number) => formatTransfermarktCurrency(wert);
const ZAHLEN = ["Keine", "Eine", "Zwei", "Drei", "Vier"];

type Vorschau = { gehalt: number | null; token: string | null; ok: boolean };

const NIX: Record<WinterWoche, string> = {
  1: "Dann nennen die Klubs selbst einen Preis. Ich sage nichts zu, du entscheidest in Woche 2.",
  2: "Dann bleibt alles, wie es ist. Offene Angebote siehst du in Woche 3 noch einmal.",
  3: "Dann verfällt, was offen ist, und gekauft wird nichts. Verträge ohne Zusage laufen weiter bis zum Sommer.",
};

export default function WinterpauseSeite(kontext: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, halt, roomContext, laden, oeffne } = kontext;
  const woche = Math.min(3, Math.max(1, halt.woche.imBlock)) as WinterWoche;
  const basis = useMemo(() => ({ saveId, teamId, source }), [saveId, teamId, source]);
  const zusageZiel = (playerId: string) => ({ ...basis, playerId, contractLength: 2, kontext: { teamId, controlMode: buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId]?.controlMode ?? null, roomContext: readFoundationRoomContextFromLocation() } });
  const brett = useMemo(() => winterpauseBrett(gameState, teamId, woche), [gameState, teamId, woche]);
  const fertig = useWochenFertig({ saveId, teamId, source, laden });

  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<Record<string, string>>({});
  const [liegen, setLiegen] = useState<ReadonlySet<string>>(new Set());
  const [verhandelt, setVerhandelt] = useState<string | null>(null);
  const [preise, setPreise] = useState<Record<string, number>>({});
  const [vorschau, setVorschau] = useState<Record<string, Vorschau>>({});
  const [tisch, setTisch] = useState<{ teamId: string; playerId: string; playerName: string } | null>(null);
  const [spielerTisch, setSpielerTisch] = useState<string | null>(null);
  const [kleineOffen, setKleineOffen] = useState(false);
  const [kiLaeuft, setKiLaeuft] = useState(false);
  const vorschauGeholt = useRef(new Set<string>());

  // ZU_HABEN: links neben dem Brett, was die Klubs in dieser Woche von sich aus anbieten.
  const zuHaben = zuHabenAktivFuer(gameState);
  const marktStand = woche * 100000 + (gameState.seasonState.angebote?.length ?? 0) * 1000 + (gameState.seasonState.transferliste?.length ?? 0);
  const feed = useMarktFeed({ saveId, seasonId: gameState.season.id, teamId, source, bereit: zuHaben, suche: "", neuLaden: marktStand, roomContext });
  const zh = useZuHaben(kontext, feed, marktStand);

  useEffect(() => {
    setLiegen(new Set());
    setVerhandelt(null);
    setSpielerTisch(null);
    setMeldung({});
    setPreise({});
  }, [woche, teamId]);

  // Seine Forderung für „X C zusagen“: dieselbe Vorschau, die auch der Verhandlungstisch holt.
  useEffect(() => {
    for (const bahn of brett.bahnen) {
      if (bahn.stand.typ !== "vertrag") continue;
      const schluessel = `${bahn.playerId}:${bahn.stand.gehalt}:${woche}`;
      if (vorschauGeholt.current.has(schluessel)) continue;
      vorschauGeholt.current.add(schluessel);
      void holeVerlaengerungsForderung(zusageZiel(bahn.playerId))
        .catch(() => ({ gehalt: null, token: null, ok: false }))
        .then((forderung) => setVorschau((alt) => ({ ...alt, [bahn.playerId]: forderung })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `zusageZiel` hängt nur an `basis`, `teamId` und dem Steuermodus.
  }, [brett, basis, woche]);

  // Was „Unterschreiben“ bucht (Gehalt, Laufzeit, Handgeld): dieselbe Rechnung wie die Abschluss-Karte, vom Server.
  const unterschriften = brett.bahnen.flatMap((b) => (b.art === "kauf" && b.stand.typ === "bestaetigen" ? [b.stand.angebot.id] : [])).join(",");
  const [konditionen, setKonditionen] = useState<Record<string, AbschlussAnsicht> | null>(null);
  useEffect(() => {
    if (!unterschriften) return;
    let abgebrochen = false;
    setKonditionen(null);
    void winterPost("/api/transfermarkt/abschluss", basis, { aktion: "lesen" }).then((antwort) => {
      if (!abgebrochen && antwort.ok) setKonditionen(Object.fromEntries(((antwort.daten.offen as AbschlussAnsicht[] | undefined) ?? []).map((a) => [a.id, a])));
    });
    return () => {
      abgebrochen = true;
    };
  }, [unterschriften, basis, gameState]);

  const spieler = (id: string) => gameState.players.find((p) => p.id === id) ?? null;
  const braucht = (b: WinterBahn) => ["anfrage", "gegenforderung", "gebot", "bestaetigen", "gespraech", "vertrag"].includes(b.stand.typ);
  const offen = brett.bahnen.filter((b) => braucht(b) && !liegen.has(b.playerId));
  // Ohne diese Klicks kommt nichts zustande: sie stehen einzeln unter „Diese Woche“, nicht nur als „Entscheidung“.
  const schritte = useMemo(() => winterNaechsteSchritte(gameState, teamId), [gameState, teamId]);
  const schrittIds = new Set(schritte.map((x) => x.playerId));
  const sonstige = brett.bahnen.filter((b) => braucht(b) && !schrittIds.has(b.playerId));
  const sonstigeOffen = sonstige.filter((b) => !liegen.has(b.playerId));
  const entscheidungen = sonstige.length;

  const fokussiere = (playerId: string) => {
    document.querySelector<HTMLButtonElement>(`[data-bahn="${playerId}"] .wp-knopf:not(:disabled)`)?.focus();
  };
  // Das Gespräch führt direkt zum Vertragsangebot; bestätigt wird auf der Bahn, ohne Bahn im Postfach.
  const gehe = (playerId: string, art: "gespraech" | "bestaetigen") => {
    if (art === "gespraech") return kontext.verhandlung ? setSpielerTisch(playerId) : oeffne.spieler(playerId);
    if (!brett.bahnen.some((b) => b.playerId === playerId && b.stand.typ === "bestaetigen")) return oeffne.ansicht("inboxV2");
    zh.oeffnen(null);
    requestAnimationFrame(() => fokussiere(playerId));
  };
  const schrittAufgaben: WochenAufgabe[] = schritte.map((x) => {
    const name = spieler(x.playerId)?.name ?? "dem Spieler";
    const gespraech = x.art === "gespraech";
    return {
      id: `${x.seite}-${x.art}-${x.playerId}`,
      titel: gespraech ? `Gespräch mit ${name}` : `${x.seite === "kauf" ? "Kauf" : "Verkauf"} bestätigen: ${name}`,
      hinweis: liegen.has(x.playerId) ? "liegen gelassen" : x.seite === "kauf" ? "sonst kommt der Kauf nicht" : "sonst läuft der Verkauf nicht",
      stand: liegen.has(x.playerId) ? "erledigt" : "offen",
      kurz: gespraech ? "zum Gespräch" : "zur Bestätigung",
      knopf: gespraech ? "Zum Gespräch" : "Zur Bestätigung",
      oeffnen: () => gehe(x.playerId, x.art),
    };
  });
  const offeneSchritte = schritte.filter((x) => !liegen.has(x.playerId));
  // Kader zu voll (Chris, 02.01.): am Ende von Woche 3 schließt das Fenster, vorher ist es nur ein Hinweis.
  const zuVoll = kaderZuVollText(gameState, [teamId]);
  const aufgaben: WochenAufgabe[] = [
    ...schrittAufgaben,
    ...(zuVoll
      ? [
          {
            id: "kader-zu-voll",
            titel: "Kader zu voll",
            hinweis: woche === 3 ? zuVoll : "bis zum Ende von Woche 3 verkaufen oder auflösen",
            stand: woche === 3 ? ("offen" as const) : ("frei" as const),
            kurz: "Kader verkleinern",
            knopf: "Kader verkleinern",
            status: "Kader zu voll",
            oeffnen: () => {
              wuenscheMarktReiter("verkauf");
              oeffne.ansicht("marketV2");
            },
          },
        ]
      : []),
    ...(entscheidungen
      ? [
          {
            id: "markt",
            titel: entscheidungen === 1 ? "Eine Entscheidung" : `${ZAHLEN[entscheidungen]} Entscheidungen`,
            hinweis: sonstigeOffen.length ? "eine nach der anderen" : "alle erledigt oder liegen gelassen",
            stand: sonstigeOffen.length ? ("offen" as const) : ("erledigt" as const),
            kurz: sonstigeOffen[0] ? (spieler(sonstigeOffen[0].playerId)?.name ?? "Markt") : undefined,
            oeffnen: sonstigeOffen[0] ? () => fokussiere(sonstigeOffen[0]!.playerId) : undefined,
          },
        ]
      : []),
  ];

  /** Jede Handlung: erst die Bahnen merken (damit die Zeile stehen bleibt), dann schreiben, dann neu laden. */
  async function handle(playerId: string, schritte: () => Promise<WinterAntwort | null>) {
    if (laeuft) return;
    setLaeuft(playerId);
    setMeldung((alt) => ({ ...alt, [playerId]: "" }));
    try {
      const gemerkt = await winterPost("/api/winterpause", basis, { aktion: "merken" });
      const ergebnis = gemerkt.ok ? await schritte() : gemerkt;
      if (ergebnis && !ergebnis.ok) setMeldung((alt) => ({ ...alt, [playerId]: ergebnis.meldung }));
      else setVerhandelt(null);
      await laden();
    } finally {
      setLaeuft(null);
    }
  }
  /** Verhandelt wird am gemeinsamen Tisch; nur ohne ihn (Gegenüber ist ein Mensch) wird der Preis hier in der Zeile genannt. */
  const verhandeln = (playerId: string, angebotId: string) => {
    if (!angebotsTischMoeglich(gameState, { angebotId })) return setVerhandelt(playerId);
    void handle(playerId, async () => {
      oeffneAngebotsTisch({ angebotId });
      return null;
    });
  };
  const angebot = (aktion: string, extra: Record<string, unknown>) => winterPost("/api/transfermarkt/angebote", basis, { aktion, ...extra });
  const abschluss = (aktion: "akzeptieren" | "abbrechen", id: string) => winterPost("/api/transfermarkt/abschluss", basis, { aktion, art: "angebot", id });
  const ruhe = (playerId: string, ruht: boolean) => handle(playerId, () => winterPost("/api/winterpause", basis, { aktion: ruht ? "ruht" : "wach", playerId }));

  const logo = (id: string) => {
    const team = gameState.teams.find((t) => t.teamId === id);
    return team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) : istAuslandKlubId(id) ? auslandLogoUrl(id) : getTeamLogoBrowserUrl(id, null);
  };
  const portrait = (id: string) => {
    const p = spieler(id);
    return p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null;
  };

  const regler = (schluessel: string, wert: number, schritt: number, max: number) => (
    <span className="wp-regler">
      <button type="button" aria-label="weniger" onClick={() => setPreise((alt) => ({ ...alt, [schluessel]: Math.max(0.5, Math.round((wert - schritt) * 10) / 10) }))} disabled={wert <= 0.5}>
        −
      </button>
      <b>{c(wert)}</b>
      <button type="button" aria-label="mehr" onClick={() => setPreise((alt) => ({ ...alt, [schluessel]: Math.min(max, Math.round((wert + schritt) * 10) / 10) }))} disabled={wert >= max}>
        +
      </button>
    </span>
  );

  const feld = (titel: string, unter: string) => (
    <span className="wp-feld">
      <b>{titel}</b>
      <small>{unter}</small>
    </span>
  );

  /** Bedienung der breiten Karte: je Stand die Knöpfe. */
  function bedienung(bahn: WinterBahn): ReactNode {
    const { playerId, stand } = bahn;
    const p = spieler(playerId);
    const gesperrt = laeuft != null;
    const mw = p ? marktwertFuer(gameState, p) : 0;
    const knopf = (text: ReactNode, onClick: () => void, art: "" | "gold" | "leise" = "", aus = false) => (
      <button type="button" className={`wp-knopf${art ? ` is-${art}` : ""}`} onClick={onClick} disabled={gesperrt || aus}>
        {text}
      </button>
    );

    if (stand.typ === "anfrage") {
      const beste = stand.angebote[0]!;
      const ablehnen = () =>
        handle(playerId, async () => {
          let letzte: WinterAntwort | null = null;
          for (const a of stand.angebote) letzte = await angebot("ablehnen", { angebotId: a.id });
          return letzte;
        });
      const annehmen = () =>
        handle(playerId, async () => {
          const antwort = await angebot("annehmen", { angebotId: beste.id });
          if (!antwort.ok) return antwort;
          // Die übrigen sind damit hinfällig; „nicht mehr offen“ ist hier kein Fehler.
          for (const a of stand.angebote.slice(1)) await angebot("ablehnen", { angebotId: a.id });
          return antwort;
        });
      const fordern = (preis: number) =>
        handle(playerId, async () => {
          if (preis <= beste.betrag) return angebot("annehmen", { angebotId: beste.id });
          let letzte: WinterAntwort | null = null;
          for (const a of stand.angebote) letzte = await angebot("gegenfordern", { angebotId: a.id, betrag: preis });
          return letzte;
        });
      const preis = preise[playerId] ?? preisVorschlag(mw, beste.betrag);
      if (woche === 1) {
        return (
          <>
            {feld("Dein Preis", `Marktwert ${c(mw)}`)}
            {regler(playerId, preis, preisSchritt(mw), Math.max(preis, mw * 4))}
            {knopf(`Für ${c(preis)} anbieten`, () => void fordern(preis))}
            {knopf("Absagen", () => void ablehnen(), "leise")}
          </>
        );
      }
      if (verhandelt === playerId) {
        return (
          <>
            {feld("Dein Preis", `geboten ${c(beste.betrag)}`)}
            {regler(playerId, preis, preisSchritt(mw), Math.max(preis, mw * 4))}
            {knopf(`${c(preis)} fordern`, () => void fordern(preis), "gold", preis <= beste.betrag)}
            {knopf("Zurück", () => setVerhandelt(null), "leise")}
          </>
        );
      }
      return (
        <>
          {knopf("Annehmen", () => void annehmen())}
          {/* In Woche 3 antwortet nur noch der Tisch sofort; eine Forderung per Zeile käme zu spät. */}
          {knopf("Verhandeln", () => verhandeln(playerId, beste.id), "gold", woche === 3 && !angebotsTischMoeglich(gameState, { angebotId: beste.id }))}
          {knopf("Absagen", () => void ablehnen(), "leise")}
        </>
      );
    }

    if (stand.typ === "gegenforderung") {
      const a = stand.angebot;
      const forderung = a.gegenBetrag ?? a.betrag;
      const gebot = preise[playerId] ?? gegenVorschlag(a.betrag, forderung);
      const zahlen = () => handle(playerId, () => angebot("gegen_annehmen", { angebotId: a.id }));
      const absagen = () => handle(playerId, () => angebot("gegen_ablehnen", { angebotId: a.id }));
      if (verhandelt === playerId) {
        return (
          <>
            {feld("Dein Gebot", `zuletzt ${c(a.betrag)}`)}
            {regler(playerId, gebot, preisSchritt(forderung), Math.max(gebot, forderung * 1.5))}
            {knopf(`${c(gebot)} bieten`, () => void handle(playerId, () => angebot("nachbessern", { angebotId: a.id, betrag: gebot })), "gold")}
            {knopf("Zurück", () => setVerhandelt(null), "leise")}
          </>
        );
      }
      return (
        <>
          {knopf("Annehmen", () => void zahlen())}
          {knopf("Verhandeln", () => verhandeln(playerId, a.id), "gold", Boolean(a.letztes) || (woche === 3 && !angebotsTischMoeglich(gameState, { angebotId: a.id })))}
          {knopf("Absagen", () => void absagen(), "leise")}
        </>
      );
    }

    if (stand.typ === "gebot") {
      const sicht = p ? marktwertSichtVon(gameState, teamId, p) : { von: 0, bis: 0, exakt: true };
      const gebot = preise[playerId] ?? gebotVorschlag(sicht);
      const kasse = (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) - angebotReserviert(gameState, teamId);
      return (
        <>
          {feld("Dein Gebot", `Marktwert ${marktwertSichtText(sicht)}, ${gebot > kasse ? "dafür reicht die Kasse nicht" : `Kasse danach ${c(kasse - gebot)}`}`)}
          {regler(playerId, gebot, preisSchritt(gebot), Math.max(gebot, sicht.bis * 4))}
          {knopf(`${c(gebot)} bieten`, () => void handle(playerId, () => angebot("anbieten", { playerId, betrag: gebot })), "", gebot > kasse)}
          {knopf("Lieber nicht", () => void ruhe(playerId, true), "leise")}
        </>
      );
    }

    if (stand.typ === "bestaetigen") {
      const k = bahn.art === "kauf" ? konditionen?.[stand.angebot.id] : undefined;
      return (
        <>
          {k?.gehalt != null ? feld(`Gehalt ${c(k.gehalt)} je Saison`, [k.gehaltErsteSaison != null ? `in dieser Saison ${c(k.gehaltErsteSaison)}` : null, k.laufzeit].filter(Boolean).join(", ")) : null}
          {k ? feld(`Ablöse ${c(k.abloese)}`, k.handgeld ? `plus ${c(k.handgeld)} Handgeld` : k.zahlweise) : null}
          {knopf("Unterschreiben", () => void handle(playerId, () => abschluss("akzeptieren", stand.angebot.id)), "gold", bahn.art === "kauf" && konditionen == null)}
          {knopf("Doch nicht", () => void handle(playerId, () => abschluss("abbrechen", stand.angebot.id)), "leise")}
        </>
      );
    }

    if (stand.typ === "gespraech") {
      return (
        <>
          {feld("Noch nicht fest", `Ohne Vertrag mit ${pronomen(p).ihm} kommt ${pronomen(p).er} nicht.`)}
          {knopf("Vertrag anbieten", () => gehe(playerId, "gespraech"), "gold")}
          {knopf("Standardvertrag", () => void handle(playerId, () => angebot("spieler_standard", { angebotId: stand.angebot.id })))}
        </>
      );
    }

    if (stand.typ === "vertrag") {
      const v = vorschau[playerId];
      const zusagen = () =>
        handle(playerId, async () => {
          if (!v?.token) return null;
          const ok = await sageVerlaengerungZu(zusageZiel(playerId), v.token).catch(() => false);
          return { ok, meldung: ok ? "" : `${pronomen(p).Er} unterschreibt das so nicht. Versuch es am Verhandlungstisch.`, daten: {} };
        });
      return (
        <>
          {feld(v?.ok && v.gehalt != null ? `${pronomen(p).Er} fordert ${c(v.gehalt)}` : "Vertrag", `heute ${c(stand.gehalt)} je Saison`)}
          {!spielerTischAktiv(gameState) && (!v || v.ok) ? knopf(v?.gehalt != null ? `${c(v.gehalt)} zusagen` : "Forderung wird geholt", () => void zusagen(), "", !v?.ok || v.gehalt == null) : null}
          {knopf(
            spielerTischAktiv(gameState) ? "An den Tisch" : "Verhandeln",
            () =>
              void handle(playerId, async () => {
                setTisch({ teamId, playerId, playerName: p?.name ?? playerId });
                return null;
              }),
            "gold",
          )}
          {knopf("Abwarten", () => void ruhe(playerId, true), "leise")}
        </>
      );
    }

    if (stand.typ === "ruht") {
      return (
        <>
          {feld(stand.text, "Du kannst es dir noch überlegen.")}
          {knopf("Doch noch ansehen", () => void ruhe(playerId, false), "leise")}
        </>
      );
    }

    if (stand.typ === "wartet") {
      const zurueck = gameState.seasonState.angebote?.find((a) => a.seasonId === gameState.season.id && a.playerId === playerId && a.kaeuferTeamId === teamId && a.status === "offen");
      return (
        <>
          {feld(stand.text, "Die Antwort kommt, wenn du die Woche abschließt.")}
          {zurueck ? knopf("Zurückziehen", () => void handle(playerId, () => angebot("zuruecknehmen", { angebotId: zurueck.id })), "leise") : null}
        </>
      );
    }
    return <span className={`wp-ergebnis is-${stand.ton}`}>{stand.text}</span>;
  }

  const streifen = wochenStreifen("winterpause", woche);
  const spalten = `14.6em ${streifen.map((s) => (s.stand === "jetzt" ? "minmax(0, 2.15fr)" : "minmax(0, 1fr)")).join(" ")}`;
  const bahnen = brett.bahnen;
  const imBrett = new Set(bahnen.map((b) => b.playerId));
  const weitereVertraege = brett.vertragsEnden.filter((id) => woche > 1 || !imBrett.has(id));
  // Anfragen, für die keine Bahn mehr frei ist, liegen wie gewohnt im Transfermarkt.
  const ohnePlatz = brett.anfragen - bahnen.filter((b) => b.art === "verkauf" && (b.stand.typ === "anfrage" || b.stand.typ === "wartet")).length;
  const nachrichten = woche > 1 ? winterNachrichten(gameState, teamId, 3) : [];
  const halbzeit = halbzeitStand(gameState, teamId);
  const alleLiegen = () => setLiegen(new Set([...liegen, ...offen.map((b) => b.playerId), ...offeneSchritte.map((x) => x.playerId)]));

  const karte = (bahn: WinterBahn, nr: WinterWoche) => {
    if (nr !== woche) {
      return (
        <div key={nr} className={`wp-notiz${nr > woche ? " is-kommt" : ""}`}>
          {bahn.wochen[nr]}
        </div>
      );
    }
    const s = bahn.stand;
    const fertigTon = s.typ === "erledigt" ? ` is-${s.ton}` : "";
    return (
      <div key={nr} className={`wp-karte${fertigTon}${liegen.has(bahn.playerId) ? " is-liegt" : ""}`} data-bahn={bahn.playerId}>
        <div className="wp-karte__kopf">
          {bahn.klubIds.slice(0, 2).map((id) => (
            <TeamLink key={id} id={id} als="span" className="durch-link"><OptimizedMediaImage className="wp-logo" src={logo(id)} alt="" fallbackLabel="?" /></TeamLink>
          ))}
          <h3>{s.typ === "erledigt" ? s.titel : bahn.satz}</h3>
        </div>
        <div className="wp-karte__unten">{bedienung(bahn)}</div>
        {meldung[bahn.playerId] ? (
          <p className="wp-meldung" role="alert">
            {meldung[bahn.playerId]}
          </p>
        ) : null}
      </div>
    );
  };

  const kiUebernimmt = async () => {
    setKiLaeuft(true);
    try {
      const antwort = await winterPost("/api/winterpause", basis, { aktion: "ki" });
      await laden();
      if (antwort.ok) await fertig.melde(halt.woche.nr, true);
    } finally {
      setKiLaeuft(false);
    }
  };

  return (
    <>
      <WochenSeite
        kontext={kontext}
        aufgaben={aufgaben}
        leerText={zuHaben ? zuHabenWochenSatz(zh.eintraege.filter((e) => !e.wahl.weg && !e.angebot).length) : null}
        ohneStreifen
        spaltenRaster={zuHaben ? "23em minmax(0, 1fr)" : undefined}
        warteText="Die Klubs verhandeln …"
        beschaeftigt={kiLaeuft}
        fertigHinweis={woche < 3 ? "dann antworten die Klubs" : "dann schließt das Fenster"}
        nichtsTun={{ bild: assistentinPortrait(gameState), satz: NIX[woche] }}
        kiKnopf={{
          onClick: () => void kiUebernimmt(),
          gesperrt: laeuft != null,
          satz: `Sie antwortet auf Anfragen, schließt Einigungen ab${woche < 3 ? ", bietet" : ""} und verlängert, dann endet die Woche. Kleine Anfragen sagt die Assistentin ab, Zurückgestelltes bleibt liegen.`,
        }}
        spalteOben={
          <section className="wp-halbzeit">
            <OptimizedMediaImage className="wp-halbzeit__bild" src={BERGE} alt="" fallbackLabel="" loading="eager" />
            <div className="wp-halbzeit__kopf">
              <h2>Halbzeit</h2>
              {halbzeit.liga ? <small>{halbzeit.liga}</small> : null}
            </div>
            <dl>
              <div>
                <dt>Platz</dt>
                <dd>{halbzeit.platz != null ? `${halbzeit.platz}.` : "–"}</dd>
              </div>
              <div>
                <dt>Punkte</dt>
                <dd>{halbzeit.punkte != null ? String(halbzeit.punkte).replace(".", ",") : "–"}</dd>
              </div>
            </dl>
            <p>Training, Müdigkeit und Spieltagsgeld ruhen in der Pause.</p>
          </section>
        }
        spalte={
          <>
            {weitereVertraege.length ? (
              <section className="wp-vertraege">
                <h2>{woche === 1 ? "Enden auch im Sommer" : "Verträge bis Sommer"}</h2>
                <div>
                  {weitereVertraege.slice(0, 5).map((id) => (
                    <button type="button" key={id} onClick={() => oeffne.spieler(id)}>
                      <OptimizedMediaImage className="wp-vertraege__bild" src={portrait(id)} alt="" fallbackLabel="?" />
                      <span>{spieler(id)?.name}</span>
                    </button>
                  ))}
                </div>
                {weitereVertraege.length > 5 ? <small>und {weitereVertraege.length - 5} weitere</small> : <small>Das hat Zeit bis nach der Saison.</small>}
              </section>
            ) : null}
            {nachrichten.length ? (
              <section className="wp-andere">
                <h2>Bei den anderen</h2>
                <ul>
                  {nachrichten.map((n) => (
                    <li key={n.id}>
                      <TeamLink id={n.teamId} als="span" className="durch-link"><OptimizedMediaImage className="wp-logo is-klein" src={logo(n.teamId)} alt="" fallbackLabel="?" /></TeamLink>
                      <span>
                        {n.titel}
                        <small>{n.text}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        }
      >
        {zuHaben ? <ZuHabenListe props={kontext} stand={zh} /> : null}
        {zuHaben && zh.offen ? (
          <ZuHabenKarte key={zh.offen.item.playerId} props={kontext} stand={zh} eintrag={zh.offen} zurueck="Zurück zum Brett" onGespraech={kontext.verhandlung ? setSpielerTisch : undefined} />
        ) : (
        <div className="wp-brett" data-testid="winterpause-brett" data-woche={woche} style={{ gridTemplateColumns: spalten }}>
          <div className="wp-ecke">
            <h2>Dein Markt</h2>
            <small>
              {brett.anfragen === 1 ? "1 Anfrage" : `${brett.anfragen} Anfragen`}
            </small>
            {ohnePlatz > 0 ? (
              <button type="button" className="wp-kleine" onClick={() => oeffne.ansicht("marketV2")}>
                {ohnePlatz === 1 ? "1 weitere im Transfermarkt" : `${ohnePlatz} weitere im Transfermarkt`}
              </button>
            ) : null}
            {brett.abgesagt.length ? (
              <button type="button" className="wp-kleine" aria-expanded={kleineOffen} onClick={() => setKleineOffen((alt) => !alt)}>
                {brett.abgesagt.length === 1 ? "1 kleine sagt die Assistentin ab" : `${brett.abgesagt.length} kleine sagt die Assistentin ab`}
              </button>
            ) : null}
            {kleineOffen && brett.abgesagt.length ? (
              <ul className="wp-kleine-liste">
                {brett.abgesagt.map((a) => (
                  <li key={a.angebotId}>
                    <TeamLink id={a.klubId} als="span" className="durch-link"><OptimizedMediaImage className="wp-logo is-klein" src={logo(a.klubId)} alt="" fallbackLabel="?" /></TeamLink>
                    <span>
                      <SpielerLink id={a.playerId} als="span">{spieler(a.playerId)?.name}</SpielerLink>
                      <small>
                        {c(a.betrag)} bei Marktwert {c(spieler(a.playerId) ? marktwertFuer(gameState, spieler(a.playerId)!) : 0)}
                      </small>
                    </span>
                    <button type="button" className="wp-knopf is-klein" disabled={laeuft != null} onClick={() => void handle(a.playerId, () => winterPost("/api/winterpause", basis, { aktion: "holen", angebotId: a.angebotId }))}>
                      Zurückholen
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {streifen.map((s) => (
            <div key={s.nr} className={`wp-wochenkopf is-${s.stand}`}>
              <span>
                Woche {s.nr}
                {s.stand === "jetzt" ? " · jetzt" : ""}
              </span>
              <b>{s.titel}</b>
            </div>
          ))}
          {bahnen.map((bahn) => (
            <div className="wp-bahn" key={bahn.playerId}>
              <button type="button" className="wp-figur" onClick={() => oeffne.spieler(bahn.playerId)} title={spieler(bahn.playerId)?.name}>
                <OptimizedMediaImage className="wp-figur__bild" src={portrait(bahn.playerId)} alt="" fallbackLabel="?" loading="eager" />
                <span>
                  <b>{spieler(bahn.playerId)?.name ?? "Unbekannt"}</b>
                  <small>{bahn.kopf}</small>
                </span>
              </button>
              {([1, 2, 3] as const).map((nr) => karte(bahn, nr))}
            </div>
          ))}
          {bahnen.length === 0 ? (
            <div className="wp-ruhig">
              <b>Dieser Winter ist ruhig.</b>
              <span>Niemand fragt nach deinen Leuten, kein Vertrag läuft aus. Du kannst direkt „Fertig“ drücken.</span>
            </div>
          ) : null}
          <div className="wp-fuss">
            <button
              type="button"
              className="wp-knopf is-klein"
              onClick={() => {
                wuenscheMarktReiter("verkauf");
                oeffne.ansicht("marketV2");
              }}
            >
              Noch einen Spieler anbieten
            </button>
            <button type="button" className="wp-knopf is-klein" onClick={() => oeffne.ansicht("marketV2")}>
              Auf jemanden bieten
            </button>
            <button type="button" className="wp-knopf is-klein" onClick={() => oeffne.ansicht("teams")}>
              Alle Verträge ansehen
            </button>
            <small>nur wenn du mehr willst</small>
            {offen.length || offeneSchritte.length ? (
              <button type="button" className="wp-knopf is-klein is-leise is-rechts" onClick={alleLiegen}>
                Offenes erst mal liegen lassen
              </button>
            ) : null}
          </div>
        </div>
        )}
      </WochenSeite>
      {spielerTisch && kontext.verhandlung ? (
        <KlubVerhandlung
          hostProps={kontext.verhandlung.profilHost}
          playerId={spielerTisch}
          weg={kontext.verhandlung.weg}
          onZu={() => {
            setSpielerTisch(null);
            void laden();
          }}
        />
      ) : null}
      {tisch ? (
        <VerlaengerungsTischHost
          subjekt={tisch}
          gameState={gameState}
          saveId={saveId}
          source={source}
          controlMode={buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId]?.controlMode ?? null}
          roomContext={roomContext}
          onSchliessen={() => setTisch(null)}
          onAbgeschlossen={async () => {
            setTisch(null);
            vorschauGeholt.current.clear();
            await laden();
          }}
        />
      ) : null}
    </>
  );
}
