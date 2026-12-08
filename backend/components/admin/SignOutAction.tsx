"use client";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";

import { ADMIN_SIGN_IN } from "@/lib/admin/paths";

/** Ends the web session of the panel only. The app on the phone stays signed in. */
export function SignOutAction({
  className,
  variant,
}: {
  className?: string;
  variant?: "outline";
}) {
  const { signOut } = useClerk();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className={className}
      data-variant={variant}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void signOut({ redirectUrl: ADMIN_SIGN_IN }).catch(() => setBusy(false));
      }}
    >
      {busy ? "Wylogowuję…" : "Wyloguj się"}
    </button>
  );
}
