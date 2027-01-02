"use client";

/**
 * GROSSES SPIELERPROFIL ÜBER DEM DRAFT (19.11., Chris: „ich meine das große spielerprofil wo man seine diszis sieht und wie
 * gut er ungefähr ist“). Es ist DIESELBE Komponente wie die Profilseite (`SpielerprofilSeite`, Neubau nach Mockup #1586) mit
 * denselben Daten (`buildHydratedPlayerDrawerData`, wie Kader und Transfermarkt sie holen) — nur als Overlay statt als
 * Ansichtswechsel: die Draft-Seite bleibt stehen, Schließen bringt exakt zurück, nichts wird abgebrochen. Der Scouting-Nebel
 * gilt im Profil selbst (unscharfe Spannen statt exakter Werte). Vertragsaktionen (Verlängern/Verkaufen) gibt es im Draft nicht;
 * stattdessen steht oben „Verhandeln“, wenn man am Zug ist.
 */
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { sichtbareProfilReiter, type PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { scoutBerichtReiterFuer } from "@/lib/scouting/scout-bericht-reiter";
import { vertragsStandVon } from "@/lib/foundation/vertrags-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import "./grosses-profil.css";
import { laufzeitAuswahlText, saisonsText } from "@/lib/contracts/vertragsende";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";

const SpielerprofilSeite = dynamic(() => import("@/app/foundation/spielerprofil/SpielerprofilSeite"), { ssr: false, loading: () => null });

/** Was das große Profil vom Spielstand braucht (Draft: aus den Host-Props, Transfermarkt: aus `profilHost`). */
export type ProfilHost = {
  gameState: GameState;
  activeSaveId: string;
  readMetaSource: "sqlite" | "prisma";
  foundationManageableTeamIds: string[];
  effectiveActiveOwnerId: string;
};

/**
 * Pick aus dem Profil (Chris 07.12.): erst picken, bei Erfolg das Profil schließen (man sieht, wie der Draft weitergeht), bei
 * Fehler offen lassen. `onPicken` meldet Erfolg als `true`/`undefined` oder Misserfolg als `false`; ein Wurf zählt als Fehler.
 */
export async function pickeAusProfil(
  onPicken: (playerId: string, name: string) => boolean | void | Promise<boolean | void>,
  onZu: () => void,
  playerId: string,
  name: string,
): Promise<boolean> {
  let ok = false;
  try {
    ok = (await onPicken(playerId, name)) !== false;
  } catch {
    ok = false;
  }
  if (ok) onZu();
  return ok;
}

/** Gehalt im Draft: die gebuchte Zahl, oder (Stempel `draftGehaltSpanne`) nur eine Spanne. */
export type DraftGehalt = number | { von: number; bis: number; exakt: boolean } | null | undefined;

/**
 * Draft: ein noch freier Spieler hat kein Vertragsgehalt. Das Profil zeigt dann genau das, was der Pick bucht (dieselbe Zahl wie im
 * Brett, dort fuer alle sichtbar), auch bei der Zeile „Marktübliches Gehalt“ (verhandelt wird erst am Tisch, Stempel `draftVerhandlung`).
 */
export function mitDraftGehalt(data: PlayerDetailDrawerData, draftGehalt: DraftGehalt): PlayerDetailDrawerData {
  // Eine Spanne kommt auch für gepickte Spieler fremder Teams an (23.12.): sonst zeigte das Profil, was „Alle Picks“ verdeckt.
  if (draftGehalt == null || (data.teamId && typeof draftGehalt === "number")) return data;
  if (typeof draftGehalt !== "number") return { ...data, salary: null, normalSalary: null, gehaltSpanne: draftGehalt };
  return { ...data, salary: draftGehalt, normalSalary: draftGehalt };
}

export function GrossesProfil({
  hostProps,
  playerId,
  darfPicken,
  onPicken,
  onWechsel,
  onZu,
  zuLabel = "← Zurück zum Draft",
  testidPrefix = "draft-profil",
  aktionHinweis,
  draftGehalt,
  draftLaufzeit,
  draftLaufzeitFaktor = 1,
}: {
  hostProps: ProfilHost;
  playerId: string;
  darfPicken: boolean;
  onPicken?: (playerId: string, name: string) => boolean | void | Promise<boolean | void>;
  onWechsel: (playerId: string) => void;
  onZu: () => void;
  zuLabel?: string;
  testidPrefix?: string;
  aktionHinweis?: string;
  /** Nur im Draft: Gehalt, das der Pick dieses Spielers bucht (`mitDraftGehalt`). */
  draftGehalt?: DraftGehalt;
  /** Nur im Draft mit wählbarer Länge: die Länge, die der Knopf hier bucht, und ihr Gehaltsfaktor gegenüber der Anzeige. */
  draftLaufzeit?: number | null;
  draftLaufzeitFaktor?: number;
}) {
  const { gameState, activeSaveId } = hostProps;
  const draftVertrag =
    draftLaufzeit != null ? saisonsText(draftLaufzeit) : draftLaufzeitAktivFuer(gameState) ? "Wunschlänge des Spielers" : laufzeitAuswahlText(gameState, 1);
  const aufschlag = Math.round((draftLaufzeitFaktor - 1) * 1000) / 10;
  const gehaltBasis = draftGehalt != null && typeof draftGehalt !== "number" ? "Gehalt innerhalb der Spanne" : "Gehalt wie angezeigt";
  const gehaltWort = aufschlag === 0 ? gehaltBasis : `${gehaltBasis}, ${aufschlag > 0 ? "+" : "−"}${String(Math.abs(aufschlag)).replace(".", ",")} % für die Länge`;
  // DRAFT_VERHANDLUNG (24.12.): dann öffnet der Knopf den Verhandlungstisch, Gehalt und Länge stehen noch nicht fest.
  const verhandlung = draftVerhandlungAktivFuer(gameState);
  const hinweisImDraft = aktionHinweis ?? (verhandlung ? "Im Draft verhandelst du beim Pick: Gehalt, Laufzeit und Vertragsform. Die Ablöse ist fest." : `Im Draft gibt es nur den Pick — Draft-Vertrag: ${draftVertrag}, ${gehaltWort}.`);
  const nebelAus = isScoutingNebelAus(gameState);
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const [geladen, setGeladen] = useState<{ id: string; data: PlayerDetailDrawerData } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [tab, setTab] = useState<PlayerProfileTabId>("overview");
  const [startDisziplin, setStartDisziplin] = useState<string | null>(null);
  const [pickLaeuft, setPickLaeuft] = useState(false);
  const [pickFehler, setPickFehler] = useState<string | null>(null);

  // W8 (22.12.): nach Kauf, Verkauf oder Verlängerung neu laden, sonst zeigt das offene Blatt weiter den alten Vertrag („vertragslos“).
  const vertragsStand = vertragsStandVon(gameState, playerId);

  useEffect(() => {
    let abgebrochen = false;
    void (async () => {
      try {
        const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
        const data = await buildHydratedPlayerDrawerData({
          gameState,
          playerId,
          activePlayerId: null,
          source: hostProps.readMetaSource,
          manageableTeamIds: [...hostProps.foundationManageableTeamIds],
          saveId: activeSaveId,
          // Dieselbe Sichtstufe wie das Brett (19.11.): der globale Entwickler-Schalter zeigt sonst jeden Spieler exakt. Ein Spieler
          // des eigenen Teams bleibt exakt (die Sichtregel kennt ihn), ebenso bei ausgeschaltetem Nebel.
          fogErzwingen: !nebelAus,
        });
        if (abgebrochen) return;
        if (data) {
          setFehler(null);
          setGeladen({ id: playerId, data });
        } else setFehler("Der Spieler konnte nicht geladen werden.");
      } catch {
        if (!abgebrochen) setFehler("Der Spieler konnte nicht geladen werden.");
      }
    })();
    return () => {
      abgebrochen = true;
    };
    // Beim Öffnen laden, nicht bei jedem Draft-Tick (wie das Kurzprofil).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, vertragsStand]);

  useEffect(() => {
    function beiTaste(e: KeyboardEvent) {
      // Rücktaste wie Escape (Chris 22.12.): über dem offenen Blatt greift die Zurück-Taste der Shell nicht. In Eingabefeldern bleibt sie Löschen.
      const ziel = e.target;
      const tippt = ziel instanceof HTMLElement && (ziel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ziel.tagName));
      if (e.key === "Escape" || (e.key === "Backspace" && !tippt)) {
        e.preventDefault();
        onZu();
      }
    }
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [onZu]);

  const data = geladen && geladen.id === playerId ? mitDraftGehalt(geladen.data, draftGehalt) : null;
  return (
    <div className="drf-profil" role="dialog" aria-modal="true" aria-label="Spielerprofil" data-testid={testidPrefix}>
      <div className="drf-profil-leiste">
        <button type="button" className="knopf" onClick={onZu} data-testid={`${testidPrefix}-zu`}>{zuLabel}</button>
        {darfPicken && onPicken ? (
          <button
            type="button"
            className="knopf haupt"
            disabled={pickLaeuft}
            onClick={() => {
              setPickLaeuft(true);
              setPickFehler(null);
              void pickeAusProfil(onPicken, onZu, playerId, data?.name ?? "Spieler").then((ok) => {
                setPickLaeuft(false);
                if (!ok) setPickFehler("Pick nicht möglich — das Profil bleibt offen, der Grund steht in der Meldung unten rechts.");
              });
            }}
            data-testid={`${testidPrefix}-picken`}
          >
            {verhandlung ? "Verhandeln" : <>Picken · Draft-Vertrag {draftVertrag}, {gehaltWort}</>}
          </button>
        ) : (
          <small>{onPicken ? "Du bist gerade nicht am Zug." : ""}</small>
        )}
        {pickFehler ? <small role="alert" data-testid={`${testidPrefix}-pickfehler`} style={{ color: "var(--warn, #ff7a6e)" }}>{pickFehler}</small> : null}
        {/* Reiter des Profils: im App-Profil stehen sie im Band der Shell, hier gehört das Band dem Draft — eigene kleine Leiste. */}
        <nav className="drf-profil-reiter" aria-label="Profil-Reiter" data-testid={`${testidPrefix}-reiter`}>
          {sichtbareProfilReiter(Boolean(gameState?.seasonState?.spielerBeziehungen), gameState ? persoenlichkeitsRegelFuer(gameState) === "neu" : false, scoutBerichtReiterFuer(gameState, betrachterTeamId, playerId), Boolean(gameState?.seasonState?.skillBaum)).map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? "an" : ""} onClick={() => setTab(t.id)} data-testid={`${testidPrefix}-reiter-${t.id}`}>
              {t.label}
            </button>
          ))}
        </nav>
      </div>
      <div className="drf-profil-koerper">
        {data ? (
          <SpielerprofilSeite
            key={data.playerId}
            data={data}
            activeTab={tab}
            onTabChange={setTab}
            onNavigatePlayer={onWechsel}
            ownerId={hostProps.effectiveActiveOwnerId}
            startDisziplin={startDisziplin}
            onStartDisziplin={setStartDisziplin}
            training={{ row: null, modeOptions: [], readOnly: true }}
            aktionen={{ darfHandeln: false, grundGesperrt: hinweisImDraft }}
          />
        ) : (
          <div className="gp-leerzeile">{fehler ?? "Spielerprofil wird geladen …"}</div>
        )}
      </div>
    </div>
  );
}
