import { describe, expect, it } from "vitest";

import { isAppCheckThrottledError, isRetryableFirebaseAiError } from "@/lib/services/firebaseAi";

// Captured from an E2E run where the App Check exchange answered 403
// ("App attestation failed"). The Firebase SDK reports it as
// appCheck/fetch-status-error inside an AI error, then throttles App Check in
// that browser for up to 24 hours. Users saw this raw text instead of the
// message that tells them how to get past the lockout.
const rejected403 = Object.assign(
  new Error(
    "AI: Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/p/models/gemini-3.8-flash:generateContent: AppCheck: Fetch server returned an HTTP error status. HTTP status: 403. (appCheck/fetch-status-error). (AI/error)",
  ),
  { code: "AI/error" },
);

describe("App Check rejection", () => {
  it("is recognised as the App Check lockout", () => {
    expect(isAppCheckThrottledError(rejected403)).toBe(true);
  });

  it("is recognised when the App Check error is the cause", () => {
    const cause = Object.assign(
      new Error("AppCheck: Fetch server returned an HTTP error status. HTTP status: 403."),
      {
        code: "appCheck/fetch-status-error",
      },
    );
    expect(
      isAppCheckThrottledError(Object.assign(new Error("AI: request failed"), { cause })),
    ).toBe(true);
  });

  it("is not retried against the next model", () => {
    expect(isRetryableFirebaseAiError(rejected403)).toBe(false);
  });

  // Real visitors (reCAPTCHA provider) see these instead of fetch-status-error.
  it.each([
    "AI: Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/p/models/gemini-3.8-flash:generateContent: AppCheck: 403 error. Attempts allowed again after 01d:00m:00s (appCheck/initial-throttle). (AI/error)",
    "AI: Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/p/models/gemini-3.8-flash:generateContent: AppCheck: ReCAPTCHA error. (appCheck/recaptcha-error). (AI/error)",
  ])("recognises %s", (message) => {
    expect(isAppCheckThrottledError(Object.assign(new Error(message), { code: "AI/error" }))).toBe(
      true,
    );
  });

  it("does not treat ordinary model errors as App Check", () => {
    expect(
      isAppCheckThrottledError(new Error("Error fetching request: [500 Internal Server Error]")),
    ).toBe(false);
  });
});
