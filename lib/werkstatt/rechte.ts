import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";

/** Nur Chris darf ändern, andere dürfen ansehen (Chris, 26.12.). Lokal ohne Anmeldung ist man Chris. */
export async function darfWerkstattAendern(): Promise<boolean> {
  return (await resolveAuthoritativeWriteOwnerId()) === DEFAULT_ACTIVE_OWNER_ID;
}
