"use client";

import { useCallback, useRef, useState } from "react";
import type {
  UpdateWaitlistOperationalSettingsInput,
  WaitlistOperationalSettingsSnapshot,
} from "@/data/waitlistTypes";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import {
  fetchWaitlistOperationalSettings,
  updateWaitlistOperationalSettings,
} from "../api";
import { formatWaitlistTimestamp } from "../waitlistStatus";

export default function WaitlistOperationalControls() {
  const [snapshot, setSnapshot] = useState<WaitlistOperationalSettingsSnapshot | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (isStale: () => boolean = () => false) => {
    setLoading(true);
    setError(null);
    const result = await fetchWaitlistOperationalSettings();
    if (isStale()) return;
    setLoading(false);
    if (!result.data) {
      setSnapshot(null);
      setError(result.error ?? "Failed to load waitlist operational settings.");
      return;
    }
    setSnapshot(result.data);
  }, []);

  useLoadedAsync(async (isStale) => {
    const result = await fetchWaitlistOperationalSettings();
    if (isStale()) return;
    setLoading(false);
    if (!result.data) {
      setSnapshot(null);
      setError(result.error ?? "Failed to load waitlist operational settings.");
      return;
    }
    setSnapshot(result.data);
  }, []);

  const pendingUpdateRef = useRef<UpdateWaitlistOperationalSettingsInput | null>(null);
  const { run: runSaveSettings, busy: saving } = useExclusiveAsync(async () => {
    const body = pendingUpdateRef.current;
    if (!body) return;
    setError(null);
    setNotice(null);
    const result = await updateWaitlistOperationalSettings(body);
    if (!result.data) {
      setError(result.error ?? "Failed to update waitlist operational settings.");
      if (result.status === 409) await load();
      return;
    }
    setSnapshot(result.data);
    setNotice("Waitlist operational settings saved.");
  });

  const toggle = (field: "registrationEnabled" | "confirmationEmailsEnabled") => {
    if (!snapshot) return;
    pendingUpdateRef.current = {
      [field]: !snapshot[field],
      expectedVersions: snapshot.versions,
    } as UpdateWaitlistOperationalSettingsInput;
    void runSaveSettings();
  };

  return (
    <section
      aria-labelledby="waitlist-operational-controls-heading"
      className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Operations
          </p>
          <h2
            id="waitlist-operational-controls-heading"
            className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
          >
            Waitlist controls
          </h2>
          <p className="mt-0.5 text-caption text-muted-foreground">
            These authenticated controls are persisted in platform runtime settings and
            applied by the Backend API immediately.
          </p>
        </div>
        <span className="text-caption text-muted-foreground">
          {snapshot
            ? `Checked ${formatWaitlistTimestamp(snapshot.checkedAt)}`
            : loading
              ? "Loading…"
              : ""}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-admin-danger/30 bg-surface px-3 py-2 text-small text-admin-danger"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mt-3 rounded-lg border border-admin-success/30 bg-surface px-3 py-2 text-small text-foreground"
        >
          {notice}
        </p>
      ) : null}

      {loading && !snapshot ? (
        <p className="mt-4 text-small text-muted-foreground">
          Loading waitlist controls…
        </p>
      ) : snapshot ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <article className="rounded-lg border border-border p-3.5">
            <p className="text-caption text-muted-foreground">Waitlist registration</p>
            <p className="mt-1 text-body font-semibold text-foreground">
              {snapshot.registrationEnabled ? "Open" : "Closed"}
            </p>
            <p className="mt-1 text-caption text-muted-foreground">
              Controls whether new customers can register. Closing does not delete
              existing registrations.
            </p>
            <button
              type="button"
              className="mt-3 rounded-control border border-border px-3 py-2 text-small font-semibold text-foreground disabled:opacity-50"
              disabled={saving}
              onClick={() => toggle("registrationEnabled")}
            >
              {snapshot.registrationEnabled
                ? "Close waitlist registration"
                : "Open waitlist registration"}
            </button>
          </article>

          <article className="rounded-lg border border-border p-3.5">
            <p className="text-caption text-muted-foreground">Confirmation emails</p>
            <p className="mt-1 text-body font-semibold text-foreground">
              {snapshot.confirmationEmailsEnabled ? "Enabled" : "Disabled"}
            </p>
            <p className="mt-1 text-caption text-muted-foreground">
              When disabled, new registrations are still saved but no confirmation email
              is sent. Existing delivery records are preserved.
            </p>
            <button
              type="button"
              className="mt-3 rounded-control border border-border px-3 py-2 text-small font-semibold text-foreground disabled:opacity-50"
              disabled={saving}
              onClick={() => toggle("confirmationEmailsEnabled")}
            >
              {snapshot.confirmationEmailsEnabled
                ? "Disable confirmation emails"
                : "Enable confirmation emails"}
            </button>
          </article>
        </div>
      ) : null}
    </section>
  );
}
