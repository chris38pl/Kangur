import Link from "@/components/admin/PanelLink";

import { ADMIN_HOME } from "@/lib/admin/paths";

/** A card address with an id that is not in the database (any more). */
export default function AdminNotFound() {
  return (
    <div className="adm-page-head">
      <div>
        <h1>Nie ma tu nic</h1>
        <p>
          Tej osoby albo tego domu nie ma w bazie. Konto mogło zostać usunięte.{" "}
          <Link href={ADMIN_HOME}>Wróć do przeglądu</Link>
        </p>
      </div>
    </div>
  );
}
