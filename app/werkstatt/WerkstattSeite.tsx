"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { getClassColorToken } from "@/app/foundation/classVisuals";
import { calculateDynamicClassScores } from "@/lib/training/class-progression-config";
import { PERSOENLICHKEITS_WERT_NAME, type PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { fehlendeAngaben, neueFehler, pruefeWerte } from "@/lib/werkstatt/pruefung";
import {
  WERKSTATT_ALTER,
  WERKSTATT_BEREICHE,
  WERKSTATT_GESCHICHTE,
  WERKSTATT_GROESSEN,
  WERKSTATT_POTENZIALE,
  WERKSTATT_TEMPI,
  type WerkstattAktion,
  type WerkstattAttribut,
  type WerkstattBestandAktion,
  type WerkstattBeleg,
  type WerkstattEintrag,
  type WerkstattListen,
  type WerkstattListenSpieler,
  type WerkstattRechnung,
  type WerkstattStart,
  type WerkstattStatus,
  type WerkstattWerte,
  istUngeprueft,
} from "@/lib/werkstatt/typen";

import { HaltKnopf } from "./HaltKnopf";
import { BESTAND_FILTER_LEER, BestandListe, filtereBestand, type BestandFilter } from "./BestandListe";
import { SchluesselDialog, TextEinfuegen } from "./DirektTeile";
import { EigenesBild, NameFeld } from "./EigeneTeile";
import { LueckenAnsicht } from "./LueckenAnsicht";
import { PersoenlichkeitsNetz } from "./PersoenlichkeitsNetz";
import "./werkstatt.css";

type Daten = { darfAendern: boolean; listen: WerkstattListen; eintraege: WerkstattEintrag[]; abgelehnt: Array<{ id: string; fehler: string[] }>; offenImSpiel?: number };
type Reiter = "text" | "kurz" | "prompt";
/** Was an den Server geht. Den Namen ändern nur selbst angelegte Figuren. */
type Paket = { werte?: WerkstattWerte; name?: string };

/** Antworten, während der Server neu startet (Update). */
const NEUSTART = [502, 503, 504];
class ServerWeg extends Error {
  constructor() {
    super("der Server antwortet nicht");
  }
}
/** Ein angefangenes Freischalten übersteht einen Neustart: gut eine Minute lang noch einmal versuchen. */
async function mitAnlauf<T>(anfrage: () => Promise<T>): Promise<T> {
  for (const warte of [3, 6, 10, 20, 30]) {
    try {
      return await anfrage();
    } catch (grund) {
      // `fetch` wirft TypeError, wenn die Verbindung weg ist.
      if (!(grund instanceof ServerWeg || grund instanceof TypeError)) throw grund;
      await new Promise((weiter) => setTimeout(weiter, warte * 1000));
    }
  }
  return anfrage();
}

const ATTR_NAME: Record<WerkstattAttribut, [string, string]> = {
  power: ["Power", "Schlagkraft"], health: ["Health", "Robustheit"], stamina: ["Stamina", "Ausdauer"],
  speed: ["Speed", "Tempo"], dexterity: ["Dexterity", "Geschick"],
  intelligence: ["Intelligence", "Denken"], awareness: ["Awareness", "Wachheit"], determination: ["Determination", "Fokus"],
  will: ["Will", "Willenskraft"], charisma: ["Charisma", "Ausstrahlung"], spirit: ["Spirit", "Teamgeist"], torment: ["Torment", "Härte"],
};
const STUFEN_NAME: Record<string, string> = { bund: "Bund", freund: "Freund", bekannter: "Bekannter", reibung: "Reibung", rivale: "Rivale", erzfeind: "Erzfeind" };
const BEREICH_FARBE = { power: "red", speed: "green", mental: "blue", social: "yellow" } as const;
/** Im Blindtest am schlechtesten getroffen: Abstand zum heutigen Spielwert im Schnitt. */
const GENAU: Partial<Record<WerkstattAttribut, number>> = { stamina: 12, speed: 13, charisma: 15, spirit: 12 };
const STATUS_TEXT: Record<WerkstattStatus, [string, string]> = {
  zur_pruefung: ["ungeprüft", "gold"],
  geprueft: ["geprüft", "green"],
  zurueckgestellt: ["zurückgestellt", "red"],
};
const statusText = (e: WerkstattEintrag): [string, string] =>
  istUngeprueft(e) ? ["ungeprüft", "gold"] : e.freigabe && e.status === "geprueft" ? ["freigeschaltet", "blue"] : e.status === "geprueft" ? ["noch nicht freigeschaltet", "gold"] : STATUS_TEXT[e.status];

/** Spieler, die schon im Spiel sind, haben Spielkennungen; Vorschläge und eigene Figuren nie. */
const istSpielerId = (id: string) => /^player-\d+-/.test(id);
const attributeGleich = (a: WerkstattWerte, b: WerkstattWerte) => (Object.keys(a.attributes) as WerkstattAttribut[]).every((k) => a.attributes[k] === b.attributes[k]);
const istAchse = (feld: string): feld is PersoenlichkeitsWert => feld in PERSOENLICHKEITS_WERT_NAME;
/** Die Klasse folgt den Werten; wer schon im Spiel ist, behält seine, bis ein Wert geändert wird. */
/** Anführungszeichen in einem Zitat, das selbst in Anführungszeichen steht. */
/** Tauscht eine gute oder schlechte Seite an ihrem Platz, ohne `hin` fällt sie weg. */
const tausche = (liste: string[], weg: string, hin: string) =>
  liste.includes(weg) ? liste.filter((x) => x !== hin).flatMap((x) => (x !== weg ? [x] : hin ? [hin] : [])) : liste;
const istSeite = (feld: string): feld is "traitsPositive" | "traitsNegative" => feld === "traitsPositive" || feld === "traitsNegative";
const innen = (t: string) => t.replaceAll("„", "‚").replaceAll("“", "‘");
const klasseVon = (e: WerkstattEintrag, w: WerkstattWerte) => (e.bestand && attributeGleich(e.vorschlag, w) ? e.bestand.klasse : klasseAusWerten(w, e.bestand?.klasse));

const zahl = (x: number, nach = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: nach, maximumFractionDigits: nach });
const klassenFarbe = (name: string) => `var(--ww-${getClassColorToken(name) ?? "ink"})`;

function Chip({ farbe, children }: { farbe: string; children: ReactNode }) {
  return <span className={`ww-chip ww-c-${farbe}`}>{children}</span>;
}

function Bild({ eintrag, gross }: { eintrag: WerkstattEintrag; gross?: boolean }) {
  const klasse = gross ? "ww-gross" : "ww-pic";
  const url = gross ? eintrag.bildUrl : (eintrag.bildKleinUrl ?? eintrag.bildUrl);
  if (url) return <span className={klasse} style={{ backgroundImage: `url(${url})` }} />;
  return <span className={klasse}>{gross ? "Bild fehlt" : eintrag.name.slice(0, 1) || "?"}</span>;
}

/** Marke auf der Reglerbahn; die Verschiebung gleicht den Rand des Reglerknopfs aus. */
function Strich({ wert, titel, klasse }: { wert: number; titel: string; klasse?: string }) {
  const anteil = (wert - 1) / 98;
  return <i className={klasse} style={{ left: `calc(${anteil * 100}% + ${8 - anteil * 16}px)` }} title={titel} />;
}

/** Entfernbare Einträge plus Auswahl „+ hinzufügen“; höchstens drei. */
function Marken({
  titel, werte, namen, art, onZeig, onChange,
}: {
  titel: string; werte: string[]; namen: (w: string) => string; art: "gut" | "schl" | "un";
  onZeig: (w: string | null) => void; onChange: (neu: string[]) => void;
}) {
  return (
    <>
      {werte.map((w) => (
        <button
          key={w}
          type="button"
          className={`ww-t ${art === "gut" ? "gut" : art === "schl" ? "schl" : ""}`}
          title={`${titel}: ${namen(w)} entfernen`}
          onMouseEnter={() => onZeig(w)}
          onMouseLeave={() => onZeig(null)}
          onFocus={() => onZeig(w)}
          onBlur={() => onZeig(null)}
          onClick={() => onChange(werte.filter((x) => x !== w))}
        >
          {namen(w)}
        </button>
      ))}
    </>
  );
}

