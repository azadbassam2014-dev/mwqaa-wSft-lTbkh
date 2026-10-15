---
name: Gemini model availability
description: Provider-model compatibility can vary by API key and user eligibility.
---

Google's Gemini API release notes state that `gemini-1.5-flash` was shut down on September 29, 2025. A retry cannot restore a retired model; check the current official model list and deprecation schedule before configuring one. The stable `gemini-3.5-flash-lite` was listed without a shutdown date on October 15, 2026.

**Why:** The assistant previously targeted a retired model, which would continue failing regardless of transient-error retries.

**How to apply:** For direct REST calls, use an active model ID, retry only transient network/server/rate-limit failures, and never log or return the API key. Verify the exact `generateContent` call when the key can be tested safely.

Source: [Google Gemini API release notes](https://ai.google.dev/gemini-api/docs/changelog) and [model deprecations](https://ai.google.dev/gemini-api/docs/deprecations).