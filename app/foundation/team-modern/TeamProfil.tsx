"use client";

/**
 * REITER PROFIL (29.11., Mockup teams-modern-24-11.html, Bilder 17/18): sechs Tafeln im neuen Stil, ersetzt `team-profile/TeamProfileNewLook`.
 * Identitaet, Fuehrung, Vorstand, Historie, Rivalen und Verbuendete, Fans/Arena/Sponsor.
 *
 * Nebel (Entscheidung 6, 24.11.): Arena, Fans und Sponsor-NAME fremder Teams sind oeffentlich, Betraege nicht; Vorstand fremder Teams nur
 * als hoch/mittel/niedrig, Ziele und Budgets gar nicht. Der Finanzwert der Team-Matrix steht nirgends (Entscheidung 5). Alle Zahlen kommen
 * aus vorhandenen Rechenstellen (Office-Modell, Arena-Stand, Sponsor-Uebersicht, Marketing); was das Mockup nur als Beispiel trug
 * (Medaillen-Kurs, Rivalen-Skala als Zahl ohne Quelle), ist ehrlich ersetzt oder entfallen (Doku 29.11.).
 *
 * MEDAILLEN, MEDAILLENSPIEGEL und die lange Team-Historie baut ein anderer Auftrag (Branch claude/awards-historie-bau-29-11): sie
 * haengen an `TeamProfilAwardsPlatz` (eigene Datei, eigener Rasterplatz `tsp-awards`), dieses Teil bleibt davon unberuehrt.
 */
import { heimatVon } from "@/lib/welt/klub-heimat";
import { JeSpieltag } from "@/components/ui/GameTerm";
import { kapitaensBindeFuer } from "@/lib/morale/kapitaens-binde";
import { KAPITAENS_ROLLEN_NAME, KAPITAENS_WIRKUNG_VON, type KapitaensProfil } from "@/lib/morale/kapitaens-profil-rechner";
import { kapitaensTitel } from "@/lib/morale/kapitaens-sprache";
import { vz } from "@/lib/morale/kapitaens-moment-text";

import { gmTitelDeutsch, kapitaensStilLabel } from "@/lib/foundation/anzeige-labels";
import { useMemo } from "react";

