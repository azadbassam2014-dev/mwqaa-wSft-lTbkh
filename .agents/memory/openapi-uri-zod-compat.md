---
name: OpenAPI URI format compatibility
description: Compatibility note for generated API validation schemas in this workspace.
---

Avoid relying on OpenAPI `format: uri` for generated validation in this workspace. Orval emits `zod.url()`, which is not available in the installed Zod 3 API. Keep the generated value as a string and validate URL shape in server code when the endpoint requires it.

**Why:** An OpenAPI URI response field caused library typechecking to fail after code generation.

**How to apply:** Before adding URI formats to `lib/api-spec/openapi.yaml`, confirm the generated validator supports the current Zod major version.
