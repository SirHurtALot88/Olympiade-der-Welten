"use client";

import { useMemo } from "react";

import { FoundationShellRouterBody } from "@/app/foundation/FoundationShellRouterBody";
import { FoundationStateProvider } from "@/lib/foundation/foundation-state-context";
import type { FoundationPageClientProps } from "@/lib/foundation/tabs/foundation-page-types";
import { useFoundationShellRouterBodyScope } from "@/lib/foundation/tabs/use-foundation-shell-router-body-scope";
import { useFoundationStateContextValue } from "@/lib/foundation/tabs/use-foundation-state-context-value";

export {
  setFoundationView,
  syncFoundationViewInUrl,
} from "@/app/foundation/foundation-page-client-exports";

export type {
  DisciplineCategoryFilter,
  FacilityId,
  FoundationView,
  FoundationViewId,
  GameFlowView,
  PlayerProfileTabId,
  PlayerTableScope,
  SpecialistWingVariant,
  TeamControlFilter,
  TeamStrategyProfile,
} from "@/app/foundation/foundation-page-client-exports";
import { merkeStandGrundlage, type StandMarke } from "@/lib/persistence/stand-delta/client";
import { FoundationStandNachladen } from "@/app/foundation/FoundationStandNachladen";

export default function FoundationPageClient(props: FoundationPageClientProps) {
  if (props.standNachladen) return <FoundationStandNachladen key={props.initialSaveId ?? ""} seite={props} App={FoundationPageApp} />;
  return <FoundationPageApp {...props} />;
}

function FoundationPageApp(rohProps: FoundationPageClientProps) {
  // Startstand: als JSON-Text von der Seite (schnell zu liefern), hier einmal zum Objekt.
  const { initialPersistenceStateJson } = rohProps;
  const props = useMemo<FoundationPageClientProps>(() => {
    if (!initialPersistenceStateJson) return rohProps;
    const { initialPersistenceStateJson: _text, ...rest } = rohProps;
    void _text;
    const startStand = JSON.parse(initialPersistenceStateJson) as NonNullable<FoundationPageClientProps["initialPersistenceState"]> & { stand?: StandMarke };
    // Umbauplan Schritt 3: die Seite bringt die Kennung ihres Standes mit (nur im Browser merken, nie beim Vorrendern auf dem Server).
    if (typeof window !== "undefined" && startStand.stand?.kennung && startStand.save?.gameState) {
      merkeStandGrundlage(startStand.save.saveId, startStand.stand.kennung, startStand.save.gameState);
    }
    return { ...rest, initialPersistenceState: startStand };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rohProps wechselt nur mit seinen Einzelwerten, der Text bestimmt den Stand
  }, [initialPersistenceStateJson]);
  const foundationShellRouterBodyProps = useFoundationShellRouterBodyScope(props);
  // Verdrahtet den bislang nirgends gemounteten `FoundationStateProvider` UM
  // `FoundationShellRouterBody` herum (nicht darin) — laut Split-Plan die
  // richtige Stelle: der Provider braucht denselben Root-State, den der Body
  // ohnehin schon als Props bekommt (`foundationShellRouterBodyProps` ist
  // `Record<string, any>`, deshalb hier die enge Typisierung über den
  // dedizierten Value-Builder). Ohne diesen Provider lieferte
  // `useFoundationStateOptional()` in tiefer liegenden, ausserhalb des Bodys
  // gerenderten Komponenten (Spieler-/Team-Profil) dauerhaft `null` — mehrere
  // Stellen tragen deshalb eigene Prop-Fallbacks, siehe die Kommentare in
  // `PlayerDetailDrawer.tsx`, `PlayerHeroNewLook.tsx` und `TeamProfileNewLook.tsx`.
  const foundationStateContextValue = useFoundationStateContextValue({
    gameState: foundationShellRouterBodyProps.gameState,
    setGameState: foundationShellRouterBodyProps.setGameState,
    activeSaveId: foundationShellRouterBodyProps.activeSaveId,
    activeSaveName: foundationShellRouterBodyProps.activeSaveName,
    foundationSaveMode: foundationShellRouterBodyProps.foundationSaveMode,
    readMeta: foundationShellRouterBodyProps.readMeta,
    selectedTeamId: foundationShellRouterBodyProps.selectedTeamId,
    activeManagerTeamId: foundationShellRouterBodyProps.activeManagerTeamId,
    isFoundationBootstrapState: foundationShellRouterBodyProps.isFoundationBootstrapState,
    foundationManageableTeamIds: foundationShellRouterBodyProps.foundationManageableTeamIds,
    loadSave: foundationShellRouterBodyProps.loadSave,
    reloadLiveSeasonState: foundationShellRouterBodyProps.reloadLiveSeasonState,
  });
  return (
    <FoundationStateProvider value={foundationStateContextValue}>
      <FoundationShellRouterBody {...foundationShellRouterBodyProps} />
    </FoundationStateProvider>
  );
}
