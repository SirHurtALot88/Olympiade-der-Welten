import { redirect } from "next/navigation";

/** Die Seite wohnt seit 18.12.2026 unter Anzeigen; die alte Adresse leitet um (Lesezeichen). */
export default function Page() {
  redirect("/anzeigen/ladenhueter-werbung");
}
