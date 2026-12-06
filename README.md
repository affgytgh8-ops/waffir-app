# تطبيق وفّر (WAFFIR)

واجهة عربية لمقارنة أسعار المنتجات والعروض بين المتاجر، مبنية باستخدام Next.js وReact وSupabase.

## المتطلبات

- Node.js 20.9 أو أحدث.
- مشروع Supabase يحتوي الجداول والعلاقات التي يقرأها التطبيق.

## الإعداد محليًا

1. ثبّت الاعتماديات: `npm install`.
2. انسخ `.env.example` إلى `.env.local`.
3. من إعدادات مشروع Supabase انسخ **Project URL** والمفتاح العام **Publishable/anon** إلى المتغيرين التاليين في `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY
   ```

4. شغّل التطبيق: `npm run dev`.

لا تستخدم `service_role` في متغير `NEXT_PUBLIC_*` أو في الواجهة؛ استخدم المفتاح العام فقط مع سياسات RLS ملائمة. ملف `.env.local` مستثنى من Git.

## جداول وعلاقات البيانات المتوقعة

تقرأ الواجهة الجداول التالية:

- `products`: الحقول `id`, `name_ar`, `name_en`, `quantity_value`, `quantity_unit`, `created_at`.
- `barcodes`: الحقل `barcode`، مع علاقة مفتاح أجنبي إلى المنتج.
- `prices`: الحقول `id`, `amount`, `currency_code`، وعلاقات إلى المنتج والمتجر.
- `offers`: الحقول `id`, `previous_price`, `offer_price`, `currency_code`, `is_active`, `created_at`، وعلاقات إلى المنتج والمتجر.
- `stores`: الحقول `id`, `name_ar`, `created_at`.

يجب أن تكون علاقات المفاتيح الأجنبية موجودة كي يستطيع PostgREST جلب العلاقات ضمن استعلامات `select`. فعّل RLS، واكتب سياسات قراءة محددة للبيانات التي تريد إتاحتها للزوار.

## الفحوص والبناء

```bash
npm run typecheck
npm run build
npm start
```

في الاستضافة، أضف متغيري Supabase نفسيهما إلى إعدادات البيئة ثم أعد بناء ونشر الموقع. إذا غابت الإعدادات أو تعذر الاستعلام، يعرض التطبيق رسالة حالة بدلًا من الانهيار.
