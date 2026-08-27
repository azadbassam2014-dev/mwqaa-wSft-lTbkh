# مطبخنا

موقع وصفات طبخ عربي يساعد المستخدمين على اكتشاف وصفات الأكل والحلويات وتحضيرها بسهولة.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/matbakhna/src/App.tsx` — التطبيق وبيانات الوصفات والتفاعلات المحلية.
- `artifacts/matbakhna/src/index.css` — نظام الألوان والخطوط والتنسيق المتجاوب.
- `artifacts/matbakhna` — تطبيق الويب القابل للتشغيل.

## Architecture decisions

- النسخة الأولى تعمل ببيانات محلية لتقديم تجربة كاملة بدون إعداد خدمة خارجية.
- الحفظ في المفضلة يستمر عبر `localStorage` على نفس الجهاز.
- الموقع يستخدم RTL ومحتوى عربي أصلي مع مسار مستقل لتفاصيل كل وصفة.

## Product

- استكشاف وصفات مختارة للأكل والحلويات.
- البحث بالاسم أو المكوّن والتصفية حسب التصنيف.
- فتح تفاصيل الوصفة مع المقادير والخطوات والوقت والصعوبة.
- حفظ الوصفات ومشاركتها والعودة إلى الصفحة الرئيسية.

## User preferences

لا توجد تفضيلات إضافية محفوظة.

## Gotchas

التطبيق مستقل عن خادم الـ API حاليًا؛ أي نقل لبيانات الوصفات إلى قاعدة بيانات يجب أن يضيف عقد API قبل ربط الواجهة.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
