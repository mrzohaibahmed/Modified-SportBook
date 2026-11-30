"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/api-client";
import { showError, showSuccess } from "@/lib/toast";

/**
 * Suspend / reactivate a player or owner account.
 * @param {{ user: { id: string, name?: string, status: string }, onChange: (status: string) => void }} props
 */
export function SuspendUserButton({ user, onChange }) {
  const [busy, setBusy] = useState(false);
  const isSuspended = user?.status === "suspended";

  const toggle = async () => {
    if (!user?.id) return;
    let reason = "";
    if (!isSuspended) {
      const answer = window.prompt(
        `Suspend ${user.name || "this account"}? They will be signed out and blocked immediately.\n\nReason (optional):`
      );
      if (answer === null) return; // cancelled
      reason = answer;
    }

    setBusy(true);
    try {
      const res = await authFetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ suspended: !isSuspended, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.message || "Failed to update the account.");
        return;
      }
      showSuccess(data.message);
      onChange?.(data.user?.status || (isSuspended ? "active" : "suspended"));
    } catch (error) {
      console.error("Suspend user failed", error);
      showError("Failed to update the account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      onClick={toggle}
      disabled={busy}
      variant="outline"
      className={
        isSuspended
          ? "w-full border-green-200 bg-white font-semibold text-green-700 hover:bg-green-50"
          : "w-full border-red-200 bg-white font-semibold text-red-600 hover:bg-red-50"
      }
    >
      {busy ? "Saving…" : isSuspended ? "Reactivate account" : "Suspend account"}
    </Button>
  );
}
