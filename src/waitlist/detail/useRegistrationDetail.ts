"use client";

import { useCallback, useState } from "react";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import { fetchWaitlistRegistration } from "../api";
import { loadWaitlistRegistrationDetail } from "../waitlistLoad";

export function useRegistrationDetail(registrationId: string) {
  const [registration, setRegistration] = useState<WaitlistRegistrationDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadRegistration = useCallback(
    async (
      isStale: () => boolean = () => false,
      mode: "initial" | "refresh" = "initial",
    ) => {
      if (mode === "initial") {
        setLoading(true);
      }
      setLoadError(null);
      setErrorStatus(null);

      const result = await loadWaitlistRegistrationDetail({
        registrationId,
        fetchDetail: fetchWaitlistRegistration,
      });

      if (isStale()) return;

      if (mode === "initial") {
        setLoading(false);
      }
      if (!result.data) {
        if (mode === "initial") {
          setRegistration(null);
        }
        setLoadError(result.error);
        setErrorStatus(result.status ?? null);
        return;
      }
      setRegistration(result.data);
    },
    [registrationId],
  );

  useLoadedAsync(
    async (isStale) => {
      await loadRegistration(isStale, "initial");
    },
    [loadRegistration],
  );

  const { run: retryLoad, busy: retrying } = useExclusiveAsync(async () => {
    await loadRegistration(undefined, "initial");
  });

  const { run: refresh, busy: refreshing } = useExclusiveAsync(async () => {
    await loadRegistration(undefined, "refresh");
  });

  return {
    registration,
    loading,
    loadError,
    errorStatus,
    retryLoad,
    retrying,
    refresh,
    refreshing,
  };
}
