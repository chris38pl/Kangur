import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";

import { SignOutAction } from "@/components/admin/SignOutAction";
import { adminSessionState } from "@/features/admin/auth";
import { ADMIN_HOME, ADMIN_SIGN_IN } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Brak dostępu" };

/** A signed-in account that is not an ADMIN: say so and offer another account. */
export default async function AdminNoAccessPage() {
  const state = await adminSessionState();
  if (state === "signed-out") redirect(ADMIN_SIGN_IN);
  if (state === "admin") redirect(ADMIN_HOME);

  return (
    <main className="adm-single">
      <div className="adm-single-brand">
        <Image src="/icon-192.png" alt="" width={48} height={48} priority />
        <span>
          <strong>Kangur</strong> Panel
        </span>
      </div>
      <div className="adm-single-card">
        <h1>To konto nie ma dostępu</h1>
        <p>
          Panel otwiera się tylko na koncie administratora Kangura. Wyloguj się i zaloguj tym
          kontem, którego używasz w aplikacji.
        </p>
        <SignOutAction className="adm-button" />
      </div>
    </main>
  );
}
