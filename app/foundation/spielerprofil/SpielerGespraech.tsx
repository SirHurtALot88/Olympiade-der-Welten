"use client";

import { useCallback, useEffect, useState } from "react";

import { PraemienWahlFeld } from "@/app/foundation/praemie/PraemienWahlFeld";
import type { PraemienWahl } from "@/lib/contracts/einsatz-praemie";
import type { AngebotVorgangRecord, ContractShape, KaderRolle } from "@/lib/data/olyDataTypes";
import { ZAHLUNGSPLAN_TEXT } from "@/lib/foundation/contract-shape-label";
import type { SpielerGespraechAnsicht } from "@/lib/market/spieler-gespraech";
import { AUSSTIEG, ausstiegBetragAus, ausstiegRabatt } from "@/lib/market/klauseln";
import { rollenNameFuer } from "@/lib/market/kaderrolle";
import { spielerSpruch } from "@/lib/market/spieler-gespraech-text";
import { pronomen } from "@/lib/text/pronomen";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { GeduldPunkte, ReglerZeile } from "./VerhandlungRegler";
import { ZahlungsplanWahl } from "./ZahlungsplanWahl";
import type { VertragsEntwurf } from "./verhandlung-entwurf";
import { laufzeitAuswahlText, laufzeitKlammerText } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";

const FEHLER_TEXT: Record<string, string> = {
  spieler_hat_abgelehnt: "Der Spieler hat abgelehnt.",
  kein_gespraech: "Mit dem Spieler ist nichts mehr zu besprechen.",
  eingabe_ungueltig: "Gehalt, Laufzeit und Rolle bitte prüfen.",
  keine_gegenforderung: "Es gibt keinen Gegenvorschlag zum Annehmen.",
  not_available: "Dafür fehlt dir gerade das Recht.",
  network_error: "Keine Verbindung zum Server.",
};

/**
 * SPIELERGESPRAECH (S5, 21.12., Stempel `verhandlungSpieler`, Doku `docs/regeln/verhandlung-spieler.md`): die Klubs sind sich einig, jetzt redet der Spieler mit. Gehalt,
 * Laufzeit, Zahlungsplan (vorbelegt: sein Wunsch) und Kaderrolle (Star bis Reserve, wie im Football Manager); mehr Rolle macht ihn billiger, das Versprechen wird an seinen Einsaetzen gemessen. Er kann selten nein sagen.
 * Alle Zahlen und Antworten kommen vom Server (`weg.spieler`), der Kasten rechnet nichts.
 */