function Dazu({ werte, alle, namen, titel, onChange }: { werte: string[]; alle: string[]; namen: (w: string) => string; titel: string; onChange: (neu: string[]) => void }) {
  if (werte.length >= 3) return null;
  return (
    <select aria-label={`${titel} hinzufügen`} className="ww-dazu" value="" onChange={(e) => e.target.value && onChange([...werte, e.target.value])}>
      <option value="">+ hinzufügen</option>
      {alle.filter((x) => !werte.includes(x)).map((x) => (
        <option key={x} value={x}>{namen(x)}</option>
      ))}
    </select>
  );
}

export function WerkstattSeite() {
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [aktId, setAktId] = useState<string | null>(null);
  const [lokal, setLokal] = useState<Record<string, WerkstattWerte>>({});
  const [namen, setNamen] = useState<Record<string, string>>({});
  /** Figuren, deren Freischaltung gerade läuft; mehrere gleichzeitig sind erlaubt. */
  const [laufend, setLaufend] = useState<ReadonlySet<string>>(new Set());
  const laufendRef = useRef(new Set<string>());
  const [loeschFrage, setLoeschFrage] = useState<string | null>(null);
  const [rechnungen, setRechnungen] = useState<Record<string, WerkstattRechnung>>({});
  const [reiter, setReiter] = useState<Reiter>("text");
  const [seite, setSeite] = useState<"pruefen" | "alle" | "fehlt">("pruefen");
  const [nurUngeprueft, setNurUngeprueft] = useState(false);
  const [spielerListe, setSpielerListe] = useState<WerkstattListenSpieler[] | null>(null);
  const [filter, setFilter] = useState<BestandFilter>(BESTAND_FILTER_LEER);
  const [originale, setOriginale] = useState(true);
  const [bestandReiter, setBestandReiter] = useState<"kurz" | "text">("kurz");
  const [bestandId, setBestandId] = useState<string | null>(null);
  const [bestand, setBestand] = useState<Record<string, WerkstattEintrag>>({});
  const [zeig, setZeig] = useState<{ feld: string; wert?: string } | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);
  const [dialog, setDialog] = useState<"text" | "schluessel" | null>(null);
  const laufRef = useRef<HTMLDivElement | null>(null);
  const offen = useRef(new Map<string, { paket: Paket; timer: ReturnType<typeof setTimeout> }>());
  const rechenNr = useRef(0);

  const laden = useCallback(async () => {
    try {
      const res = await fetch("/api/werkstatt", { cache: "no-store" });
      const json = (await res.json()) as Daten & { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? String(res.status));
      setDaten(json);
      setAktId((alt) => alt ?? (json.eintraege.find((e) => e.status === "zur_pruefung") ?? json.eintraege[0])?.id ?? null);
    } catch (grund) {
      setFehler(grund instanceof Error ? grund.message : "laden_fehlgeschlagen");
    }
  }, []);
  // Merken, damit das Spielmenü den Weg hierher wieder zeigt (`FoundationSidebar`).
  useEffect(() => {
    try {
      window.localStorage.setItem("oly:werkstatt", "1");
    } catch {}
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);

  // „Alle Spieler“: die Liste einmal holen, jeden Spieler erst beim Anklicken. Ansehen schreibt nichts.
  useEffect(() => {
    if (seite !== "alle" || spielerListe) return;
    void (async () => {
      try {
        const res = await fetch("/api/werkstatt/bestand", { cache: "no-store" });
        const json = (await res.json()) as { ok: boolean; spieler?: WerkstattListenSpieler[]; originale?: boolean };
        if (!res.ok || !json.spieler) throw new Error();
        setOriginale(json.originale ?? true);
        setSpielerListe(json.spieler);
        setBestandId((alt) => alt || (filtereBestand(json.spieler!, filter)[0]?.id ?? null));
      } catch {
        setMeldung("Die Spielerliste konnte nicht geladen werden.");
        setSpielerListe([]);
      }
    })();
  }, [seite, spielerListe, filter]);
  useEffect(() => {
    if (!bestandId || !istSpielerId(bestandId) || bestand[bestandId]) return;
    void (async () => {
      try {
        const res = await fetch(`/api/werkstatt/bestand/${bestandId}`, { cache: "no-store" });
        const json = (await res.json()) as { ok: boolean; eintrag?: WerkstattEintrag };
        if (!res.ok || !json.eintrag) throw new Error();
        setBestand((b) => ({ ...b, [bestandId]: json.eintrag! }));
      } catch {
        setMeldung("Der Spieler konnte nicht geladen werden.");
      }
    })();
  }, [bestandId, bestand]);

  // In „Alle Spieler“ stehen neue Figuren mit ihrer Werkstatt-Kennung: sie öffnen denselben Eintrag wie in der Warteschlange.
  const gewaehlt = seite === "alle" ? bestandId : aktId;
  const akt = !gewaehlt ? null : seite === "alle" && istSpielerId(gewaehlt) ? (bestand[gewaehlt] ?? null) : (daten?.eintraege.find((e) => e.id === gewaehlt) ?? null);
  const werte = akt ? (lokal[akt.id] ?? akt.werte) : null;
  const darf = daten?.darfAendern ?? false;
  const eigen = Boolean(akt?.eigen);
  const eigenerName = akt ? (namen[akt.id] ?? akt.name) : "";

  // Marktwert und Gehalt: nach jeder Änderung neu aus der Spielformel, veraltete Antworten zählen nicht.
  const rechenbar = Boolean(werte?.race);
  const rechenSchluessel = akt && werte ? `${akt.id}:${JSON.stringify(werte)}` : "";
  useEffect(() => {
    if (!akt || !werte || !rechenbar) return;
    const nr = ++rechenNr.current;
    const id = akt.id;
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/werkstatt/rechne", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(akt.bestand ? { werte, playerId: id } : { werte }) });
        const json = (await res.json()) as { ok: boolean; rechnung?: WerkstattRechnung };
        if (nr === rechenNr.current && json.ok && json.rechnung) setRechnungen((r) => ({ ...r, [id]: json.rechnung! }));
      } catch {
        /* Die Anzeige behält die letzte Rechnung; die nächste Änderung rechnet neu. */
      }
    }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rechenSchluessel]);

  const ersetze = useCallback((eintrag: WerkstattEintrag) => {
    if (eintrag.bestand) {
      setBestand((b) => ({ ...b, [eintrag.id]: eintrag }));
      const w = eintrag.werte;
      const stand: WerkstattListenSpieler["stand"] = eintrag.freigabe && !eintrag.freigabe.veraltet ? "freigeschaltet" : eintrag.freigabe || eintrag.geaendert ? "geaendert" : "";
      setSpielerListe((l) => l?.map((s) => (s.id === eintrag.id ? { ...s, rasse: w.race, groesse: w.height, klasse: klasseVon(eintrag, w), stand, pruefen: eintrag.pruefen?.length ?? 0 } : s)) ?? l);
      return;
    }
    setDaten((d) => (d ? { ...d, eintraege: d.eintraege.map((e) => (e.id === eintrag.id ? eintrag : e)) } : d));
  }, []);

  const senden = useCallback(async (id: string, aktion: WerkstattAktion | WerkstattBestandAktion, paket: Paket = {}, keepalive = false) => {
    const res = await fetch(istSpielerId(id) ? `/api/werkstatt/bestand/${id}` : "/api/werkstatt/pruefung", {
      method: "POST",
      keepalive,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, aktion, ...paket }),
    });
    if (NEUSTART.includes(res.status)) throw new ServerWeg();
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; eintrag?: WerkstattEintrag; fehler?: string[]; message?: string };
    if (!res.ok || !json.eintrag) throw new Error(json.fehler?.join(", ") ?? json.message ?? "Nicht gespeichert");
    ersetze(json.eintrag);
    return json.eintrag;
  }, [ersetze]);

  const verwerfeGeplantes = useCallback((id: string) => {
    const g = offen.current.get(id);
    if (g) clearTimeout(g.timer);
    offen.current.delete(id);
  }, []);

  // Beim Verlassen der Seite noch nicht gespeicherte Regler-Änderungen nachschicken.
  useEffect(() => {
    const warteschlange = offen.current;
    const nachschicken = () => {
      for (const [id, g] of warteschlange) {
        clearTimeout(g.timer);
        void senden(id, "speichern", g.paket, true).catch(() => {});
      }
      warteschlange.clear();
    };
    window.addEventListener("pagehide", nachschicken);
    return () => {
      window.removeEventListener("pagehide", nachschicken);
      nachschicken();
    };
  }, [senden]);

  const plane = (id: string, paket: Paket) => {
    verwerfeGeplantes(id);
    const timer = setTimeout(() => {
      offen.current.delete(id);
      senden(id, "speichern", paket).catch((g: Error) => setMeldung(g.message));
    }, 600);
    offen.current.set(id, { paket, timer });
  };

  const aendern = (teil: Partial<WerkstattWerte>) => {
    // Während die Figur freigeschaltet wird, zählt kein Regler: sonst wäre sie gleich wieder „geändert“.
    if (!akt || !werte || !daten || laufendRef.current.has(akt.id)) return;
    const id = akt.id;
    const neu = { ...werte, ...teil };
    setLokal((l) => ({ ...l, [id]: neu }));
    setMeldung(null);
    if (!darf) return;
    const gueltig = !(akt.bestand ? neueFehler(akt.vorschlag, neu, daten.listen) : pruefeWerte(neu, daten.listen, { entwurf: eigen })).length;
    // Eigene Figur: ein Widerspruch bei den Werten hält den Namen nicht mit auf.
    if (eigen) plane(id, { name: eigenerName, werte: gueltig ? neu : undefined });
    else if (gueltig) plane(id, { werte: neu });
    else verwerfeGeplantes(id);
  };

  const benennen = (name: string) => {
    if (!akt || !werte || !daten || !darf) return;
    setNamen((n) => ({ ...n, [akt.id]: name }));
    setMeldung(null);
    plane(akt.id, { name, werte: pruefeWerte(werte, daten.listen, { entwurf: true }).length ? undefined : werte });
  };

  const neueFigur = async () => {
    try {
      const res = await fetch("/api/werkstatt/eigene", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as { eintrag?: WerkstattEintrag; message?: string };
      const eintrag = json.eintrag;
      if (!res.ok || !eintrag) throw new Error(json.message ?? "Nicht angelegt");
      setDaten((d) => (d ? { ...d, eintraege: d.eintraege.some((e) => e.id === eintrag.id) ? d.eintraege : [eintrag, ...d.eintraege] } : d));
      setAktId(eintrag.id);
      setZeig(null);
      setMeldung(null);
      setLoeschFrage(null);
    } catch (grund) {
      setMeldung(grund instanceof Error ? grund.message : "Nicht angelegt");
    }
  };

  const loeschen = async (id: string) => {
    verwerfeGeplantes(id);
    try {
      const res = await fetch(`/api/werkstatt/eigene/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Nicht gelöscht");
      setLoeschFrage(null);
      setSpielerListe(null);
      if (bestandId === id) setBestandId(null);
      setDaten((d) => (d ? { ...d, eintraege: d.eintraege.filter((e) => e.id !== id) } : d));
      setAktId(daten?.eintraege.find((e) => e.id !== id)?.id ?? null);
    } catch (grund) {
      setMeldung(grund instanceof Error ? grund.message : "Nicht gelöscht");
    }
  };

  /** Wirft mit dem Grund im Klartext, wenn der Server ablehnt. */
  const sendeFreigabe = async (id: string, art: "freischalten" | "zuruecknehmen") => {
    const res = await fetch("/api/werkstatt/freigabe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, aktion: art }) });
    if (NEUSTART.includes(res.status)) throw new ServerWeg();
    const json = (await res.json().catch(() => ({}))) as { eintrag?: WerkstattEintrag; fehler?: string[]; message?: string };
    if (!res.ok || !json.eintrag) throw new Error(json.fehler?.join(", ") ?? json.message ?? "Nicht freigeschaltet");
    ersetze(json.eintrag);
    // „Alle Spieler“ zählt die freigeschalteten Figuren mit: beim nächsten Ansehen neu holen.
    setSpielerListe(null);
  };

  const zuruecknehmen = async () => {
    if (!akt) return;
    try {
      await sendeFreigabe(akt.id, "zuruecknehmen");
      setMeldung(`${akt.name || "Die Figur"} kommt in kein neues Spiel mehr.`);
    } catch (grund) {
      setMeldung(grund instanceof Error ? grund.message : "Nicht zurückgenommen");
    }
  };

  const originaleHochladen = async (datei: File) => {
    try {
      const res = await fetch("/api/werkstatt/originale", { method: "POST", headers: { "content-type": "application/json" }, body: await datei.text() });
      const json = (await res.json().catch(() => ({}))) as { anzahl?: number; fehler?: string[]; message?: string };
      if (!res.ok || json.anzahl === undefined) return json.fehler?.join(", ") ?? json.message ?? "Nicht gespeichert";
      setOriginale(true);
      // Die schon geholten Spieler kennen ihren Text noch nicht.
      setBestand({});
      return `${json.anzahl} Texte gespeichert`;
    } catch {
      return "Nicht gespeichert";
    }
  };

  const bestandAktion = async (a: "freischalten" | "original" | "passt", neu = werte) => {
    if (!akt || !neu) return;
    const id = akt.id;
    // Beim Durcharbeiten der offenen Spieler geht es nach der Entscheidung gleich mit dem nächsten weiter.
    const reihe = filter.nurPruefen && akt.pruefen?.length ? filtereBestand(spielerListe ?? [], filter) : [];
    const stelle = reihe.findIndex((s) => s.id === id);
    const danach = a === "original" || stelle < 0 ? undefined : (reihe[stelle + 1] ?? reihe[stelle - 1])?.id;
    verwerfeGeplantes(id);
    setLoeschFrage(null);
    try {
      const eintrag = await senden(id, a, a === "original" ? {} : { werte: neu });
      setLokal((l) => {
        const rest = { ...l };
        delete rest[id];
        return rest;
      });
      if (danach) setBestandId(danach);
      if (a === "passt") return setMeldung(eintrag.geaendert ? `${akt.name} ist ab dem nächsten neuen Spiel so dabei.` : `${akt.name} ist abgesegnet.`);
      setMeldung(a === "original" || !eintrag.freigabe ? `${akt.name} ist wieder im Original.` : `${akt.name} ist ab dem nächsten neuen Spiel so dabei.`);
    } catch (grund) {
      setMeldung(grund instanceof Error ? grund.message : "Nicht gespeichert");
    }
  };

  /** Chris' Entscheidung über die offenen Punkte. Was er am Regler schon selbst verstellt hat, bleibt bei „Passt“ stehen. */
  const entscheide = (wahl: "passt" | "aendern" | "bisher") => {
    if (!akt?.pruefen || !werte) return;
    const neu = { ...werte, attributes: { ...werte.attributes }, persoenlichkeit: { ...werte.persoenlichkeit } };
    for (const v of akt.pruefen) {
      const ziel = wahl === "bisher" ? v.heute : v.vorschlag;
      if (istAchse(v.feld)) {
        // Ohne Festlegung rechnet das Spiel die Achse wieder wie vorher.
        if (wahl === "bisher") delete neu.persoenlichkeit[v.feld];
      } else if (istSeite(v.feld)) {
        neu[v.feld] = wahl === "bisher" ? [...akt.vorschlag[v.feld]] : tausche(neu[v.feld], String(v.heute), String(v.vorschlag));
      } else if (v.feld === "gender") {
        if (wahl === "bisher" || neu.gender === v.heute) neu.gender = String(ziel);
      } else if (wahl === "bisher" || neu.attributes[v.feld] === v.heute) neu.attributes[v.feld] = Number(ziel);
    }
    if (wahl !== "aendern") return void bestandAktion("passt", neu);
    aendern(neu);
    setMeldung("Stell die Werte ein, wie du sie willst, und klick dann auf „Freischalten“.");
  };

  const waehle = (id: string) => {
    setBestandId(id || null);
    setZeig(null);
    setMeldung(null);
    setLoeschFrage(null);
  };

  /** „Vorhandene Spieler prüfen“ ist dieselbe Liste wie „Alle Spieler“, nur auf die offenen gefiltert. */
  const oeffneBestand = (nurPruefen: boolean) => {
    const neu = { ...BESTAND_FILTER_LEER, nurPruefen };
    if (seite !== "alle" || filter.nurPruefen !== nurPruefen) setFilter(neu);
    setSeite("alle");
    // Wartet keiner, bleibt die Ansicht leer und zeigt den Weg zu den neuen Figuren.
    waehle(nurPruefen && spielerListe ? (filtereBestand(spielerListe, neu)[0]?.id ?? "") : (bestandId ?? ""));
  };

  const naechster = (vonId: string) => {
    if (!daten) return;
    const i = daten.eintraege.findIndex((e) => e.id === vonId);
    const reihe = [...daten.eintraege.slice(i + 1), ...daten.eintraege.slice(0, i)];
    const frei = reihe.filter((e) => !laufendRef.current.has(e.id));
    const n = frei.find(istUngeprueft) ?? (nurUngeprueft ? undefined : frei.find((e) => !e.freigabe && e.status !== "zurueckgestellt"));
    if (!n) return false;
    setAktId(n.id);
    setZeig(null);
    setLoeschFrage(null);
    nachObenRef.current = true;
    return true;
  };

  /** Nach dem Freischalten steht die nächste Figur oben da: alle Rollkästen zurück, die Warteschlange zeigt sie. */
  const nachObenRef = useRef(false);
  useEffect(() => {
    if (!nachObenRef.current) return;
    nachObenRef.current = false;
    document.querySelectorAll(".oly-werkstatt, .oly-werkstatt :is(.ww-mitte, .ww-links, .ww-haupt, .ww-rechts, .ww-lauf)").forEach((e) => (e.scrollTop = 0));
    document.querySelector('.oly-werkstatt .ww-q[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [aktId]);

  // Tastatur (Chris, 29.12.): Pfeile wechseln die Figur, Bild auf/ab rollt die Mitte, Pos1/Ende geht an Anfang und Ende.
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || seite === "fehlt") return;
      const ziel = e.target instanceof HTMLElement ? e.target : null;
      if (ziel?.closest("input, textarea, select, [contenteditable=true]") || document.querySelector('.oly-werkstatt [role="dialog"]')) return;
      // Im angeklickten Textkasten rollen die Tasten wie gewohnt den Text.
      if (ziel?.closest(".ww-lauf")) return;
      if (e.key === "PageDown" || e.key === "PageUp") {
        const kasten = [".ww-haupt", ".ww-haupt .ww-lauf"]
          .map((s) => document.querySelector<HTMLElement>(`.oly-werkstatt ${s}`))
          .concat(document.querySelector<HTMLElement>(".oly-werkstatt"))
          .find((k) => k && k.scrollHeight > k.clientHeight + 1 && getComputedStyle(k).overflowY !== "visible");
        if (!kasten) return;
        e.preventDefault();
        kasten.scrollBy({ top: (e.key === "PageDown" ? 0.85 : -0.85) * kasten.clientHeight });
        return;
      }
      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      const liste =
        seite === "alle"
          ? filtereBestand(spielerListe ?? [], filter)
          : (daten?.eintraege ?? []).filter((x) => !nurUngeprueft || istUngeprueft(x));
      if (!liste.length) return;
      e.preventDefault();
      const i = liste.findIndex((x) => x.id === (seite === "alle" ? bestandId : aktId));
      const n =
        e.key === "Home" ? 0
        : e.key === "End" || (i < 0 && e.key === "ArrowUp") ? liste.length - 1
        : Math.max(0, Math.min(liste.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
      // Der Fokus soll nicht auf der alten Zeile liegen bleiben, sonst wählt Enter sie wieder.
      if (ziel?.classList.contains("ww-q")) ziel.blur();
      if (seite === "alle") waehle(liste[n]!.id);
      else {
        setAktId(liste[n]!.id);
        setZeig(null);
        setMeldung(null);
        setLoeschFrage(null);
        document.querySelectorAll(".oly-werkstatt .ww-queue .ww-q")[n]?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  const aktion = async (a: WerkstattAktion) => {
    if (!akt || !werte) return;
    const id = akt.id;
    const name = (eigen ? eigenerName.trim() : akt.name) || "Die Figur";
    verwerfeGeplantes(id);
    try {
      await senden(id, a, a === "zuruecksetzen" ? {} : eigen ? { name: eigenerName, werte } : { werte });
      const ohne = <T,>(l: Record<string, T>) => {
        const rest = { ...l };
        delete rest[id];
        return rest;
      };
      setLokal(ohne);
      setNamen(ohne);
      if (a === "zurueckstellen") {
        setMeldung(`${name} ist zurückgestellt.`);
        if (!eigen) naechster(id);
      }
    } catch (grund) {
      setMeldung(grund instanceof Error ? grund.message : "Nicht gespeichert");
    }
  };

  /**
   * Ein Klick (Chris, 29.12.): speichern, als geprüft setzen und freischalten. Die nächste Figur steht sofort da,
   * das Speichern läuft im Hintergrund weiter; die Warteschlange zeigt, was noch läuft.
   */
  const freischalten = async () => {
    if (!akt || !werte || laufendRef.current.has(akt.id)) return;
    const id = akt.id;
    const name = (eigen ? eigenerName.trim() : akt.name) || "Die Figur";
    const offen = eigen ? [...(eigenerName.trim() ? [] : ["Name"]), ...fehlendeAngaben(werte)] : [];
    if (offen.length) {
      setMeldung(`Noch nicht freigeschaltet, es fehlt: ${offen.join(", ")}`);
      return;
    }
    const ohneBild = akt.bildUrl ? "" : " Das Bild fehlt noch.";
    const paket = eigen ? { name: eigenerName, werte } : { werte };
    const merke = () => setLaufend(new Set(laufendRef.current));
    verwerfeGeplantes(id);
    laufendRef.current.add(id);
    merke();
    naechster(id);
    setMeldung(`${name} wird freigeschaltet …`);
    try {
      await mitAnlauf(() => senden(id, "geprueft", paket));
      const ohne = <T,>(l: Record<string, T>) => {
        const rest = { ...l };
        delete rest[id];
        return rest;
      };
      setLokal(ohne);
      setNamen(ohne);
      await mitAnlauf(() => sendeFreigabe(id, "freischalten"));
      setMeldung(`${name} ist freigeschaltet und ab dem nächsten neuen Spiel dabei.${ohneBild}`);
    } catch (grund) {
      setMeldung(`${name} ist nicht freigeschaltet: ${grund instanceof Error ? grund.message : "keine Antwort vom Server"}`);
    } finally {
      laufendRef.current.delete(id);
      merke();
    }
  };

  const beleg: WerkstattBeleg | null = useMemo(() => {
    if (!akt || !zeig) return null;
    const vorschlaege = (akt.pruefen ?? []).map((v) => ({ feld: v.feld, wert: v.vorschlag, zitat: v.zitat, grund: v.grund }));
    const belege: WerkstattBeleg[] = [...akt.belege, ...akt.persoenlichkeitGrund, ...vorschlaege];
    return belege.find((b) => b.feld === zeig.feld && (zeig.wert === undefined || String(b.wert) === zeig.wert)) ?? null;
  }, [akt, zeig]);

  useEffect(() => {
    const kasten = laufRef.current;
    const marke = kasten?.querySelector("mark");
    if (kasten && marke) kasten.scrollTop += marke.getBoundingClientRect().top - kasten.getBoundingClientRect().top - 80;
  }, [beleg, reiter, bestandReiter]);

  if (fehler) return <main className="oly-werkstatt ww-leer">Die Werkstatt konnte nicht geladen werden ({fehler}). <a href="/foundation">Zurück zum Spiel</a></main>;
  if (!daten) return <main className="oly-werkstatt ww-leer">Werkstatt wird geladen …</main>;

  const unser = (a: WerkstattAttribut) => akt?.vorschlagWerte[a] ?? akt?.vorschlag.attributes[a] ?? 0;
  const vonChris = (a: WerkstattAttribut) => akt?.belege.some((b) => b.feld === a && b.vonChris);
  const geschaetzt = (a: WerkstattAttribut) => akt?.belege.find((b) => b.feld === a && b.annahme);
  const offenImSpiel = spielerListe ? spielerListe.filter((s) => s.pruefen).length : (daten.offenImSpiel ?? 0);
  const offeneZahl = daten.eintraege.filter(istUngeprueft).length;
  const L = daten.listen;
  const imSpiel = akt?.bestand ?? null;
  const warnung = !werte ? [] : akt?.bestand ? neueFehler(akt.vorschlag, werte, L) : pruefeWerte(werte, L, { entwurf: eigen });
  const klasse = akt && werte ? klasseVon(akt, werte) : "";
  const anders = Boolean(akt && werte && JSON.stringify(werte) !== JSON.stringify(akt.vorschlag));
  // Freischalten steht an, solange das, was neue Spiele bekommen, nicht zu den Werten auf dem Schirm passt.
  const freiOffen = !akt || !werte ? false : akt.freigabe ? akt.freigabe.veraltet || JSON.stringify(werte) !== JSON.stringify(akt.werte) : anders;
  const [aktStatus, aktFarbe]: [string, string] = !akt
    ? ["", ""]
    : !imSpiel
      ? statusText(akt)
      : freiOffen
        ? ["geändert, noch nicht freigeschaltet", "gold"]
        : akt.freigabe
          ? ["für neue Spiele geändert", "blue"]
          : ["im Spiel, unverändert", "green"];
  // Alte Spieler haben vereinzelt Angaben außerhalb der Listen; die bleiben wählbar statt still umzuspringen.
  const fremd = (wert: string, liste: string[]) => (wert && !liste.includes(wert) ? <option value={wert}>{wert}</option> : null);
  // Eigene Figur: was bis zum Freischalten noch fehlt.
  const fehlt = akt?.eigen && werte ? [...(eigenerName.trim() ? [] : ["Name"]), ...fehlendeAngaben(werte)] : [];
  const schonFrei = Boolean(akt?.freigabe && !akt.freigabe.veraltet && akt.status === "geprueft" && !lokal[akt.id] && (namen[akt.id] ?? akt.name) === akt.name);
  const rechnung = akt ? rechnungen[akt.id] : undefined;
  // Eigene Figur ohne Ausgangstext hat keinen Text-Reiter; ohne Bild steht der Prompt vorn.
  const sicht: Reiter = akt?.eigen && !akt.originalText && reiter === "text" ? (akt.bildUrl ? "kurz" : "prompt") : reiter;
  const zeigeGeaendert = akt && werte && !eigen ? JSON.stringify(werte) !== JSON.stringify(akt.vorschlag) : false;
  const neuKnopf = darf ? (
    <button type="button" className="ww-neu" onClick={() => void neueFigur()}>+ Neue Figur</button>
  ) : null;

  return (
    <main className="oly-werkstatt">
      <header className="ww-kopfzeile">
        <h1>Spieler-Werkstatt</h1>
        <button type="button" className={`ww-tab${seite === "pruefen" ? "" : " ww-tab-aus"}`} aria-pressed={seite === "pruefen"} onClick={() => setSeite("pruefen")}>Neue Figuren{offeneZahl ? ` · ${offeneZahl} ungeprüft` : ""}</button>
        <button type="button" className={`ww-tab${seite === "alle" && filter.nurPruefen ? "" : " ww-tab-aus"}`} aria-pressed={seite === "alle" && filter.nurPruefen} onClick={() => oeffneBestand(true)}>Vorhandene Spieler prüfen {offenImSpiel}</button>
        <button type="button" className={`ww-tab${seite === "alle" && !filter.nurPruefen ? "" : " ww-tab-aus"}`} aria-pressed={seite === "alle" && !filter.nurPruefen} onClick={() => oeffneBestand(false)}>Alle Spieler</button>
        <button type="button" className={`ww-tab${seite === "fehlt" ? "" : " ww-tab-aus"}`} aria-pressed={seite === "fehlt"} onClick={() => setSeite("fehlt")}>Was fehlt uns?</button>
        <a className="ww-zurueck" href="/foundation">Zurück zum Spiel</a>
        <p>{!darf ? "Ins Spiel kommt eine Figur erst mit dem Freischalten. Ändern und freischalten kann nur Chris." : seite === "alle" ? "Änderungen an Spielern gelten erst mit „Freischalten“, und nur in neuen Spielen." : "Ins Spiel kommt eine Figur erst mit „Freischalten“, und nur in neue Spiele."}</p>
      </header>

      {seite === "fehlt" ? (
        <LueckenAnsicht onFigur={(id) => { setAktId(id); setSeite("pruefen"); }} />
      ) : seite === "pruefen" && (!akt || !werte) ? (
        <div className="ww-leer">Noch keine neuen Figuren. {neuKnopf} {darf ? <button type="button" onClick={() => setDialog("text")}>Aus Text einfügen</button> : null}</div>
      ) : (
        <div className="ww-pruef">
          {seite === "alle" ? (
            <BestandListe spieler={spielerListe} rassen={L.rassen} filter={filter} aktId={bestandId} onFilter={setFilter} onWahl={waehle} originaleFehlen={darf && !originale} onOriginale={originaleHochladen} />
          ) : akt ? (
          <nav className="ww-box ww-queue" aria-label="Warteschlange">
            <h2>Warteschlange</h2>
            {neuKnopf}
            <div className="ww-neben-knoepfe ww-sicht" role="group" aria-label="Figuren filtern">
              <button type="button" aria-pressed={!nurUngeprueft} onClick={() => setNurUngeprueft(false)}>Alle {daten.eintraege.length}</button>
              <button type="button" aria-pressed={nurUngeprueft} title="Noch nicht freigeschaltet oder seitdem geändert" onClick={() => setNurUngeprueft(true)}>Ungeprüft {offeneZahl}</button>
            </div>
            {darf ? (
              <div className="ww-neben-knoepfe">
                <button type="button" onClick={() => setDialog("text")}>Aus Text einfügen</button>
                <button type="button" onClick={() => setDialog("schluessel")}>Schlüssel</button>
              </div>
            ) : null}
            {daten.eintraege.filter((e) => !nurUngeprueft || istUngeprueft(e)).map((e) => {
              const w = lokal[e.id] ?? e.werte;
              const [status, farbe] = laufend.has(e.id) ? ["wird freigeschaltet …", "gold"] : statusText(e);
              return (
                <button key={e.id} type="button" className={`ww-q${istUngeprueft(e) ? " ww-q-offen" : ""}`} aria-current={e.id === akt.id} onClick={() => { setAktId(e.id); setZeig(null); setMeldung(null); setLoeschFrage(null); }}>
                  <Bild eintrag={e} />
                  <span>
                    <b>{(namen[e.id] ?? e.name) || "Neue Figur"}</b>
                    <small style={{ color: klassenFarbe(klasseAusWerten(w)) }}>{klasseAusWerten(w)}</small> <small>{w.race}</small>
                    <br />
                    <Chip farbe={farbe}>{status}</Chip>
                    {e.unsicher.length && istUngeprueft(e) ? <> <span className="ww-chip ww-c-gold" title={e.unsicher.join("\n")}>{e.unsicher.length} unsicher</span></> : null}
                    {e.bildUrl ? null : <> <Chip farbe="red">Bild fehlt</Chip></>}
                  </span>
                </button>
              );
            })}
            {daten.abgelehnt.map((a) => (
              <p key={a.id} className="ww-abgelehnt" title={a.fehler.join("\n")}>{a.id}: nicht angenommen ({a.fehler[0]})</p>
            ))}
          </nav>
          ) : null}

          {!akt || !werte ? (
            <div className="ww-leer">
              {meldung ?? (seite === "alle" && spielerListe && !bestandId ? (
                filter.nurPruefen && offenImSpiel === 0 ? (
                  <>Kein vorhandener Spieler wartet auf Prüfung. Deine neu angelegten Figuren stehen unter <button type="button" onClick={() => setSeite("pruefen")}>Neue Figuren</button></>
                ) : "Kein Spieler gewählt."
              ) : "Wird geladen …")}
            </div>
          ) : (
          <>
          <section className="ww-box ww-mitte">
            <div className="ww-links">
              {akt.eigen ? <EigenesBild key={akt.id} eintrag={akt} darf={darf} onEintrag={ersetze} onMeldung={setMeldung} /> : <Bild eintrag={akt} gross />}
              <PersoenlichkeitsNetz eigen={eigen || Boolean(imSpiel && akt.von !== "Ramona")} klasse={klasse} werte={werte} gruende={akt.persoenlichkeitGrund} onChange={(persoenlichkeit) => aendern({ persoenlichkeit })} onZeig={(achse) => setZeig(achse ? { feld: achse } : null)} />
            </div>
            <div className="ww-titel">
              {akt.eigen ? <NameFeld key={akt.id} eintrag={akt} name={eigenerName} gesperrt={!darf} onChange={benennen} /> : <h2>{akt.name}</h2>}
              {akt.nameRamona ? <div className="ww-hiess">hieß bei {akt.von} „{innen(akt.nameRamona)}“ <span>({akt.nameGrund})</span></div> : null}
              <div className="ww-marken">
                <Chip farbe={aktFarbe}>{aktStatus}</Chip>{" "}
                <Chip farbe={akt.bildUrl ? "green" : "red"}>{akt.bildUrl ? "Bild vorhanden" : "Bild fehlt"}</Chip>
                {akt.eigen ? <> <Chip farbe="blue">{akt.eigen.direkt ? "direkt abgelegt" : "selbst angelegt"}</Chip></> : null}
                {zeigeGeaendert ? <> <Chip farbe="blue">geändert</Chip></> : null}
              </div>
            </div>
            <div className="ww-haupt">
              {akt.unsicher.length ? (
                <div className="ww-ueb ww-frage" data-testid="werkstatt-unsicher">
                  <div className="ww-abgeleitet" title="Das steht so nicht klar im Text. Bitte vor dem Freischalten kurz ansehen.">Unsicher ({akt.unsicher.length})</div>
                  {akt.unsicher.map((u) => <div key={u}>{u}</div>)}
                </div>
              ) : null}
              {imSpiel && akt.pruefen?.length ? (
                <div className="ww-ueb ww-frage" data-testid="werkstatt-pruefpunkte">
                  <div className="ww-abgeleitet">Bitte ansehen: Passt das zur Geschichte?</div>
                  {akt.pruefen.map((v) => {
                    const achse = istAchse(v.feld);
                    const name = v.feld === "gender" ? "Geschlecht" : v.feld === "traitsPositive" ? "Gute Seite" : v.feld === "traitsNegative" ? "Schlechte Seite" : istAchse(v.feld) ? PERSOENLICHKEITS_WERT_NAME[v.feld] : ATTR_NAME[v.feld][0];
                    const zeige = (x: number | string) => (v.feld === "gender" ? (L.geschlecht[x] ?? x) : istSeite(v.feld) ? (x ? (L.guteTraits[x] ?? L.schlechteTraits[x] ?? x) : "weglassen") : x);
                    return (
                      <div key={`${v.feld} ${v.heute}`} className="ww-vorschlag" onMouseEnter={() => setZeig({ feld: v.feld, wert: String(v.vorschlag) })} onMouseLeave={() => setZeig(null)}>
                        <b>{name}</b>: {achse ? "vorher" : "heute"} {zeige(v.heute)}, {achse ? "nach dem Text" : "Vorschlag"} <b>{zeige(v.vorschlag)}</b> <i>{v.zitat ? `„${innen(v.zitat)}“` : v.grund}</i>
                      </div>
                    );
                  })}
                  {darf ? (
                    <div className="ww-entscheid">
                      <button type="button" className="ww-ja" disabled={warnung.length > 0} title="Nimmt die Vorschläge an. Sie gelten ab dem nächsten neuen Spiel." onClick={() => entscheide("passt")}>Passt</button>
                      <button type="button" title="Stellt die Regler auf den Vorschlag. Danach selbst anpassen und unten rechts freischalten." onClick={() => entscheide("aendern")}>Ändern</button>
                      <button type="button" disabled={warnung.length > 0} title="Lehnt die Vorschläge ab. Der Spieler behält die Werte von vorher." onClick={() => entscheide("bisher")}>So lassen wie bisher</button>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className={`ww-felder${eigen || imSpiel ? " ww-felder-eigen" : ""}`}>
                <div className="ww-klasse" title="Die Klasse wird nicht vergeben. Sie ergibt sich aus den zwölf Werten, wie im Spiel.">
                  <span>{imSpiel && attributeGleich(akt.vorschlag, werte) ? "Klasse im Spiel" : "Klasse, errechnet"}</span>
                  <output style={{ color: klassenFarbe(klasse) }}>{klasse}</output>
                </div>
                <label>Rasse
                  <select value={werte.race} onChange={(e) => aendern({ race: e.target.value })}>
                    {werte.race ? null : <option value="">wählen …</option>}
                    {fremd(werte.race, L.rassen)}
                    {L.rassen.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </label>
                {eigen || imSpiel ? (
                  <label>Geschlecht
                    <select value={werte.gender} onChange={(e) => aendern({ gender: e.target.value })}>
                      {werte.gender ? null : <option value="">wählen …</option>}
                      {fremd(werte.gender, Object.keys(L.geschlecht))}
                      {Object.entries(L.geschlecht).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                    </select>
                  </label>
                ) : null}
                <label>Gesinnung
                  <select value={werte.alignment} onChange={(e) => aendern({ alignment: e.target.value })}>
                    {werte.alignment ? null : <option value="">wählen …</option>}
                    {fremd(werte.alignment, Object.keys(L.gesinnung))}
                    {Object.entries(L.gesinnung).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                </label>
                <label>Größe, etwa wie
                  <select value={werte.height} onChange={(e) => aendern({ height: Number(e.target.value) })}>
                    {werte.height ? null : <option value={0}>nicht angegeben</option>}
                    {WERKSTATT_GROESSEN.map((n, i) => <option key={n} value={i + 1}>{i + 1} · {n}</option>)}
                  </select>
                </label>
              </div>
              <div className="ww-reihe">
                <span className="ww-lab">Unterklassen</span>
                <Marken titel="Unterklasse" art="un" werte={werte.subclasses} namen={(w) => w} onZeig={(w) => setZeig(w ? { feld: "subclass", wert: w } : null)} onChange={(subclasses) => aendern({ subclasses })} />
                <Dazu titel="Unterklasse" werte={werte.subclasses} alle={L.unterklassen} namen={(w) => w} onChange={(subclasses) => aendern({ subclasses })} />
              </div>
              <div className="ww-reihe">
                <span className="ww-lab">Gute Seiten</span>
                <Marken titel="Gute Eigenschaft" art="gut" werte={werte.traitsPositive} namen={(w) => L.guteTraits[w] ?? w} onZeig={(w) => setZeig(w ? { feld: "trait", wert: w } : null)} onChange={(traitsPositive) => aendern({ traitsPositive })} />
                <Dazu titel="Gute Eigenschaft" werte={werte.traitsPositive} alle={Object.keys(L.guteTraits)} namen={(w) => L.guteTraits[w] ?? w} onChange={(traitsPositive) => aendern({ traitsPositive })} />
              </div>
              <div className="ww-reihe">
                <span className="ww-lab">Schlechte Seiten</span>
                <Marken titel="Schlechte Eigenschaft" art="schl" werte={werte.traitsNegative} namen={(w) => L.schlechteTraits[w] ?? w} onZeig={(w) => setZeig(w ? { feld: "trait", wert: w } : null)} onChange={(traitsNegative) => aendern({ traitsNegative })} />
                <Dazu titel="Schlechte Eigenschaft" werte={werte.traitsNegative} alle={Object.keys(L.schlechteTraits)} namen={(w) => L.schlechteTraits[w] ?? w} onChange={(traitsNegative) => aendern({ traitsNegative })} />
              </div>
              {akt.vergleich.length ? (
                <div className="ww-ueb">
                  <div>
                    Ähnlich wie {akt.vergleich.map((v, i) => <span key={v.id}>{i ? ", " : ""}<b title={v.grund}>{v.name}</b></span>)}.
                    <i> Ihr Schnitt ist der blaue Strich an den Reglern.</i>
                  </div>
                </div>
              ) : null}
              {akt.beziehungen.length ? (
                <div className="ww-ueb">
                  {akt.beziehungen.map((x) => {
                    const ziel = x.zu?.startsWith("neu:") ? daten.eintraege.find((e) => e.id === x.zu!.slice(4)) : undefined;
                    return (
                      <div key={x.name}>
                        {ziel ? <button type="button" className="ww-bezug" onClick={() => (seite === "alle" ? waehle(ziel.id) : setAktId(ziel.id))}>{ziel.name}</button> : <b>{x.name}</b>}
                        <i> ({STUFEN_NAME[x.stufe] ?? x.stufe}{ziel && !ziel.freigabe ? ", noch nicht freigeschaltet" : ""})</i> {x.anlass}
                      </div>
                    );
                  })}
                </div>
              ) : null}
              {akt.wunsch ? (
                <div className="ww-ueb">
                  <div>
                    <b>Wunsch zum Start:</b> {[akt.wunsch.alter ? `Alter ${akt.wunsch.alter}` : null, akt.wunsch.potenzial ? `Potenzial ${akt.wunsch.potenzial}` : null, akt.wunsch.entwicklung ? `Entwicklung ${akt.wunsch.entwicklung}` : null].filter(Boolean).join(", ")}.
                    {akt.wunsch.grund ? <> {akt.wunsch.grund}.</> : null}
                  </div>
                  <i>Steht unten bei „Start im neuen Spiel“ vorbelegt.</i>
                </div>
              ) : null}
              <StartFelder start={werte.start ?? {}} gesperrt={!darf} onChange={(start) => aendern({ start })} />
              {akt.neuEingespielt ? <div className="ww-ueb ww-frage">Der Vorschlag wurde nach deiner Prüfung neu eingespielt. Deine Änderungen sind noch drauf.</div> : null}
              {akt.uebersetzt.length || akt.abgeleitet.length ? (
                <div className="ww-ueb">
                  {akt.abgeleitet.length ? <div className="ww-abgeleitet">Von uns abgeleitet, weil {akt.von} es nicht angegeben hat: {akt.abgeleitet.join(", ")}</div> : null}
                  {akt.uebersetzt.length ? (
                    <div className="ww-tabelle">
                      <i>{akt.von} schrieb</i>
                      <i>bei uns</i>
                      {akt.uebersetzt.map((u) => (
                        <Fragment key={u.ramona}>
                          <span title={u.grund || undefined}>{u.ramona}</span>
                          <b title={u.grund || undefined}>{u.spiel}</b>
                        </Fragment>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {(akt.eigen && !akt.bildPrompt && !akt.originalText) || imSpiel ? (
                <div className="ww-text">
                  {imSpiel && akt.originalText ? (
                    <Reiter reiter={[["kurz", "Geschichte im Spiel"], ["text", "Ramonas Text"]]} an={bestandReiter} onWahl={setBestandReiter} />
                  ) : null}
                  <div className="ww-lauf" ref={laufRef} tabIndex={0}>
                    {imSpiel && akt.originalText && bestandReiter === "text" ? (
                      <Markiert text={akt.originalText} zitat={beleg?.zitat} />
                    ) : (
                      <Lore key={akt.id} werte={werte} original={imSpiel ? akt.vorschlag : undefined} gesperrt={!darf} onChange={aendern} />
                    )}
                  </div>
                </div>
              ) : (
              <div className="ww-text">
                <Reiter reiter={[...(akt.eigen && !akt.originalText ? [] : [["text", akt.von === "Ramona" ? "Ramonas Text" : `Text von ${akt.von}`] as const]), ["kurz", "Geschichte im Spiel"] as const, ["prompt", "Prompt fürs Bild"] as const]} an={sicht} onWahl={setReiter}>
                  {sicht === "prompt" && akt.bildPrompt ? (
                    <button type="button" className="ww-kopie" onClick={() => void navigator.clipboard.writeText(akt.bildPrompt).then(() => { setKopiert(true); setTimeout(() => setKopiert(false), 1500); })}>{kopiert ? "Kopiert" : "Kopieren"}</button>
                  ) : null}
                  {sicht === "text" && beleg ? <span className="ww-beleg">{beleg.annahme && !beleg.zitat ? `Steht so nicht im Text, Annahme: ${beleg.grund ?? ""}` : (beleg.grund ?? "")}</span> : null}
                </Reiter>
                <div className="ww-lauf" ref={laufRef} tabIndex={0}>
                  {sicht === "prompt" ? (
                    <>
                      {akt.ort ? <div className="ww-ort"><i>Ort im Bild:</i> <b>{akt.ort.ort}</b>. {akt.ort.grund}</div> : null}
                      {akt.bildPrompt || "Noch kein Prompt."}
                    </>
                  ) : sicht === "kurz" ? (
                    <Lore key={akt.id} werte={werte} gesperrt={!darf} onChange={aendern}>
                      <b>Freunde und Feinde</b>
                      {akt.beziehungen.length
                        ? akt.beziehungen.map((x) => <div key={x.name}>{x.name}: {x.stufe}. {x.anlass}</div>)
                        : <div>{akt.von} nennt keinen anderen Spieler beim Namen, deshalb startet die Figur ohne.</div>}
                    </Lore>
                  ) : (
                    <Markiert text={akt.originalText} zitat={beleg?.zitat} />
                  )}
                </div>
              </div>
              )}
            </div>
          </section>

          <section className="ww-box ww-rechts">
            {WERKSTATT_BEREICHE.map((b) => {
              const ohneHaerte = b.attribute.filter((a) => a !== "torment");
              const mittel = ohneHaerte.reduce((s, a) => s + werte.attributes[a], 0) / ohneHaerte.length;
              return (
                <div key={b.id} className="ww-ber" style={{ "--ww-f": `var(--ww-${BEREICH_FARBE[b.id]})` } as CSSProperties}>
                  <h3><b>{b.name}</b><span>Stufe {Math.min(5, Math.max(1, Math.ceil(mittel / 20)))} von 5</span></h3>
                  {b.attribute.map((a) => {
                    const wert = werte.attributes[a];
                    const setze = (n: number) => aendern({ attributes: { ...werte.attributes, [a]: Math.min(99, Math.max(1, n)) } });
                    return (
                      <div key={a} className={`ww-w${zeig?.feld === a ? " ww-akt" : ""}`} onMouseEnter={() => setZeig({ feld: a })} onMouseLeave={() => setZeig(null)} onFocus={() => setZeig({ feld: a })}>
                        <span className="ww-name">
                          {ATTR_NAME[a][0]} <small>{ATTR_NAME[a][1]}</small>
                          {eigen || imSpiel ? null : vonChris(a) ? <em title={`Von Chris eingestellt, unser Vorschlag war ${unser(a)}`}>von Chris</em> : geschaetzt(a) ? <em title={geschaetzt(a)!.grund}>geschätzt</em> : GENAU[a] ? <em title={`Bitte genau ansehen: Hier lag die Übersetzung im Test im Schnitt ${GENAU[a]} Punkte daneben`}>prüfen</em> : null}
                        </span>
                        <span className="ww-sl">
                          <input type="range" min={1} max={99} value={wert} aria-label={ATTR_NAME[a][0]} style={{ "--ww-v": `${((wert - 1) / 98) * 100}%` } as CSSProperties} onChange={(e) => setze(Number(e.target.value))} />
                          {akt.vergleichSchnitt[a] !== undefined ? <Strich wert={akt.vergleichSchnitt[a]!} klasse="ww-vergleich" titel={`Schnitt der ähnlichen Spieler: ${akt.vergleichSchnitt[a]}`} /> : null}
                          {!eigen && wert !== unser(a) ? <Strich wert={unser(a)} titel={`${imSpiel ? "Im Original" : "Unser Vorschlag"}: ${unser(a)}`} /> : null}
                        </span>
                        <HaltKnopf label={`${ATTR_NAME[a][0]} weniger`} onSchritt={() => setze(wert - 1)}>−</HaltKnopf>
                        <output>{wert}</output>
                        <HaltKnopf label={`${ATTR_NAME[a][0]} mehr`} onSchritt={() => setze(wert + 1)}>+</HaltKnopf>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {imSpiel ? <p className="ww-legende">{anders ? "Weißer Strich: der Wert im Original." : "So steht der Spieler heute im Spiel."}</p> : null}
            {eigen || imSpiel ? null : <p className="ww-legende" title="Blauer Strich: Schnitt der ähnlichen Spieler. Weißer Strich: der Vorschlag, wenn du davon abweichst. prüfen: hier liegt die Übersetzung am ehesten daneben. geschätzt: dazu steht nichts im Text.">Blauer Strich: ähnliche Spieler. Weißer Strich: Vorschlag. <em>prüfen</em> und <em>geschätzt</em>: Maus darauf.</p>}
            <p className="ww-klassenzeile">
              {imSpiel && klasse !== klasseAusWerten(werte)
                ? `Heute im Spiel: ${klasse}. Aus den Werten käme ${klasseAusWerten(werte)}; das gilt erst, wenn du einen Wert änderst.`
                : `Klasse aus den Werten: ${klasseAusWerten(werte)}, danach käme ${calculateDynamicClassScores({ ...werte.attributes })[1]?.className}.`}
            </p>
            <div className="ww-geld" data-rechnet={rechnung ? "1" : "0"}>
              <div>
                <small>Marktwert</small>
                <b>{rechnung ? `${zahl(rechnung.marktwert)} C` : "…"}</b>
                <small>{rechnung ? `Platz ${rechnung.rangMarktwert.toLocaleString("de-DE")} von ${rechnung.vonSpielern.toLocaleString("de-DE")}` : rechenbar ? "" : "Erst die Rasse wählen"}</small>
              </div>
              <div title={rechnung?.forderung != null ? `Forderung: ${zahl(rechnung.forderung)} C. Unterschrieben wird im Spiel meist deutlich darunter.` : undefined}>
                <small>Gehalt je Saison</small>
                <b>{rechnung ? `${zahl(rechnung.gehalt)} C` : "…"}</b>
                <small>üblicher Vertrag</small>
              </div>
              <div>
                <small>Beste Disziplinen</small>
                {rechnung?.besteDisziplinen.map((d) => (
                  <span key={d.name} className="ww-disz"><span>{d.name}</span><strong>{Math.round(d.wert)}</strong></span>
                ))}
              </div>
            </div>
            <p className="ww-neben">
              {rechnung && !imSpiel ? `${rechnung.andereSpieler.verschoben.toLocaleString("de-DE")} andere Spieler verschieben sich, jeder um höchstens ${zahl(rechnung.andereSpieler.groessteAenderung, 2)} C.` : ""}
            </p>
            <div className="ww-warn" role="status">
              {warnung.length ? `Nicht gespeichert: ${warnung.join(" · ")}` : meldung ? meldung : fehlt.length && akt.status === "zur_pruefung" ? `Noch offen fürs Freischalten: ${fehlt.join(", ")}` : ""}
            </div>
            {imSpiel ? (
              <div className="ww-fuss">
                {loeschFrage === akt.id ? (
                  <>
                    <button type="button" className="ww-weg" onClick={() => void bestandAktion("original")}>Wirklich zurückholen</button>
                    <button type="button" onClick={() => setLoeschFrage(null)}>Behalten</button>
                  </>
                ) : (
                  <button type="button" disabled={!darf || !(anders || akt.geaendert || akt.freigabe || akt.abgehakt)} title="Verwirft alle Änderungen an diesem Spieler. Spiele, die sie schon haben, behalten sie." onClick={() => setLoeschFrage(akt.id)}>Original zurückholen</button>
                )}
                <button type="button" className="ww-ja" disabled={!darf || warnung.length > 0 || !freiOffen} title="Ab dem nächsten neuen Spiel so dabei. Laufende Spiele bleiben unverändert." onClick={() => void bestandAktion("freischalten")}>
                  {akt.freigabe ? (freiOffen ? "Änderungen freischalten" : "Freigeschaltet") : "Freischalten"}
                </button>
              </div>
            ) : (
            <div className="ww-fuss">
              {!eigen ? (
                <button type="button" disabled={!darf || !(zeigeGeaendert || akt.geaendert)} onClick={() => void aktion("zuruecksetzen")}>Zurücksetzen</button>
              ) : loeschFrage === akt.id ? (
                <>
                  <button type="button" className="ww-weg" onClick={() => void loeschen(akt.id)}>Wirklich löschen</button>
                  <button type="button" onClick={() => setLoeschFrage(null)}>Behalten</button>
                </>
              ) : (
                <button type="button" disabled={!darf} onClick={() => setLoeschFrage(akt.id)}>Löschen</button>
              )}
              {akt.status === "zur_pruefung" ? (
                <button type="button" disabled={!darf || warnung.length > 0} onClick={() => void aktion("zurueckstellen")}>Zurückstellen</button>
              ) : (
                <button type="button" disabled={!darf || warnung.length > 0} onClick={() => void aktion("oeffnen")}>Wieder zur Prüfung</button>
              )}
              {akt.freigabe ? (
                <button type="button" disabled={!darf} title="Neue Spiele beginnen ohne die Figur. Spiele, die sie schon haben, behalten sie." onClick={() => void zuruecknehmen()}>Zurücknehmen</button>
              ) : null}
              <button type="button" className="ww-ja" disabled={!darf || warnung.length > 0 || schonFrei || laufend.has(akt.id)} title={darf ? "Ab dem nächsten neuen Spiel dabei. Laufende Spiele bleiben unverändert." : "Nur Chris"} onClick={() => void freischalten()}>
                {laufend.has(akt.id) ? "Wird freigeschaltet …" : schonFrei ? "Ist freigeschaltet" : akt.freigabe ? "Änderungen freischalten" : "Freischalten"}
              </button>
            </div>
            )}
          </section>
          </>
          )}
        </div>
      )}
      {dialog === "schluessel" ? <SchluesselDialog onZu={() => setDialog(null)} /> : null}
      {dialog === "text" ? (
        <TextEinfuegen
          onZu={() => setDialog(null)}
          onFertig={(id, text) => {
            setDialog(null);
            const ohne = <T,>(l: Record<string, T>) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== id));
            setLokal(ohne);
            setNamen(ohne);
            setSeite("pruefen");
            void laden().then(() => {
              setAktId(id);
              setMeldung(text);
            });
          }}
        />
      ) : null}
    </main>
  );
}

/** Alter, Talent und Entwicklungstempo im neuen Spiel; „würfelt das Spiel“ ist der Normalfall. */
function StartFelder({ start, gesperrt, onChange }: { start: WerkstattStart; gesperrt: boolean; onChange: (start: WerkstattStart) => void }) {
  const setze = <K extends keyof WerkstattStart>(k: K, v: WerkstattStart[K] | undefined) => {
    const neu = { ...start, [k]: v };
    if (v === undefined) delete neu[k];
    onChange(neu);
  };
  const alter = Array.from({ length: WERKSTATT_ALTER.max - WERKSTATT_ALTER.min + 1 }, (_, i) => WERKSTATT_ALTER.min + i);
  return (
    <fieldset className="ww-start" disabled={gesperrt}>
      <legend>Start im neuen Spiel</legend>
      <label>Alter
        <select value={start.alter ?? ""} onChange={(e) => setze("alter", e.target.value ? Number(e.target.value) : undefined)}>
          <option value="">würfelt das Spiel</option>
          {alter.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </label>
      <label>Potenzial
        <select value={start.potenzial ?? ""} onChange={(e) => setze("potenzial", (e.target.value || undefined) as WerkstattStart["potenzial"])}>
          <option value="">würfelt das Spiel</option>
          {WERKSTATT_POTENZIALE.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label>Entwicklung
        <select value={start.entwicklung ?? ""} onChange={(e) => setze("entwicklung", (e.target.value || undefined) as WerkstattStart["entwicklung"])}>
          <option value="">würfelt das Spiel</option>
          {Object.entries(WERKSTATT_TEMPI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
    </fieldset>
  );
}

/** Geschichte für die Spielerakte und die Zeile für die Zeitung, bei Vorschlägen und eigenen Figuren gleich. */
function Lore({ werte, original, gesperrt, onChange, children }: { werte: WerkstattWerte; original?: WerkstattWerte; gesperrt: boolean; onChange: (teil: Partial<WerkstattWerte>) => void; children?: ReactNode }) {
  // Vorhandene Spieler haben teils längere Geschichten als neue Figuren; sie bleiben, wie sie sind.
  const max = Math.max(WERKSTATT_GESCHICHTE.max, original?.kurztext.length ?? 0);
  const zeileMax = Math.max(WERKSTATT_GESCHICHTE.zeileMax, original?.kurzzeile.length ?? 0);
  return (
    <div className="ww-lore">
      <label htmlFor="ww-geschichte">Geschichte in der Spielerakte <span>{werte.kurztext.length} Zeichen{original ? "" : `, ${WERKSTATT_GESCHICHTE.min} bis ${WERKSTATT_GESCHICHTE.max}`}</span></label>
      <textarea id="ww-geschichte" rows={original ? 9 : 6} maxLength={max} readOnly={gesperrt} value={werte.kurztext} placeholder="Wer ist die Figur, woher kommt sie, was treibt sie an?" onChange={(e) => onChange({ kurztext: e.target.value })} />
      <label htmlFor="ww-zeile">Eine Zeile für die Zeitung <span>{werte.kurzzeile.length} von {zeileMax} Zeichen</span></label>
      <input id="ww-zeile" maxLength={zeileMax} readOnly={gesperrt} value={werte.kurzzeile} onChange={(e) => onChange({ kurzzeile: e.target.value })} />
      {children}
    </div>
  );
}

/** Der Ausgangstext mit der hervorgehobenen Textstelle, aus der der Wert stammt. */
/** Reiterzeile über dem Text, für neue Figuren und für Spieler im Bestand dieselbe. */
function Reiter<T extends string>({ reiter, an, onWahl, children }: { reiter: ReadonlyArray<readonly [T, string]>; an: T; onWahl: (id: T) => void; children?: ReactNode }) {
  return (
    <div className="ww-reiter" role="tablist">
      {reiter.map(([id, name]) => (
        <button key={id} type="button" role="tab" aria-selected={an === id} className={an === id ? "ww-an" : ""} onClick={() => onWahl(id)}>{name}</button>
      ))}
      {children}
    </div>
  );
}

function Markiert({ text, zitat }: { text: string; zitat?: string }) {
  const i = zitat ? text.toLowerCase().indexOf(zitat.toLowerCase()) : -1;
  if (!zitat || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + zitat.length)}</mark>
      {text.slice(i + zitat.length)}
    </>
  );
}
