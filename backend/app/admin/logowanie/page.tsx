import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";

import { adminSessionState } from "@/features/admin/auth";
import { ADMIN_HOME, ADMIN_NO_ACCESS } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Logowanie" };

/** Clerk's sign-in, the same accounts as in the app. No sign-up: accounts come from the app. */
export default async function AdminSignInPage() {
  const state = await adminSessionState();
  if (state === "admin") redirect(ADMIN_HOME);
  if (state === "not-admin") redirect(ADMIN_NO_ACCESS);

  return (
    <main className="adm-single">
      <div className="adm-single-brand">
        <Image src="/icon-192.png" alt="" width={48} height={48} priority />
        <span>
          <strong>Kangur</strong> Panel
        </span>
      </div>
      <SignIn routing="hash" withSignUp={false} fallbackRedirectUrl={ADMIN_HOME} />
    </main>
  );
}