import { BcPanel } from "@/components/foundation/broadcast";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { auslastungFan, gesamtPlaetze } from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { derbyAnsage, derbyBezeichnung, derbyGegner, derbyHitze, derbyLebendig, derbyPokal } from "@/lib/rivalries/derby";
import { derbyGrundSatz, pokalStandSatz } from "@/lib/rivalries/derby-texte";
import type { GameState, Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { buildOfficeModell } from "@/lib/finance/office-modell";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { stufeFuerVertrauen } from "@/lib/finance/vorstand-budgetfreigabe";
import { DELEGATION_STUFE_LABEL, resolveTeamDelegation } from "@/lib/foundation/team-delegation";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { saisonText, vertrauenGrob, wunschAnteile, zahlTausend } from "@/lib/foundation/team-seiten-ansichten";
import type { SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { aushaengeschildFuer } from "@/lib/marketing/marketing-kontext";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { gmPortraetPfadNachName } from "@/lib/foundation/gm-aussehen";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { baueSponsorUebersicht } from "@/lib/sponsors/sponsor-uebersicht";
import { formatLeagueTierLabel } from "@/lib/season/league-history";

import { de } from "../transfermarkt-modern/tm-format";
import TeamProfilAwardsPlatz from "./TeamProfilAwardsPlatz";

const ACHSEN = ["POW", "SPE", "MEN", "SOC"] as const;

const IDENTITAET: ReadonlyArray<{ key: "ambition" | "harmony" | "manners" | "popularity" | "cooperation"; text: string; wirkung: string }> = [
  { key: "ambition", text: "Ambition", wirkung: "Je höher, desto mehr erwartet der Vorstand." },
  { key: "harmony", text: "Harmonie", wirkung: "Hoch: Moral erholt sich schneller, Streit bleibt klein." },
  { key: "manners", text: "Manieren", wirkung: "Faire Deals machen Verbündete leichter." },
  { key: "popularity", text: "Beliebtheit", wirkung: "Trägt Fanbasis, Arena und Werbegeld." },
  { key: "cooperation", text: "Kooperation", wirkung: "Sucht Partner in der Liga." },
];

const BEZIEHUNGS_GRUND: Record<string, string> = {
  ally_shared_success: "Gemeinsamer Erfolg",
  rivalry_win: "Sieg im Rivalen-Duell",
  rivalry_loss: "Niederlage im Rivalen-Duell",
  rivalry_close_finish: "Knapper Ausgang",
  manual_adjustment: "Von Hand angepasst",
};
const grundText = (code: string | undefined, fallback: string) => (code ? (BEZIEHUNGS_GRUND[code] ?? code.replace(/_/g, " ")) : fallback);

const ZIEL_ZEICHEN: Record<string, { z: string; t: string }> = {
  completed: { z: "✓", t: "erfüllt" },
  open: { z: "○", t: "offen" },
  at_risk: { z: "!", t: "in Gefahr" },
  failed: { z: "✕", t: "verfehlt" },
};

export default function TeamProfil({
  gameState,
  team,
  data,
  control,
  eigenesTeam,
  onOpenSpieler,
  onOpenTeam,
  onKapitaenWechseln,
  onOpenBereich,
  kopfZeile,
  onOpenWeltkarte,
}: {
  /** Weltkarte am Heimatort öffnen. */
  onOpenWeltkarte?: (ortId: string) => void;
  gameState: GameState;
  team: Team;
  data: TeamDetailDrawerData | null;
  control: TeamControlSettings | null | undefined;
  /** Der Betrachter darf dieses Team steuern (nur dann stehen Betraege und Ziele da). */
  eigenesTeam: boolean;
  onOpenSpieler: (playerId: string) => void;
  onOpenTeam: (teamId: string) => void;
  onKapitaenWechseln?: () => void;
  onOpenBereich?: (bereich: "finanzen" | "sponsor" | "marketing") => void;
  /** Kennzahlen der Seite in der zweiten Kopfzeile; ohne sie stehen die Zahlen auf der Seite. */
  kopfZeile?: SeitenKopfZeile;
}) {
  const teamId = team.teamId;
  const heimat = heimatVon(teamId);
  const identitaet = useMemo(() => gameState.teamIdentities?.find((t) => t.teamId === teamId) ?? null, [gameState.teamIdentities, teamId]);
  const wunsch = useMemo(() => wunschAnteile(identitaet), [identitaet]);
  const kaderAchsen = useMemo(() => {
    const zaehler = [0, 0, 0, 0];
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    for (const r of gameState.rosters) {
      if (r.teamId !== teamId) continue;
      const achse = klassenKartenfarbe(spieler.get(r.playerId)?.className ?? "")?.achse;
      const i = achse ? ACHSEN.indexOf(achse as (typeof ACHSEN)[number]) : -1;
      if (i >= 0) zaehler[i] += 1;
    }
    return zaehler;
  }, [gameState.players, gameState.rosters, teamId]);

  const office = useMemo(() => (eigenesTeam ? buildOfficeModell(gameState, teamId) : null), [eigenesTeam, gameState, teamId]);
  const grob = vertrauenGrob(data?.boardConfidence?.value ?? identitaet?.boardConfidence ?? null);
  const delegation = useMemo(() => resolveTeamDelegation(control ?? null), [control]);
  // Gezeigt wie auf der Finanzseite: weicht die wirksame Freigabe von der Vertrauens-Stufe ab, kam das aus dem Gespräch.
  const vertrauenAnteil = office?.vertrauen != null ? stufeFuerVertrauen(office.vertrauen, office.stufenTabelle).anteil : null;
  const stufeVerschoben =
    office?.stand.gedeckelt && vertrauenAnteil != null && Math.abs(office.stand.wirksamerAnteil - vertrauenAnteil) > 0.001
      ? office.stand.wirksamerAnteil > vertrauenAnteil
        ? "angehoben"
        : "gesenkt"
      : null;
  const ziele = office?.ziele ?? [];
  const ziele5 = ziele.slice(0, 6);

  // Sponsor-NAME ist oeffentlich (Entscheidung 6), Beträge und Vertragsdaten nur beim eigenen Team.
  const sponsorVertrag = gameState.seasonState?.sponsorContractsByTeamId?.[teamId] ?? null;
  const sponsor = useMemo(() => (eigenesTeam ? baueSponsorUebersicht(gameState, teamId) : null), [eigenesTeam, gameState, teamId]);
  // Arena und Fans buchen nur mit der Arena-Regel (Stempel im Spielstand); davor steht dort ehrlich nichts.
  const arenaAn = arenaAktiv(gameState);
  const arena = arenaAn ? holeArenaStand(gameState, teamId) : null;
  const heim = arena ? (arena.heimspiele.length > 0 ? arena.heimspiele : arena.letzte) : [];
  const auslastung = heim.length > 0 ? heim.reduce((s, h) => s + auslastungFan(h.plaetze, h.auslastung), 0) / heim.length : null;
  const marketing = useMemo(() => (eigenesTeam && marketingAktiv(gameState) ? marketingTeamUebersicht(gameState, teamId) : null), [eigenesTeam, gameState, teamId]);
  const gesichtId = eigenesTeam ? aushaengeschildFuer(gameState, teamId) : null;
  const gesicht = gesichtId ? gameState.players.find((p) => p.id === gesichtId) ?? null : null;

  const gm = data?.generalManager ?? null;
  const ziel = deriveRosterTargets(team);
  const kapitaen = data?.teamCaptain ?? null;
  // KAPITAENS-PROFIL (07.12.): mit Regel "profil" zeigt die Zeile das Profil der Binde (Rivalitaets-Druck wirkte in der Arena nie).
  const binde = kapitaensBindeFuer(gameState, team.teamId);
  const rivalen = data?.relationships.rivals ?? [];
  const verbuendete = data?.relationships.allies ?? [];
  // DERBY (26.12., Spur Menschen M4): mit der Regel steht JEDER Gegner auf der Tafel, gegen den ein Derby zaehlt (auch unter der
  // Rivalen-Schwelle -4), sonst kaeme die Moral unangekuendigt. Ohne Regel bleibt die Tafel wie bisher.
  const lebendig = derbyLebendig(gameState);
  const derbyRegel = menschenTeilAktiv(gameState, "derby") || lebendig;
  const derbys = useMemo(() => (derbyRegel ? derbyGegner(gameState, teamId) : []), [derbyRegel, gameState, teamId]);
  const rivalenZeilen = derbys.length
    ? derbys.map((id) => {
        const karte = rivalen.find((r) => r.teamId === id);
        const gegner = gameState.teams.find((t) => t.teamId === id);
        return {
          teamId: id,
          teamName: gegner?.name ?? id,
          shortCode: gegner?.shortCode ?? id,
          value: karte?.value ?? 0,
          reasons: karte?.reasons ?? [],
          art: karte ? ("rivale" as const) : ("derby" as const),
        };
      })
    : rivalen.slice(0, 3).map((r) => ({ ...r, art: "rivale" as const }));
  const freundZeilen = verbuendete
    .filter((r) => !derbys.includes(r.teamId))
    .slice(0, 5 - Math.min(3, rivalenZeilen.length))
    .map((r) => ({ ...r, art: "verbuendet" as const }));
  const beziehungen = [...rivalenZeilen, ...freundZeilen];
  // LEBENDIGE DERBYS: die drei heissesten Paarungen (mit Wanderpokal zuerst) stehen gross mit Grund und Pokal, der Rest klein.
  const paarungen = lebendig
    ? [...new Set([...derbys, ...gameState.teams.map((t) => t.teamId).filter((id) => id !== teamId && derbyPokal(gameState, teamId, id))])]
        .map((id) => ({
          id,
          gegner: gameState.teams.find((t) => t.teamId === id)?.name ?? id,
          wort: derbyBezeichnung(gameState, teamId, id),
          rang: (derbyPokal(gameState, teamId, id) ? 100 : 0) + derbyHitze(gameState, teamId, id),
        }))
        .sort((x, y) => y.rang - x.rang || x.gegner.localeCompare(y.gegner, "de"))
    : [];
  const heiss = paarungen.slice(0, 3).map((p) => ({ ...p, grund: derbyGrundSatz(gameState, teamId, p.id), pokal: pokalStandSatz(gameState, teamId, p.id) }));
  const weitere = paarungen.slice(3);
  const eng = beziehungen.length > 5;
  // Alle Saisons (auch bei 20), neueste oben; die Tabelle scrollt in ihrem Kasten.
  const historie = data?.history ?? [];
  const live = data?.history.find((h) => h.isLive) ?? null;
  const ligaText = live?.leagueTier ? formatLeagueTierLabel(live.leagueTier) : null;

  return (
    <div className="tsp" data-testid="team-profil" data-fremd={eigenesTeam ? undefined : "1"}>
      {kopfZeile?.([
        { id: "platz", label: "Platz", gross: live?.rank != null ? `${live.rank}.` : "—", klein: "laufende Saison", titel: "Platz in der Tabelle der laufenden Saison (Rang 1 ist der beste).", testId: "team-kachel-platz" },
        { id: "punkte", label: "Punkte", gross: live?.points != null ? de(live.points, live.points % 1 === 0 ? 0 : 1) : "—", klein: "diese Saison", titel: "Punkte der laufenden Saison.", testId: "team-kachel-punkte" },
        {
          id: "pp",
          label: "PP gesamt",
          gross: data?.allTimePps != null ? de(data.allTimePps, 0) : "—",
          klein: data?.allTimePps != null && data.allTimePps > 0 && data.allTimePpsRank != null && data.allTimePpsTeamCount ? `Rang ${data.allTimePpsRank} von ${data.allTimePpsTeamCount}` : "alle Saisons",
          titel: "Leistungspunkte (PP) aller Saisons.",
          testId: "team-kachel-pp",
        },
        { id: "fans", label: "Fanbasis", gross: arena ? zahlTausend(arena.fanbasis) : "—", klein: arena ? `Stimmung ${Math.round(arena.stimmung)}` : "ab nächster Saison", titel: "Fanbasis des Teams, klein die Stimmung.", testId: "team-kachel-fans" },
      ])}
      {/* ---- Identitaet ---- */}
      <BcPanel className="tsp-id" titel="Identität" aktionen={<span className="tsm-u">Team-Matrix 1 bis 10 · öffentlich</span>}>
        <div className="tsp-in">
          <ul className="tsp-werte" data-testid="team-identitaet">
            {identitaet
              ? IDENTITAET.map((w) => {
                  const wert = identitaet[w.key];
                  return (
                    <li key={w.key} title={w.wirkung}>
                      <span className="tsp-wn">{w.text}</span>
                      <b className="bc-t">{de(wert)}</b>
                      <span className="tsp-bal">
                        <i style={{ width: `${Math.max(0, Math.min(100, wert * 10))}%` }} />
                      </span>
                      <small>{w.wirkung}</small>
                    </li>
                  );
                })
              : null}
          </ul>
          {wunsch ? (
            <div className="tsp-achsen" data-testid="team-wunschachsen">
              {ACHSEN.map((a, i) => (
                <div key={a} className={`a${i}`} title={`Wunsch-Anteil der Achse ${a} gegen die Spieler im Kader`}>
                  <b>{a}</b>
                  <i style={{ width: `${wunsch[i]}%` }} />
                  <small>
                    Wunsch {wunsch[i]} % · Kader {kaderAchsen[i]}
                  </small>
                </div>
              ))}
            </div>
          ) : null}
          {heimat ? (
            <div className="tsp-heimat">
              <span>Heimat</span>
              {onOpenWeltkarte ? (
                <button type="button" onClick={() => onOpenWeltkarte(heimat.id)} data-testid="team-heimat" title="Auf der Weltkarte zeigen">
                  {heimat.name} · auf der Weltkarte ›
                </button>
              ) : (
                <b data-testid="team-heimat">{heimat.name}</b>
              )}
            </div>
          ) : null}
        </div>
      </BcPanel>

      {/* ---- Fuehrung ---- */}
      <BcPanel className="tsp-fu" titel="Führung" aktionen={<span className="tsm-u">General Manager und Kapitän</span>}>
        <div className="tsp-in">
          {gm ? (
            <div className="tsp-gm" data-testid="team-gm">
              {gmPortraetPfadNachName(gm.name) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="tsp-gmb" src={gmPortraetPfadNachName(gm.name) ?? undefined} alt="" data-testid="team-gm-portraet" />
              ) : (
                <span className="tsp-gmw" aria-hidden="true">
                  GM
                </span>
              )}
              <div>
                <h3>{gmTitelDeutsch(gm)}</h3>
                <p>{gm.description}</p>
              </div>
            </div>
          ) : null}
          <dl className="tsp-dl">
            <div>
              <dt>Steuerung</dt>
              <dd data-testid="team-steuerung">
                {team.humanControlled ? `${control?.displayLabel ?? "Mensch"} · ${DELEGATION_STUFE_LABEL[delegation.stufe]}` : "KI"}
              </dd>
            </div>
            {gm ? (
              <div>
                <dt>Einfluss des GM auf Käufe</dt>
                <dd className="bc-t">{gm.influencePct} %</dd>
              </div>
            ) : null}
            <div>
              <dt>Kaderziel</dt>
              <dd className="bc-t">
                {ziel.playerOpt} Spieler · Pflicht {ziel.playerMin}
              </dd>
            </div>
          </dl>
          {gm ? (
            <ul className="tsp-stil">
              <li>
                <b>Kauf:</b> {gm.marketDoctrine}
              </li>
              <li>
                <b>Aufstellung:</b> {gm.lineupDoctrine}
              </li>
            </ul>
          ) : null}
          <div className="tsp-kap" data-testid="team-kapitaen-profil">
            {kapitaen ? (
              <>
                <div>
                  <NamenLink className="tsp-link" onOpen={() => onOpenSpieler(kapitaen.playerId)} titel={`${kapitaen.playerName} · Spielerprofil öffnen`}>
                    <b>{kapitaen.playerName}</b>
                  </NamenLink>
                  {binde ? (
                    <>
                      <small>
                        {kapitaensTitel(binde.traeger)} · {KAPITAENS_ROLLEN_NAME[binde.traegerProfil.rolle]} · Profil {vz(binde.profil.summe)}
                        {binde.vize ? (
                          <>
                            {" · Vize "}
                            <NamenLink als="span" onOpen={() => onOpenSpieler(binde.vize!.id)} titel={`${binde.vize.name} · Spielerprofil öffnen`}>{binde.vize.name}</NamenLink>
                          </>
                        ) : null}
                      </small>
                      <small>
                        {besteZwei(binde.profil).map((w) => `${KAPITAENS_WIRKUNG_VON[w.key].name} ${vz(w.stufe)}`).join(", ")}
                      </small>
                    </>
                  ) : (
                    <>
                      <small>
                        Kapitän · {kapitaensStilLabel(kapitaen.style)} · Führung {de(kapitaen.leadershipScore)}
                      </small>
                      <small>Moral-Puffer {de(kapitaen.effects.moraleBuffer)}, Vorstands-Druck gedämpft</small>
                    </>
                  )}
                </div>
                {eigenesTeam && onKapitaenWechseln ? (
                  <button type="button" className="tsm-knopf" onClick={onKapitaenWechseln} data-testid="team-kapitaen-wechseln">
                    Wechseln
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <small>Noch kein Kapitän ernannt.</small>
                {eigenesTeam && onKapitaenWechseln ? (
                  <button type="button" className="tsm-knopf" onClick={onKapitaenWechseln}>
                    Kapitän wählen
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>
      </BcPanel>

      {/* ---- Vorstand ---- */}
      <BcPanel className="tsp-vo" titel="Vorstand" aktionen={eigenesTeam ? <span className="tsm-u">Stufen nach Vertrauen</span> : <span className="tsm-u">fremd: nur grob</span>}>
        <div className="tsp-in" data-testid="team-vorstand">
          {eigenesTeam && office ? (
            <>
              <div className="tsp-vt">
                <strong className="bc-t">{office.vertrauen != null ? de(office.vertrauen) : "—"}</strong>
                <span>
                  Vertrauen von 10
                  <br />
                  gibt <b>{Math.round(office.stand.wirksamerAnteil * 100)} %</b> beider Budgets frei
                  {stufeVerschoben ? <> · {stufeVerschoben} im Gespräch mit dem Vorstand</> : null}
                </span>
              </div>
              <div className="tsp-stufen" aria-label="Freigabe-Stufen des Vorstands">
                {office.stufen.map((s) => (
                  <div key={s.ab} className={s.aktiv ? "an" : undefined}>
                    <b className="bc-t">{Math.round(s.anteil * 100)} %</b>
                    <small>{s.ab}</small>
                  </div>
                ))}
              </div>
              <h4 className="tsv-ueb">Ziele dieser Saison</h4>
              {ziele5.length === 0 ? (
                <p className="tsv-satz">Noch keine Ziele gesetzt.</p>
              ) : (
                <ul className="tsp-ziele">
                  {ziele5.map((z) => (
                    <li key={z.id} className={`z-${z.anzeigeStatus}`} title={z.detail ?? z.hinweis ?? undefined}>
                      <span className="tsp-zz" title={ZIEL_ZEICHEN[z.anzeigeStatus]?.t}>
                        {ZIEL_ZEICHEN[z.anzeigeStatus]?.z ?? "○"}
                      </span>
                      <span className="tsp-zl">{z.label}</span>
                      <b className="bc-t">{z.ist}</b>
                    </li>
                  ))}
                </ul>
              )}
              <p className="tsv-satz">Der Vorstand verhängt keine Strafen. Er gibt weniger frei, das Geld bleibt auf dem Konto.</p>
            </>
          ) : (
            <>
              <div className="tsp-vt">
                <strong className="tsp-grob">{grob ?? "—"}</strong>
                <span>Vertrauen des Vorstands, bei fremden Teams nur grob</span>
              </div>
              <p className="tsv-satz">Ziele, Budgets und Freigabe-Stufen fremder Teams sind nicht öffentlich.</p>
            </>
          )}
        </div>
      </BcPanel>

      {/* ---- Historie (Medaillen: eigener Platz) ---- */}
      <BcPanel className="tsp-hi" titel="Historie" aktionen={<span className="tsm-u">{live ? `${ligaText ?? "Tabelle"} · ${saisonText(live.seasonId, live.seasonName)}` : "Saisons"}</span>}>
        <div className="tsp-in">
          {kopfZeile ? null : (
            <div className="tsp-hk" data-testid="team-historie">
              <div>
                <small>Platz</small>
                <strong className="bc-t">{live?.rank != null ? `${live.rank}.` : "—"}</strong>
                <span>laufende Saison</span>
              </div>
              <div>
                <small>Punkte</small>
                <strong className="bc-t">{live?.points != null ? de(live.points, live.points % 1 === 0 ? 0 : 1) : "—"}</strong>
                <span>diese Saison</span>
              </div>
              <div>
                <small>PP gesamt</small>
                <strong className="bc-t">{data?.allTimePps != null ? de(data.allTimePps, 0) : "—"}</strong>
                <span>{data?.allTimePps != null && data.allTimePps > 0 && data.allTimePpsRank != null && data.allTimePpsTeamCount ? `Rang ${data.allTimePpsRank} von ${data.allTimePpsTeamCount}` : "alle Saisons"}</span>
              </div>
            </div>
          )}
          {historie.length > 0 ? (
            <div className="tsp-verlauf">
            <table className="tsp-tab">
              <thead>
                <tr>
                  <th className="l">Saison</th>
                  <th>Liga</th>
                  <th>Platz</th>
                  <th>Punkte</th>
                  <th title="PP = Leistungspunkte (PPs) der Saison">PP</th>
                </tr>
              </thead>
              <tbody>
                {historie.map((h) => (
                  <tr key={h.seasonId} className={h.isLive ? "live" : undefined}>
                    <td className="l">{saisonText(h.seasonId, h.seasonName)}</td>
                    <td>{h.leagueTier ? formatLeagueTierLabel(h.leagueTier) : "—"}</td>
                    <td className="bc-t">{h.rank != null ? `${h.rank}.` : "—"}</td>
                    <td className="bc-t">{h.points != null ? de(h.points, h.points % 1 === 0 ? 0 : 1) : "—"}</td>
                    <td className="bc-t">{h.pps != null ? de(h.pps, 0) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : (
            <p className="tsv-satz">{data ? "Noch keine abgeschlossene Saison." : "Historie wird geladen …"}</p>
          )}
          <TeamProfilAwardsPlatz teamId={teamId} gameState={gameState} />
        </div>
      </BcPanel>

      {/* ---- Rivalen & Verbuendete ---- */}
      <BcPanel className="tsp-ri" titel="Rivalen & Verbündete" aktionen={<span className="tsm-u">Skala −10 bis +10</span>}>
        <div className="tsp-in">
          {heiss.length ? (
            <>
              <ul className="tsp-derbys" data-testid="team-derby-geschichten">
                {heiss.map((g) => (
                  <li key={g.id}>
                    <button type="button" onClick={() => onOpenTeam(g.id)} title={derbyAnsage(gameState, teamId, g.id)}>
                      <b>{g.gegner}</b>
                      <span className="tsm-tag a" data-testid="team-derby-schild">{g.wort}</span>
                    </button>
                    {g.grund ? <span>{g.grund}</span> : null}
                    {g.pokal ? <span className="tsp-pokal">{g.pokal}</span> : null}
                  </li>
                ))}
              </ul>
              <ul className="tsp-weitere" data-testid="team-beziehungen">
                {weitere.map((g) => (
                  <li key={g.id}>
                    <button type="button" onClick={() => onOpenTeam(g.id)} title={derbyAnsage(gameState, teamId, g.id)}>
                      <span>{g.gegner}</span>
                      <small>{g.wort}</small>
                    </button>
                  </li>
                ))}
                {freundZeilen.map((b) => (
                  <li key={b.teamId} className="is-freund">
                    <button type="button" onClick={() => onOpenTeam(b.teamId)}>
                      <span>{b.teamName}</span>
                      <small>Verbündet +{de(Math.abs(b.value), 0)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : beziehungen.length === 0 ? (
            <p className="tsv-satz">{data ? "Noch keine Beziehungen zu anderen Teams." : "Beziehungen werden geladen …"}</p>
          ) : (
            <ul className={eng ? "tsp-bez is-eng" : "tsp-bez"} data-testid="team-beziehungen">
              {beziehungen.map((b) => (
                <li key={`${b.art}-${b.teamId}`}>
                  <button type="button" onClick={() => onOpenTeam(b.teamId)} title={b.reasons.map((r) => grundText(r, r)).join(" · ") || undefined}>
                    <span className="tsp-bn">
                      <b><NamenLink als="span" onOpen={() => onOpenTeam(b.teamId)} titel={`${b.teamName} · Teamprofil öffnen`}>{b.teamName}</NamenLink></b>
                      <small>{grundText(b.reasons[0], b.shortCode)}</small>
                    </span>
                    <span className="tsp-bt">
                      {derbys.includes(b.teamId) ? (
                        <span className="tsm-tag a" data-testid="team-derby-schild" title={derbyAnsage(gameState, teamId, b.teamId)}>Derby</span>
                      ) : null}
                      {b.art === "derby" || (eng && b.art === "rivale") ? null : (
                        <span className={`tsm-tag ${b.art === "rivale" ? "w" : "g"}`}>
                          {b.art === "rivale" ? "Rivale" : "Verbündet"} {b.value > 0 ? "+" : "−"}
                          {de(Math.abs(b.value), 0)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {derbyRegel && derbys.length === 0 ? null : (
            <p className="tsv-satz" data-testid="team-derby-satz">
              {lebendig ? "Derby heißt das Duell unter Nachbarn. " : null}
              {lebendig ? "Solche Duelle füllen die Arena stärker." : "Ein Derby füllt die Arena stärker."}
              {derbyRegel ? (lebendig ? " Ein Sieg hebt Moral und Fan-Stimmung, eine Niederlage drückt sie." : " Ein Sieg im Derby hebt Moral und Fan-Stimmung stärker, eine Niederlage drückt sie stärker.") : null}
            </p>
          )}
        </div>
      </BcPanel>

      {/* ---- Fans, Arena & Sponsor ---- */}
      <BcPanel className="tsp-fa" titel="Fans, Arena & Sponsor" aktionen={<span className="tsm-u">Name öffentlich · Beträge nur eigenes Team</span>}>
        <div className="tsp-in" data-testid="team-fans-arena-sponsor">
          <div className="tsp-fk">
            {kopfZeile ? null : (
              <div>
                <small>Fanbasis</small>
                <strong className="bc-t">{arena ? zahlTausend(arena.fanbasis) : "—"}</strong>
                <span>{arena ? `Stimmung ${Math.round(arena.stimmung)}` : "ab nächster Saison"}</span>
              </div>
            )}
            <div>
              <small>Arena</small>
              <strong className="bc-t">{arena ? zahlTausend(gesamtPlaetze(arena.plaetze)) : "—"}</strong>
              <span>{auslastung != null ? `${Math.round(auslastung * 100)} % voll` : arena ? "noch kein Heimspiel" : "ab nächster Saison"}</span>
            </div>
            {marketing ? (
              <div title="Teammarke je Saison, geht in die Kasse">
                <small>Teammarke</small>
                <strong className="bc-t">{de(marketing.teammarke)}</strong>
                <span>C je Saison</span>
              </div>
            ) : null}
          </div>
          {arena ? (
            <p className="tsp-pl bc-t" data-testid="team-plaetze">
              Steh {zahlTausend(arena.plaetze.steh)} · Sitz {zahlTausend(arena.plaetze.sitz)} · Loge {zahlTausend(arena.plaetze.loge)}
            </p>
          ) : null}
          <dl className="tsp-dl">
            <div>
              <dt>Sponsor</dt>
              <dd data-testid="team-sponsor-name">{sponsor?.vertrag?.markeName ?? sponsorVertrag?.name ?? "—"}</dd>
            </div>
            {eigenesTeam && sponsor?.vertrag ? (
              <>
                <div>
                  <dt>Vertragsart</dt>
                  <dd>{sponsor.vertrag.vertragsartLabel}</dd>
                </div>
                <div>
                  <dt>Hochrechnung der Saison</dt>
                  <dd className="bc-t">
                    {de(sponsor.vertrag.hochrechnung.saison)} C
                    <small> · {de(gehaltJeSpieltag(sponsor.vertrag.hochrechnung.saison) ?? 0, 2)} <JeSpieltag /></small>
                  </dd>
                </div>
                <div>
                  <dt>Laufzeit</dt>
                  <dd className="bc-t">noch {sponsor.vertrag.restSaisons} {sponsor.vertrag.restSaisons === 1 ? "Saison" : "Saisons"}</dd>
                </div>
              </>
            ) : null}
            {eigenesTeam && gesicht ? (
              <div>
                <dt>Markenbotschafter</dt>
                <dd>
                  <NamenLink className="tsp-link" onOpen={() => onOpenSpieler(gesicht.id)} titel={`${gesicht.name} · Spielerprofil öffnen`}>
                    {gesicht.name}
                  </NamenLink>
                </dd>
              </div>
            ) : null}
          </dl>
          {!eigenesTeam ? <p className="tsv-satz">Beträge von Sponsor, Marketing und Arena sind bei fremden Teams nicht öffentlich.</p> : null}
          {eigenesTeam && onOpenBereich ? (
            <div className="tsp-bereiche">
              <button type="button" className="tsm-knopf" onClick={() => onOpenBereich("sponsor")}>
                Sponsor
              </button>
              <button type="button" className="tsm-knopf" onClick={() => onOpenBereich("marketing")}>
                Marketing
              </button>
              <button type="button" className="tsm-knopf" onClick={() => onOpenBereich("finanzen")}>
                Finanzen
              </button>
            </div>
          ) : null}
        </div>
      </BcPanel>
    </div>
  );
}

function besteZwei(profil: KapitaensProfil) {
  return profil.wirkungen.slice().sort((a, b) => b.stufe - a.stufe).slice(0, 2);
}
