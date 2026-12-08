import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/features/admin/auth";
import { initials } from "@/lib/admin/presenceRules";

/** Header, search and menu around every panel page. Pages check the account again. */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage();
  const name = admin.displayName?.trim() || admin.email;

  return (
    <AdminShell adminName={name} adminEmail={admin.email} adminInitial={initials(name).slice(0, 1)}>
      {children}
    </AdminShell>
  );
}