export function SpielerGespraech({
  angebot,
  spielerName,
  geschlecht,
  weg,
  zahlungsplan = null,
  onZahlungsplan,
  onEntwurf,
  gameState,
}: {
  angebot: AngebotVorgangRecord;
  spielerName: string;
  geschlecht?: string | null;
  weg: AngebotWeg;
  zahlungsplan?: ContractShape | null;
  onZahlungsplan?: (neu: ContractShape) => void;
  onEntwurf?: (entwurf: VertragsEntwurf | null) => void;
  gameState: GameState;
}) {
  const pr = pronomen(geschlecht);
  const rn = (name: string) => rollenNameFuer(name, geschlecht);
  const [ansicht, setAnsicht] = useState<SpielerGespraechAnsicht | null>(null);
  const [gehalt, setGehalt] = useState<number>(0);
  const [laufzeit, setLaufzeit] = useState<number>(2);
  const [rolle, setRolle] = useState<KaderRolle>("rotation");
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [gestartet, setGestartet] = useState(false);
  // S8: gewaehre ich seine Forderung (Ausstiegsklausel bzw. Einsatzpraemie)?
  const [klausel, setKlausel] = useState(false);
  const [vielfaches, setVielfaches] = useState<number>(AUSSTIEG.vielfachesMin);
  // Von sich aus angeboten (ohne dass er es verlangt).
  const [freiAusstieg, setFreiAusstieg] = useState<number | null>(null);
  const [freiPraemie, setFreiPraemie] = useState(false);
  const [freiPraemieWahl, setFreiPraemieWahl] = useState<PraemienWahl | undefined>(undefined);

  const uebernimm = useCallback((neu: SpielerGespraechAnsicht, ersteMal: boolean) => {
    setAnsicht(neu);
    if (ersteMal) {
      setGehalt(neu.gebot?.gehalt ?? neu.wunsch.gehalt ?? 1);
      setLaufzeit(neu.gebot?.laufzeit ?? neu.wunsch.laufzeit);
      setRolle(neu.gebot?.rolle ?? neu.erwartet);
      setKlausel(Boolean(neu.gebot?.klausel));
      setVielfaches(neu.gebot?.klauselVielfaches ?? neu.forderung?.ausstieg?.wunsch ?? AUSSTIEG.vielfachesMin);
      setFreiAusstieg(neu.gebot?.freiwillig?.ausstiegVielfaches ?? null);
      setFreiPraemie(neu.gebot ? Boolean(neu.gebot.freiwillig?.einsatzPraemie) : Boolean(neu.freiwillig?.praemie?.neu && neu.freiwillig.praemie.gefordert));
      setFreiPraemieWahl(neu.gebot?.freiwillig?.praemie);
      if (neu.gebot?.form) onZahlungsplan?.(neu.gebot.form);
      setGestartet(true);
    }
  }, [onZahlungsplan]);

  useEffect(() => {
    if (!weg.spieler) return;
    let weiter = true;
    void weg.spieler(angebot.id, "spieler_lesen").then((r) => {
      if (weiter && r.gespraech) uebernimm(r.gespraech, true);
    });
    return () => {
      weiter = false;
    };
  }, [weg, angebot.id, uebernimm]);

  const form: ContractShape = zahlungsplan ?? ansicht?.wunsch.form ?? "balanced";
  // Was unten im Fenster als Gehaltsbild steht: vereinbart, Standard oder deine Regler.
  const entwurf: VertragsEntwurf | null = !ansicht || ansicht.phase === "nein"
    ? null
    : ansicht.phase === "einig" && ansicht.einig
      ? { gehalt: ansicht.einig.gehalt * ansicht.gehaltFaktor, laufzeit: ansicht.einig.laufzeit, form: ansicht.einig.form, quelle: "einig" }
      : ansicht.phase === "standard"
        ? { gehalt: (ansicht.wunsch.gehalt ?? 0) * ansicht.gehaltFaktor, laufzeit: ansicht.wunsch.laufzeit, form: ansicht.standardForm, quelle: "standard" }
        : { gehalt: gehalt * ansicht.gehaltFaktor, laufzeit, form, quelle: "gebot" };
  const entwurfMarke = entwurf ? `${entwurf.gehalt}:${entwurf.laufzeit}:${entwurf.form}:${entwurf.quelle}` : "";
  useEffect(() => {
    onEntwurf?.(entwurf);
  }, [entwurfMarke]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!weg.spieler || !ansicht) return null;
  // Eine frei erfüllbare Prämien-Forderung steht unten bei der Prämie (Art und Höhe wählbar), nicht als Schalter.
  const praemieFrei = ansicht.freiwillig?.praemie?.neu ? ansicht.freiwillig.praemie : null;
  const forderung = ansicht.forderung?.art === "praemie" && praemieFrei?.gefordert ? null : ansicht.forderung;
  // Der Rabatt haengt bei der Ausstiegsklausel an der gewaehlten Hoehe (unter seinem Wunsch mehr, darueber weniger); sonst der feste Satz vom Server.
  const folgeProzent = forderung?.ausstieg ? Math.round(ausstiegRabatt(vielfaches, forderung.ausstieg.wunsch) * 1000) / 10 : Math.abs(forderung?.gewaehrtProzent ?? 0);
  const fertig = ansicht.phase === "einig" || ansicht.phase === "standard";
  const wunschGehalt = ansicht.wunsch.gehalt ?? gehalt;
  const reglerMin = Math.max(0.5, Math.round(wunschGehalt * 5) / 10);
  const reglerMax = Math.max(reglerMin + 1, Math.round(wunschGehalt * 16) / 10);
  const gewaehlt = ansicht.rollen.find((r) => r.key === rolle) ?? ansicht.rollen[0]!;
  const spruch = spielerSpruch(ansicht.antwort ?? null, ansicht.gegen, ansicht.gebot?.rolle ?? null, ansicht.neinGrund ?? null, (g) => geld(g, 1), geschlecht, (n) => laufzeitKlammerText(gameState, n));
  const erwartetInfo = ansicht.rollen.find((r) => r.key === ansicht.erwartet);

  async function aktion(art: "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard") {
    if (!weg.spieler || busy) return;
    setBusy(true);
    setMeldung(null);
    try {
      const r = await weg.spieler(angebot.id, art, art === "spieler_bieten" ? { gehalt, laufzeit, rolle, form, ...(ansicht?.forderung ? { klausel } : {}), ...(ansicht?.forderung?.ausstieg && klausel ? { klauselVielfaches: vielfaches } : {}), freiwillig: { ausstiegVielfaches: freiAusstieg, einsatzPraemie: freiPraemie, ...(freiPraemie && freiPraemieWahl ? { praemie: freiPraemieWahl } : {}) } } : undefined);
      if (r.gespraech) uebernimm(r.gespraech, false);
      if (!r.ok) setMeldung(FEHLER_TEXT[r.reason ?? ""] ?? "Das ging nicht.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="spr-gespraech" data-testid="spielerprofil-gespraech">
      <div className="spr-angebot-kopf">
        <span>
          Die Klubs sind sich einig. Jetzt redet <b>{spielerName || ansicht.spielerName}</b> mit.
        </span>
        {!fertig ? (
          <span className="spr-angebot-geduld">
            Geduld <GeduldPunkte geduld={ansicht.geduld} />
          </span>
        ) : null}
      </div>
      <div className="spr-angebot-paket" data-testid="spielerprofil-gespraech-wunsch" title={`${pr.Sein()} Wunsch, bevor ihr redet. Eine höhere Rolle macht ${pr.ihn} billiger, eine tiefere teurer.`}>
        <span>
          {pr.Er} will etwa <b>{ansicht.wunsch.gehalt != null ? geld(ansicht.wunsch.gehalt, 1) : "—"}</b> Gehalt je Saison und <b>{laufzeitAuswahlText(gameState, ansicht.wunsch.laufzeit)}</b>
          , Zahlungsplan „{ZAHLUNGSPLAN_TEXT[ansicht.wunsch.form].wort}“.
        </span>
        <span data-testid="spielerprofil-gespraech-erwartet">
          {pr.Er} sieht sich bei euch als <b>{rn(erwartetInfo?.name ?? ansicht.erwartet)}</b> (Rang {ansicht.rang} von {ansicht.kader} im Kader), etwa {erwartetInfo?.einsaetze ?? "?"} Einsätze in der Saison.
        </span>
      </div>
      {spruch ? (
        <blockquote className={`spr-angebot-spruch${ansicht.antwort === "nein" ? " is-geplatzt" : ansicht.antwort === "lowball" ? " is-letztes" : ""}`} data-testid="spielerprofil-gespraech-spruch">
          {spruch}
        </blockquote>
      ) : null}
      {fertig ? (
        <div className="spr-angebot-paket" data-testid="spielerprofil-gespraech-einig">
          {ansicht.phase === "einig" && ansicht.einig ? (
            <span>
              Einigung: <b>{geld(ansicht.einig.gehalt, 1)}</b> je Saison, <b>{laufzeitAuswahlText(gameState, ansicht.einig.laufzeit)}</b>, Zahlungsplan <b>{ZAHLUNGSPLAN_TEXT[ansicht.einig.form].wort}</b>, Rolle <b>{ansicht.rollen.find((r) => r.key === ansicht.einig!.rolle)?.name ? rn(ansicht.rollen.find((r) => r.key === ansicht.einig!.rolle)!.name) : null}</b>{ansicht.einig.klausel === "ausstieg" || ansicht.einig.freiwillig?.ausstiegVielfaches != null ? ", mit Ausstiegsklausel" : ""}{ansicht.einig.klausel === "praemie" || ansicht.einig.freiwillig?.einsatzPraemie ? ", mit Einsatzprämie" : ""}. Der Wechsel läuft im Transferfenster.
            </span>
          ) : (
            <span>Ohne Gespräch: {pr.er} nimmt {pr.sein("e")} Standardbedingungen, ohne Rollenzusage. Der Wechsel läuft im Transferfenster.</span>
          )}
        </div>
      ) : (
        <>
          <ReglerZeile label="Gehalt je Saison" wert={gehalt} min={reglerMin} max={reglerMax} schritt={0.1} anzeige={geld(gehalt, 1)} onChange={setGehalt} disabled={busy} testId="spielerprofil-gespraech-regler-gehalt" />
          <ReglerZeile label="Laufzeit" wert={laufzeit} min={1} max={5} schritt={1} anzeige={laufzeitAuswahlText(gameState, laufzeit)} onChange={setLaufzeit} disabled={busy} testId="spielerprofil-gespraech-regler-laufzeit" />
          <ZahlungsplanWahl wert={form} wunsch={ansicht.wunsch.form} laufzeit={laufzeit} onChange={(neu) => onZahlungsplan?.(neu)} disabled={busy} />
          {ansicht.gegen?.form && ansicht.gegen.form !== form ? (
            <small className="is-minus">{pr.Er} will den Plan „{ZAHLUNGSPLAN_TEXT[ansicht.gegen.form].wort}“.</small>
          ) : null}
          <div className="spr-rollen" role="radiogroup" aria-label="Kaderrolle" data-testid="spielerprofil-gespraech-rollen">
            {ansicht.rollen.map((r) => (
              <button
                key={r.key}
                type="button"
                role="radio"
                aria-checked={r.key === rolle}
                className={`spr-rolle${r.key === rolle ? " ist-gewaehlt" : ""}${r.erwartet ? " ist-erwartet" : ""}`}
                disabled={busy}
                onClick={() => setRolle(r.key)}
                title={`${r.satz} Etwa ${r.einsaetze} Einsätze in der Saison. ${r.erwartet ? `So sieht ${pr.er} sich selbst.` : r.gehaltAbweichungProzent < 0 ? `Mehr Rolle als erwartet: ${pr.er} gibt sich mit weniger Gehalt zufrieden, du musst es aber einlösen.` : "Weniger Rolle als erwartet: das kostet Gehalt."}`}
                data-testid={`spielerprofil-gespraech-rolle-${r.key}`}
              >
                <b>{rn(r.name)}</b>
                <small>≈ {r.einsaetze} Einsätze</small>
                <small className={r.gehaltAbweichungProzent < 0 ? "is-plus" : r.gehaltAbweichungProzent > 0 ? "is-minus" : ""}>
                  {r.erwartet ? "wie erwartet" : `${r.gehaltAbweichungProzent > 0 ? "+" : "−"}${Math.abs(r.gehaltAbweichungProzent).toLocaleString("de-DE")} % Gehalt`}
                </small>
              </button>
            ))}
          </div>
          {forderung ? (
            <div className="spr-gespraech-forderung" data-testid="spielerprofil-gespraech-forderung">
              <span data-testid="spielerprofil-gespraech-forderung-satz">{forderung.satz}</span>
              <div className="spr-gespraech-forderung-zeile">
                <button
                  type="button"
                  role="switch"
                  aria-checked={klausel}
                  className={`spr-kn${klausel ? " is-gold" : ""}${busy ? " is-zu" : ""}`}
                  disabled={busy}
                  onClick={() => setKlausel(!klausel)}
                  data-testid="spielerprofil-gespraech-forderung-schalter"
                >
                  {forderung.art === "ausstieg" ? "Ausstiegsklausel gewähren" : "Einsatzprämie gewähren"}
                </button>
                <small className={klausel ? "is-plus" : "is-minus"} data-testid="spielerprofil-gespraech-forderung-folge">
                  {klausel
                    ? `Gewährt: ${pr.er} fordert ${folgeProzent.toLocaleString("de-DE")} % weniger Gehalt.`
                    : `Abgelehnt: ${pr.er} fordert ${Math.abs(forderung.abgelehntProzent).toLocaleString("de-DE")} % mehr Gehalt.`}
                </small>
              </div>
              {klausel && forderung.ausstieg ? (
                <ReglerZeile
                  label="Höhe der Klausel"
                  wert={vielfaches}
                  min={forderung.ausstieg.min}
                  max={forderung.ausstieg.max}
                  schritt={forderung.ausstieg.schritt}
                  anzeige={`${vielfaches.toLocaleString("de-DE", { minimumFractionDigits: 1 })}× · ${geld(ausstiegBetragAus(forderung.ausstieg.basis, vielfaches), 1)}`}
                  onChange={(w) => setVielfaches(Math.round(w * 10) / 10)}
                  disabled={busy}
                  testId="spielerprofil-gespraech-regler-klausel"
                />
              ) : null}
            </div>
          ) : null}
          {ansicht.freiwillig && (ansicht.freiwillig.ausstieg || ansicht.freiwillig.praemie) ? (
            <div className="spr-gespraech-forderung" data-testid="spielerprofil-gespraech-freiwillig">
              <div className="spr-gespraech-forderung-zeile">
                <span>{praemieFrei?.gefordert ? ansicht.forderung?.satz : `Von dir aus anbieten (macht ${pr.ihn} etwas billiger):`}</span>
                {ansicht.freiwillig.ausstieg ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={freiAusstieg != null}
                    className={`spr-kn${freiAusstieg != null ? " is-gold" : ""}${busy ? " is-zu" : ""}`}
                    disabled={busy}
                    onClick={() => setFreiAusstieg(freiAusstieg != null ? null : ansicht.freiwillig!.ausstieg!.wunsch)}
                    title={`Zu diesem Preis darf ein anderer Klub ${pr.ihn} holen.`}
                    data-testid="spielerprofil-gespraech-frei-ausstieg"
                  >
                    Ausstiegsklausel
                  </button>
                ) : null}
                {ansicht.freiwillig.praemie && !praemieFrei ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={freiPraemie}
                    className={`spr-kn${freiPraemie ? " is-gold" : ""}${busy ? " is-zu" : ""}`}
                    disabled={busy}
                    onClick={() => setFreiPraemie(!freiPraemie)}
                    title={ansicht.freiwillig.praemie.neu ? `Eine Prämie je Einsatz, ${ansicht.freiwillig.praemie.einsaetze} garantierte Einsätze je Saison.` : `Eine Prämie für jeden Einsatz in den ersten ${ansicht.freiwillig.praemie.einsaetze} Einsätzen.`}
                    data-testid="spielerprofil-gespraech-frei-praemie"
                  >
                    Einsatzprämie
                  </button>
                ) : null}
              </div>
              {praemieFrei ? (
                <PraemienWahlFeld
                  praemie={praemieFrei}
                  wahl={{ einsatzPraemie: freiPraemie, praemie: freiPraemieWahl }}
                  laufzeit={laufzeit}
                  gehalt={gehalt}
                  gesperrt={busy}
                  onAendern={(teil) => {
                    setFreiPraemie(teil.einsatzPraemie);
                    setFreiPraemieWahl(teil.praemie);
                  }}
                />
              ) : null}
              {freiAusstieg != null && ansicht.freiwillig.ausstieg ? (
                <ReglerZeile
                  label="Höhe der Klausel"
                  wert={freiAusstieg}
                  min={ansicht.freiwillig.ausstieg.min}
                  max={ansicht.freiwillig.ausstieg.max}
                  schritt={ansicht.freiwillig.ausstieg.schritt}
                  anzeige={`${freiAusstieg.toLocaleString("de-DE", { minimumFractionDigits: 1 })}× · ${geld(ausstiegBetragAus(ansicht.freiwillig.ausstieg.basis, freiAusstieg), 1)}`}
                  onChange={(w) => setFreiAusstieg(Math.round(w * 10) / 10)}
                  disabled={busy}
                  testId="spielerprofil-gespraech-regler-frei-klausel"
                />
              ) : null}
            </div>
          ) : null}
          <div className="spr-angebot-zeile">
            <small>
              {rn(gewaehlt.name)}: {gewaehlt.satz}
            </small>
            {ansicht.gegen ? (
              <button type="button" className={`spr-kn is-gold${busy ? " is-zu" : ""}`} disabled={busy} onClick={() => void aktion("spieler_gegen_annehmen")} data-testid="spielerprofil-gespraech-gegen-annehmen">
                {pr.Sein("en")} Vorschlag annehmen
              </button>
            ) : null}
            <button type="button" className={`spr-kn${ansicht.gegen ? "" : " is-gold"}${busy ? " is-zu" : ""}`} disabled={busy} onClick={() => void aktion("spieler_bieten")} data-testid="spielerprofil-gespraech-bieten">
              {gestartet && ansicht.gebot ? "Neu anbieten" : "Anbieten"}
            </button>
            <button type="button" className={`spr-kn${busy ? " is-zu" : ""}`} disabled={busy} onClick={() => void aktion("spieler_standard")} data-testid="spielerprofil-gespraech-standard" title={`Du sprichst nicht mit ${pr.ihm}: ${pr.er} nimmt ${pr.sein("e")} Standardbedingungen, ohne Rollenzusage.`}>
              Ohne Gespräch
            </button>
          </div>
          <small data-testid="spielerprofil-gespraech-frist">
            {pr.Er} wartet noch {ansicht.fristRest} Spieltagsabschluss{ansicht.fristRest === 1 ? "" : "e"} bei offenem Fenster, dann nimmt {pr.er} die Standardbedingungen.
          </small>
        </>
      )}
      {meldung ? (
        <div className="is-minus" role="status" data-testid="spielerprofil-gespraech-meldung">
          {meldung}
        </div>
      ) : null}
    </div>
  );
}
