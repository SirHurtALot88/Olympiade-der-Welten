"use client";

/**
 * DAS GESPRAECH (Lebendige Welt Schritt 5b, Vorlage „gespraech-harbinger“): der Brief S91 als eigene Seite ueber dem Spiel. Links wer
 * fragt, in der Mitte die Antworten mit ihren Folgen, rechts worum es geht. Gebucht wird ueber denselben Weg wie jeder Brief.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import SpielerTisch from "@/app/foundation/spieler-tisch/SpielerTisch";
import GrossesPortraet from "@/app/foundation/spielerprofil/GrossesPortraet";

import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { istBezahlbar } from "@/lib/ereignisse/anwenden";
import { aktuellerSpieltag, istOffen } from "@/lib/ereignisse/buch";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import { pronomen } from "@/lib/text/pronomen";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { readFoundationRoomContextFromLocation } from "@/lib/room/foundation-room-context-client";

import AufschubKnopf, { versprechenAusGespraech } from "./AufschubKnopf";
import { FOLGEN_VORAB_ZEIGEN, folgeVorab, haeltUndZieht, soTicktEr, steckbrief, type Zug } from "./gespraech-modell";
import "@/components/foundation/broadcast/broadcast.css";
import "./gespraech.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

const bildVon = (p: Player | null | undefined) => (p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null);

function Balken({ titel, zuege, ton, g }: { titel: string; zuege: Zug[]; ton: "gut" | "schlecht"; g: (satz: string) => string }) {
  if (!zuege.length) return null;
  return (
    <section className="gz-block">
      <h3>{g(titel)}</h3>
      {zuege.map((z) => (
        <div key={z.id} className="gz-zug">
          <span>{g(z.satz)}</span>
          <span className={`gz-balken gz-${ton}`} aria-label={["", "etwas", "spürbar", "stark"][z.staerke]}>
            {[1, 2, 3].map((i) => (
              <i key={i} className={i <= z.staerke ? "gz-an" : ""} />
            ))}
          </span>
        </div>
      ))}
    </section>
  );
}

export default function GespraechFenster({
  eintrag,
  gameState,
  spieler,
  team,
  wappen,
  schreibgeschuetzt,
  onAntwort,
  onClose,
}: {
  eintrag: EreignisEintrag;
  gameState: GameState;
  spieler: Player;
  team: Team | null;
  wappen: string | null;
  schreibgeschuetzt: boolean;
  onAntwort: (eintragId: string, optionId: string) => unknown;
  onClose: () => void;
}) {
  const offen = istOffen(eintrag);
  const [wahl, setWahl] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [amTisch, setAmTisch] = useState(false);
  const kontext = useFoundationStateOptional();

  useEffect(() => {
    // Der Tisch liegt darueber und hat seine eigenen Tasten.
    if (amTisch) return;
    const taste = (e: KeyboardEvent) => {
      // Die Seite liegt ueber allem: keine Taste darf darunter „Weiter“ oder das Postfach bedienen.
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onClose, amTisch]);
  useZuBeiTeamseite(onClose);

  if (typeof document === "undefined") return null;

  const vergleich = gameState.players.find((p) => p.id === eintrag.beschwerde?.vergleichId) ?? null;
  const kachel = (label: string) => eintrag.kacheln?.find((k) => k.label === label)?.wert.split(" und ") ?? [];
  const platz = kachel("Platz im Kader");
  const einsaetze = kachel("Einsätze");
  const gehalt = kachel("Gehalt");
  const grund = eintrag.beschwerde?.grund;
  const zeilen = [
    { p: spieler, i: 0 },
    { p: vergleich, i: 1 },
  ];
  const { haelt, zieht } = haeltUndZieht(gameState, eintrag);
  const art = soTicktEr(spieler);
  const optionen = (eintrag.optionen ?? []).filter((o) => o.id !== "lassen");
  const gewaehlt = optionen.find((o) => o.id === wahl) ?? null;
  const spieltag = aktuellerSpieltag(gameState);
  const bisSpieltag = eintrag.fristSpieltage == null ? null : eintrag.spieltag + eintrag.fristSpieltage;
  const gegeben = eintrag.optionen?.find((o) => o.id === eintrag.antwort?.optionId);
  const bild = bildVon(spieler);
  // Anrede aus derselben Quelle wie am Tisch. Die Saetze des Managers bleiben, wie sie sind.
  const geschlecht = pronomen(spieler).key;
  const g = (satz: string) => inGeschlecht(satz, geschlecht);
  // Nach der Einigung steht rechts das neue Gehalt.
  const neuesGehalt = eintrag.antwort?.wirkung.find((f) => f.art === "gehalt");
  const gehaltVon = (i: number) => (i === 0 && neuesGehalt?.art === "gehalt" ? `${neuesGehalt.neu.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C` : gehalt[i]);
  // „Gehalt verhandeln“ geht an den Tisch statt sofort zu buchen.
  const verhandelbar = spielerTischAktiv(gameState) && Boolean(kontext);
  const zusageId = versprechenAusGespraech(gameState, eintrag);

  async function sende() {
    if (!gewaehlt) return;
    if (gewaehlt.id === "gehalt" && verhandelbar) return setAmTisch(true);
    setLaeuft(true);
    setFehler(false);
    const ergebnis = (await onAntwort(eintrag.id, gewaehlt.id)) as { ok?: boolean } | undefined;
    if (ergebnis && ergebnis.ok === false) setFehler(true);
    setLaeuft(false);
  }

  return createPortal(
    <div className="bc gz" role="dialog" aria-modal="true" aria-label={eintrag.titel} data-testid="gespraech">
      <header className="gz-kopf">
        <TeamLink id={team?.teamId} als="span" className="durch-link"><OptimizedMediaImage src={wappen} alt={team?.name ?? ""} className="gz-wappen" fallback={<span />} /></TeamLink>
        <div>
          <small>Vor Spieltag {spieltag}</small>
          <h2>{eintrag.titel}</h2>
        </div>
        <div className="gz-spaeter">
          <button type="button" onClick={onClose} data-testid="gespraech-schliessen">
            {offen ? "Später" : "Fertig"}
          </button>
          {offen && bisSpieltag != null ? <small>{g(`Er wartet bis Spieltag ${bisSpieltag}`)}</small> : null}
        </div>
      </header>

      <aside className="gz-wer">
        <div className="gz-portraet">
          <SpielerLink id={spieler.id} als="span" className="durch-link"><GrossesPortraet className="gz-gross" ersatzKlasse="gz-gross gz-ersatz" url={bild} name={spieler.name} testId="gespraech-portraet" /></SpielerLink>
          <div className="gz-name">
            <b><SpielerLink id={spieler.id} als="span">{spieler.name}</SpielerLink></b>
            <span>{steckbrief(gameState, eintrag, spieler)}</span>
          </div>
        </div>
        {art.kopf ? (
          <p className="gz-art">
            <b>{art.kopf}</b> {art.motto}
          </p>
        ) : null}
        {(eintrag.text?.length ?? 0) > 1 ? <p className="gz-szene">{eintrag.text![0]}</p> : null}
        <blockquote>{eintrag.text?.at(-1)}</blockquote>
      </aside>

      <main className="gz-mitte">
        <h3>{offen ? "Was antwortest du?" : "Deine Antwort"}</h3>
        {offen ? (
          <>
            <div className="gz-optionen" role="radiogroup" aria-label="Antworten">
              {optionen.map((o) => {
                const folge = FOLGEN_VORAB_ZEIGEN ? folgeVorab(spieler, eintrag, o, verhandelbar) : null;
                const bezahlbar = istBezahlbar(gameState, eintrag.teamId, o);
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={wahl === o.id}
                    className={`gz-option${folge ? "" : " gz-ohne-folge"}${wahl === o.id ? " gz-gewaehlt" : ""}`}
                    onClick={() => setWahl(o.id)}
                    disabled={schreibgeschuetzt || !bezahlbar || laeuft}
                    data-testid={`gespraech-option-${o.id}`}
                    title={o.id === "gehalt" && verhandelbar ? g("Ihr verhandelt nur das Gehalt, der Vertrag läuft weiter wie bisher. Einigt ihr euch, ist er zufrieden. Steht er auf, gilt das wie ein Nein. Gehst du vorher zurück, bleibt das Gespräch offen.") : undefined}
                  >
                    <span>
                      <b>{o.label}</b>
                      <small>{o.id === "gebaeude" ? `Trainingszentrum auf ${o.detail}.` : g(o.detail)}</small>
                      {o.satz ? <small className="gz-satz">{o.satz}</small> : null}
                    </span>
                    {folge || !bezahlbar ? (
                      <span className="gz-folge">
                        {folge ? <b className={`gz-${folge.ton}`}>{g(folge.kopf)}</b> : null}
                        <small>{bezahlbar ? g(folge?.satz ?? "") : "Dafür reicht die Kasse nicht."}</small>
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <footer>
              <span>
                {fehler
                  ? "Das hat nicht geklappt. Schließe das Gespräch und öffne es noch einmal."
                  : g(bisSpieltag != null && FOLGEN_VORAB_ZEIGEN
                    ? `Er sagt es dir unter vier Augen. Sagst du bis Spieltag ${bisSpieltag} nichts, ist er etwas enttäuscht.`
                    : bisSpieltag != null
                      ? `Er sagt es dir unter vier Augen und wartet bis Spieltag ${bisSpieltag}.`
                      : "Er sagt es dir unter vier Augen.")}
              </span>
              <button type="button" className="gz-ok" onClick={() => void sende()} disabled={!gewaehlt || laeuft || schreibgeschuetzt} data-testid="gespraech-antworten">
                {gewaehlt ? gewaehlt.label : "Antwort wählen"}
              </button>
            </footer>
          </>
        ) : (
          <div className="gz-ergebnis" data-testid="gespraech-ergebnis">
            <div className="gz-option gz-gewaehlt">
              <span>
                <b>{gegeben?.label ?? "Keine Antwort"}</b>
                {gegeben?.detail ? <small>{g(gegeben.detail)}</small> : null}
                {gegeben?.satz && eintrag.antwort?.von === "mensch" ? <small className="gz-satz">{gegeben.satz}</small> : null}
              </span>
            </div>
            {gegeben?.reaktion ? <p className="gz-reaktion" data-testid="gespraech-reaktion">{gegeben.reaktion.text}</p> : null}
            <h4>Das ist passiert</h4>
            <div className="gz-marken">
              {eintrag.antwort?.wirkung.length ? (
                folgenMarkenVon(eintrag.antwort.wirkung).map((m) => (
                  <i key={m.text} className={`gz-marke-${m.ton}`}>
                    {m.text}
                  </i>
                ))
              ) : (
                <span>Nichts hat sich geändert.</span>
              )}
            </div>
            {zusageId ? <AufschubKnopf key={zusageId} eintragId={zusageId} /> : null}
          </div>
        )}
      </main>

      {amTisch && kontext ? (
        <SpielerTisch
          gespraech={eintrag.id}
          saveId={kontext.activeSaveId}
          teamId={eintrag.teamId}
          teamName={team?.name ?? team?.shortCode ?? ""}
          playerId={spieler.id}
          name={spieler.name}
          klasse={spieler.className ?? ""}
          rasse={spieler.race ?? ""}
          bildUrl={bild}
          logoUrl={wappen}
          controlMode={gameState.seasonState.teamControlSettings?.[eintrag.teamId]?.controlMode ?? null}
          roomContext={readFoundationRoomContextFromLocation()}
          onSchliessen={() => {
            setAmTisch(false);
            // Auch eine geplatzte Verhandlung ist gebucht: frisch laden.
            void kontext.loadSave(kontext.activeSaveId);
          }}
          onAbgeschlossen={async () => {
            setAmTisch(false);
            await kontext.loadSave(kontext.activeSaveId);
          }}
          onGehenLassen={async () => false}
        />
      ) : null}

      <aside className="gz-worum">
        <section className="gz-block">
          <h3>Darum geht es</h3>
          {zeilen.map(({ p, i }) =>
            p ? (
              <div key={p.id} className="gz-vergleich">
                <SpielerLink id={p.id} als="span" className="durch-link"><OptimizedMediaImage src={bildVon(p)} alt={p.name} className="gz-klein" /></SpielerLink>
                <span>
                  <b><SpielerLink id={p.id} als="span">{p.name}</SpielerLink></b>
                  <small>
                    Platz {platz[i]} im Kader, {grund === "einsaetze" ? `Gehalt ${gehaltVon(i)}` : `${einsaetze[i]} Einsätze`}
                  </small>
                </span>
                <strong className={i === 0 && !neuesGehalt ? "gz-schlecht" : ""}>{grund === "einsaetze" ? `${einsaetze[i]}×` : gehaltVon(i)}</strong>
              </div>
            ) : null,
          )}
        </section>
        <Balken titel="Was ihn hier hält" zuege={haelt} ton="gut" g={g} />
        <Balken titel="Was ihn wegzieht" zuege={zieht} ton="schlecht" g={g} />
        <section className="gz-block">
          <h3>{g("So tickt er")}</h3>
          {art.saetze.map((s) => (
            <p key={s}>{g(s)}</p>
          ))}
        </section>
      </aside>
    </div>,
    document.body,
  );
}
