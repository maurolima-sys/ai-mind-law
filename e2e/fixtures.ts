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
  (function () {
    var callbacks = {};
    var next = 0;
    window.grecaptcha = {
      enterprise: {
        ready: function (cb) { cb(); },
        render: function (_container, options) {
          var id = next++;
          callbacks[id] = options || {};
          return id;
        },
        // Like the real API: the widget's success callback runs before the
        // token promise resolves (App Check checks that state right after).
        execute: function (id) {
          var options = callbacks[id] || {};
          if (typeof options.callback === "function") options.callback("e2e-recaptcha-token");
          return Promise.resolve("e2e-recaptcha-token");
        },
      },
    };
  })();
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

/**
 * Builds a small, valid one-page PDF with fictional tender text, so tests
 * need no real document (PDFs are git-ignored and absent on CI).
 */
export function fictionalTenderPdf(lines: string[]): Buffer {
  // PDF string literals escape backslash and parentheses.
  const escape = (text: string) => text.replace(/[\\()]/g, (c) => "\\" + c);
  const stream = [
    "BT /F1 12 Tf 72 720 Td 16 TL",
    ...lines.map((line) => `(${escape(line)}) Tj T*`),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}
