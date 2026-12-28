import { redirect } from "next/navigation";

/** Alter Platz der Seite; „Einstellen“ ist seit 28.12.2026 ein eigener Bereich. */
export default function Page() {
  redirect("/einstellen");
}
