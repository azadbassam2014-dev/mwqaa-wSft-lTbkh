---
name: Gemini model availability
description: Provider-model compatibility can vary by API key and user eligibility.
---

Do not assume a model returned by Gemini's model listing will accept requests for every API key. A `generateContent` probe may return a model-specific 404 for new users even when the model is listed; use the provider's error guidance and verify a real Arabic response before shipping.

**Why:** The configured key could list older and newer models while rejecting an older model as unavailable to new users.

**How to apply:** Keep the configured model explicit, smoke-test the exact endpoint with the deployed key, and preserve a clear 429 message for free-tier exhaustion.