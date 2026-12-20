# UniMarket API

تبدأ جميع المسارات أدناه بـ `/api`. استخدم `Content-Type: application/json` للطلبات التي تحمل JSON. بعد تسجيل الدخول أرسل `Authorization: Bearer <token>` للمسارات المحمية. يتحقق الخادم من الصلاحيات مستقلاً عن الدور المعروض في المتصفح.

| العملية | المسار |
|---|---|
| فحص الجاهزية | `GET /health` |
| إنشاء حساب وتسجيل الدخول | `POST /auth/register`، `POST /auth/login` |
| الحساب الحالي | `GET /me` |
| التصنيفات والتخصصات والجامعات | `GET /ref/categories`، `GET /ref/majors`، `GET /ref/universities` |
| البحث | `GET /products?q=math&page=0&size=12` |
| عرض المنتجات وإدارتها | `GET /products/mine`، `POST /products`، `GET PUT DELETE /products/:id` |
| الطلبات | `POST /orders`، `GET /orders/mine`، `GET /orders/incoming`، `PATCH /orders/:id/status` |
| المفضلة | `GET /favorites`، `PUT DELETE /favorites/:productId` |
| التنبيهات | `GET /notifications`، `GET /notifications/unread-count`، `POST /notifications/:id/read`، `POST /notifications/read-all` |
| التفضيلات | `GET PUT /preferences` |
| البحث في Open Library | `GET /external/books/:isbn` |
| البلاغات ومراجعتها | `POST /reports`، `GET /moderation/reports`، `PATCH /moderation/reports/:id` |
| الإدارة | `GET /admin/dashboard`، `GET /admin/users`، `PATCH /admin/users/:id` |
| استيراد الكتب | `POST /admin/import/books/preview` ثم `POST /admin/import/books/confirm` |

ارفع ملف CSV في حقل `file` باستخدام `multipart/form-data` في المرحلتين. الأعمدة المطلوبة هي `isbn,title,price`. اعرض ملخص المعاينة قبل تأكيد الاستيراد.

تستخدم واجهة العرض رقمًا جامعيًا تجريبيًا. عند ربط الواجهة بالخادم يجب استخدام البريد وكلمة المرور وفق [مسارات الحساب](../../backend/src/routes/auth.js). تجنب تخزين كلمة المرور في المتصفح.
