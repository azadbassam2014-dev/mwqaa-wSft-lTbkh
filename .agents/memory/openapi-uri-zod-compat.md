---
name: OpenAPI/Zod 3 compatibility
description: Orval-generated validators may use schema helpers unsupported by this workspace's Zod 3 version.
---

Avoid relying on OpenAPI `format: uri` or `type: integer` for generated validation in this workspace. Orval emits `zod.url()` and `zod.int()`, which are not available in the installed Zod 3 API. Omit the URI format and represent integer fields as `type: number` with `multipleOf: 1`.

**Why:** OpenAPI URI and integer fields caused library typechecking to fail after code generation.

**How to apply:** Use explicit server-side URI validation when needed, encode integer fields with `multipleOf: 1`, and do not hand-edit generated API files.
