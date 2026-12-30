import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import {
  handleWaitlistOperationalSettingsGet,
  handleWaitlistOperationalSettingsPatch,
} from "../src/lib/bff/waitlistHandlers.ts";
import { validateWaitlistOperationalSettingsPayload } from "../src/lib/bff/waitlistResponseValidation.ts";
import WaitlistOperationalControls from "../src/waitlist/components/WaitlistOperationalControls.tsx";

const TIMESTAMP = "2027-01-10T12:00:00.000Z";

function snapshot(registrationEnabled = true, confirmationEmailsEnabled = true) {
  return {
    registrationEnabled,
    confirmationEmailsEnabled,
    versions: { registrationEnabled: 2, confirmationEmailsEnabled: 1 },
    states: {
      registrationEnabled: {
        value: registrationEnabled,
        source: "database" as const,
        version: 2,
        restartRequired: false as const,
      },
      confirmationEmailsEnabled: {
        value: confirmationEmailsEnabled,
        source: "database" as const,
        version: 1,
        restartRequired: false as const,
      },
    },
    audit: { outcome: "updated" as const, changes: [] },
    checkedAt: TIMESTAMP,
  };
}

describe("Phase 24 admin waitlist operational controls", () => {
  it("validates and forwards the settings GET through the admin BFF", async () => {
    const data = snapshot(false, true);
    expect(validateWaitlistOperationalSettingsPayload(data)).toEqual(data);
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await handleWaitlistOperationalSettingsGet({
      fetch,
      parse: parseBackendJson,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data });
    expect(fetch).toHaveBeenCalledWith("/api/v1/admin/waitlist/settings");
  });

  it("forwards a strict admin settings PATCH and rejects unknown fields locally", async () => {
    const updated = snapshot(false, false);
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: updated }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const request = new Request("http://localhost/api/waitlist/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationEnabled: false,
        confirmationEmailsEnabled: false,
        expectedVersions: { registrationEnabled: 2, confirmationEmailsEnabled: 1 },
      }),
    });
    const response = await handleWaitlistOperationalSettingsPatch(request, {
      fetch,
      parse: parseBackendJson,
    });
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/admin/waitlist/settings",
      expect.objectContaining({ method: "PATCH" }),
    );

    const badRequest = new Request("http://localhost/api/waitlist/settings", {
      method: "PATCH",
      body: JSON.stringify({ secret: "must-not-pass" }),
    });
    const bad = await handleWaitlistOperationalSettingsPatch(badRequest, {
      fetch,
      parse: parseBackendJson,
    });
    expect(bad.status).toBe(400);
  });

  it("rejects contradictory settings payloads and renders controls without exposing secrets", () => {
    expect(() =>
      validateWaitlistOperationalSettingsPayload({
        ...snapshot(true, true),
        registrationEnabled: false,
      }),
    ).toThrow();
    const html = renderToStaticMarkup(createElement(WaitlistOperationalControls));
    expect(html).toContain("Waitlist controls");
    expect(html).not.toContain("RESEND_API_KEY");
  });
});
