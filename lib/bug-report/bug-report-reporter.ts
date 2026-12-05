import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import type { BugReportReporter } from "@/lib/bug-report/bug-report-service";

/**
 * Wer meldet. Bewusst NUR serverseitig aus dem signierten Session-Cookie — wuerde der Client den
 * Namen mitschicken, koennte ihn jeder Request frei behaupten. Gilt fuer die Flagge und fuer die
 * automatischen Meldungen gleich (nie hart ein Name, immer die Sitzung).
 *
 * Der Login ist optional (`OLY_AUTH_ENABLED`). Ist er aus, gibt es keinen Benutzer — das ist etwas
 * anderes als "niemand angemeldet" und wird deshalb unterschieden.
 */
export async function resolveReporter(): Promise<BugReportReporter> {
  if (!isAuthEnabled()) {
    return { username: null, displayName: null, ownerId: null, source: "auth_disabled" };
  }
  try {
    const user = await getSessionUser();
    if (!user) {
      return { username: null, displayName: null, ownerId: null, source: "not_logged_in" };
    }
    return { username: user.username, displayName: user.displayName, ownerId: user.ownerId, source: "session" };
  } catch {
    // Ausserhalb eines Requests (Hintergrund, Instrumentierung) gibt es keine Cookies zu lesen.
    return { username: null, displayName: null, ownerId: null, source: "not_logged_in" };
  }
}
