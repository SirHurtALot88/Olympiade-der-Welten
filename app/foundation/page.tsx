import { redirect } from "next/navigation";
import { isAuthEnabled } from "@/lib/auth/config";
import FoundationPageClient from "@/app/foundation/FoundationPageClient";
import { normalizeFoundationViewParam } from "@/lib/foundation/foundation-view-routing";
import { ersterStringParam } from "@/lib/foundation/searchparam-utils";
import { loadFoundationInitialPersistenceStateJson } from "@/lib/persistence/foundation-state-read";
import { getSessionUser, resolveSessionOwnerId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type FoundationPageProps = {
  // Next.js liefert fuer jeden Suchparameter in Wahrheit `string | string[] | undefined` (ein
  // wiederholter Query-Key wie `?saveId=a&saveId=b` ergibt ein Array) -- diese Typen behaupteten
  // bislang faelschlich immer `string`.
  searchParams?: Promise<{
    source?: string | string[];
    team?: string | string[];
    saveId?: string | string[];
    saveMode?: string | string[];
    view?: string | string[];
  }>;
};

export default async function FoundationPage({ searchParams }: FoundationPageProps) {
  // Vor jedem Laden selbst prüfen (27.12.).
  if (isAuthEnabled() && !(await getSessionUser())) redirect("/login");

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const source = ersterStringParam(resolvedSearchParams?.source);
  const team = ersterStringParam(resolvedSearchParams?.team);
  const saveId = ersterStringParam(resolvedSearchParams?.saveId);
  const saveMode = ersterStringParam(resolvedSearchParams?.saveMode);
  const initialView = normalizeFoundationViewParam(ersterStringParam(resolvedSearchParams?.view));
  const initialReadSource = source === "prisma" ? "prisma" : "sqlite";

  // Identitaets-Verdrahtung (Phase 1, nur bei OLY_AUTH_ENABLED=1): die echte
  // Owner-ID der eingeloggten Person seedet activeOwnerId im Client-State, statt
  // dass jeder Browser auf den hartcodierten Chris-Default zurueckfaellt.
  const initialActiveOwnerId = await resolveSessionOwnerId();

  // Ladezeit (31.12.): Der Spielstand steckt nicht mehr in der Seite, der Browser holt ihn selbst (FoundationStandNachladen).
  // Eingebettet waren es 48 MB HTML und rund 2 s Rechenzeit je Aufruf. Rückweg nur Server: OLY_SEITE_STAND=eingebettet.
  const eingebettet = process.env.OLY_SEITE_STAND === "eingebettet";
  const initialPersistenceStateJson =
    initialReadSource === "sqlite" && eingebettet
      ? loadFoundationInitialPersistenceStateJson({
          saveId,
          saveMode,
          // Per-user active-save scoping: resolve THIS session's active save (auth on),
          // otherwise null -> unchanged global active-save behavior.
          ownerId: initialActiveOwnerId,
        })
      : null;

  return (
    <FoundationPageClient
      initialReadSource={initialReadSource}
      initialSelectedTeamId={team ?? null}
      initialSaveId={saveId ?? null}
      initialView={initialView}
      initialPersistenceStateJson={initialPersistenceStateJson}
      initialActiveOwnerId={initialActiveOwnerId}
      standNachladen={initialReadSource === "sqlite" && !eingebettet}
      initialSaveMode={saveMode ?? null}
    />
  );
}
