import { Suspense, type ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/features/admin/auth";
import { countNewFeedback } from "@/features/admin/feedback";
import { newFeedbackLabel } from "@/lib/admin/feedbackRules";
import { initials } from "@/lib/admin/presenceRules";

import { TechNavSlot } from "./techSlots";

/** Header, search and menu around every panel page. Pages check the account again. */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage();
  const name = admin.displayName?.trim() || admin.email;
  const newFeedback = await countNewFeedback();

  return (
    <AdminShell
      adminName={name}
      adminEmail={admin.email}
      adminInitial={initials(name).slice(0, 1)}
      newFeedback={{ count: newFeedback, label: newFeedbackLabel(newFeedback) }}
      techMark={
        <Suspense fallback={null}>
          <TechNavSlot />
        </Suspense>
      }
    >
      {children}
    </AdminShell>
  );
}
