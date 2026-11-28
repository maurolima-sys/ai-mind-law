import type { Page, Route } from "@playwright/test";

/**
 * Network doubles for Firebase App Check, reCAPTCHA Enterprise and Gemini via
 * Firebase AI Logic. Nothing leaves the machine: every call to Google is
 * answered here, so tests are deterministic and spend no quota.
 */

export type ModelBehaviour = "ok" | 500 | 503;

export type FirebaseDoubles = {
  appCheck?: "ok" | 403;
  models?: Record<string, ModelBehaviour>;
};

export type RecordedCall = { model: string; status: number };

const ANALYSIS = {
  summary: "E2E: the City of Northbridge tender for smart LED street lighting.",
  requirements: [
    {
      description:
        "Hold a valid electrical contractor licence from the State Electrical Safety Board",
      category: "Eligibility",
      mandatory: true,
      confidence: 0.9,
      sourceIndex: 1,
      excerpt:
        "Tenderers must hold a valid electrical contractor licence issued by the State Electrical Safety Board.",
    },
  ],
  deadlines: [],
  specifications: [],
  risks: [],
  missing: ["Estimated contract value"],
  inconsistencies: [],
};

const geminiResponse = (text: string) => ({
  candidates: [
    {
      content: { role: "model", parts: [{ text }] },
      finishReason: "STOP",
      index: 0,
    },
  ],
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10, totalTokenCount: 20 },
});

/** A minimal grecaptcha.enterprise that App Check's provider accepts. */
const RECAPTCHA_STUB = `
  window.grecaptcha = {
    enterprise: {
      ready: (cb) => cb(),
      render: (_container, options) => {
        setTimeout(() => options && options.callback && options.callback(), 0);
        return 0;
      },
      execute: () => Promise.resolve("e2e-recaptcha-token"),
    },
  };
`;

export async function installFirebaseDoubles(page: Page, doubles: FirebaseDoubles = {}) {
  const calls: RecordedCall[] = [];

  await page.route(/https:\/\/www\.(google|gstatic)\.com\/recaptcha\/.*/, (route: Route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: RECAPTCHA_STUB }),
  );

  await page.route(/https:\/\/content-firebaseappcheck\.googleapis\.com\/.*/, (route: Route) => {
    if (doubles.appCheck === 403) {
      return route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: 403, message: "App attestation failed.", status: "PERMISSION_DENIED" },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ token: "e2e-app-check-token", ttl: "3600s" }),
    });
  });

  await page.route(/https:\/\/firebasevertexai\.googleapis\.com\/.*/, (route: Route) => {
    const model = /models\/([^:/?]+)/.exec(route.request().url())?.[1] ?? "unknown";
    const behaviour = doubles.models?.[model] ?? "ok";
    if (behaviour !== "ok") {
      calls.push({ model, status: behaviour });
      return route.fulfill({
        status: behaviour,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: behaviour, message: "E2E simulated error", status: "INTERNAL" },
        }),
      });
    }
    calls.push({ model, status: 200 });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(geminiResponse(JSON.stringify(ANALYSIS))),
    });
  });

  return { calls };
}
