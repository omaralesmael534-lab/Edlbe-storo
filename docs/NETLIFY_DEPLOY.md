# دليل النشر على Netlify — edlbe-store

تم تجهيز المشروع بالكامل للعمل على **Netlify** عبر ملف `netlify.toml` وإضافة `@netlify/plugin-nextjs` مع دالة مجدولة (`netlify/functions/blockchain-sweep.ts`) لمراقبة وتحديث طلبات العملات الرقمية كل 5 دقائق.

## 1. المتطلبات السحابية (لأن Netlify Serverless)
- **قاعدة بيانات PostgreSQL سحابية**: مثل **Neon** أو **Supabase** أو **Railway**.
- **Redis سحابي (اختياري/موصى به)**: مثل **Upstash Redis**.

## 2. خطوات الرفع على Netlify
1. فك ضغط الملف `edlbe-store-platform.zip` وارفعه إلى مستودع GitHub/GitLab خاص بك (أو استخدم `netlify deploy --prod` من Netlify CLI).
2. في لوحة تحكم Netlify:
   - **Build command**: `bash scripts/netlify-build.sh` (generates Prisma Client and builds only; it does not mutate or seed production data)
   - **Publish directory**: `.next`
3. أضف متغيرات البيئة (Environment Variables) من `.env.example`:
   - `DATABASE_URL` (رابط PostgreSQL)
   - `JWT_SECRET` (سر عشوائي قوي بطول 64 محرفاً على الأقل)
   - `ENCRYPTION_KEY_HEX` (مفتاح عشوائي سداسي بطول 64 محرفاً)
   - `TRONGRID_API_KEY`, `ETHERSCAN_API_KEY`, `BSCSCAN_API_KEY`, `POLYGONSCAN_API_KEY`, `SOLANA_RPC_URL` عند استخدام مراقبة الشبكات المعنية.
   - لا تضف `ADMIN_INITIAL_PASSWORD` إلى Netlify إلا إذا كنت تنفذ seed من بيئة موثوقة؛ استخدمه محلياً/في بيئة تشغيل مؤقتة لإنشاء حساب الإدارة الأول.
4. من بيئة موثوقة، وبعد مراجعة migrations، طبّق الجداول والبيانات الأولية مرة واحدة:
   ```bash
   npx prisma migrate deploy
   ADMIN_INITIAL_PASSWORD="كلمة-مرور-فريدة-وطويلة" npx prisma db seed
   ```
5. افتح `/admin` وسجّل الدخول بحساب الإدارة الذي تم إنشاؤه، ثم أكمل إعدادات الموردين ووسائل الدفع من لوحة التحكم.

## ملاحظة تشغيل آمنة
- لا تشغّل `prisma db push` أو `prisma db seed` تلقائياً ضمن كل عملية نشر.
- طبّق migrations يدوياً بعد مراجعتها، وشغّل seed مرة واحدة فقط عند تهيئة قاعدة بيانات جديدة.
- لا تضع الأسرار في مستودع Git أو في متغيرات `NEXT_PUBLIC_*`.
- إعداد `ADMIN_INITIAL_PASSWORD` مطلوب فقط إذا أردت إنشاء حساب الإدارة الأول عبر seed؛ غيّره ولا تعِد استخدامه.
