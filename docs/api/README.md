# UniMarket API

تبدأ جميع المسارات أدناه بـ `/api`. استخدم `Content-Type: application/json` للطلبات التي تحمل JSON. بعد تسجيل الدخول أرسل `Authorization: Bearer <token>` للمسارات المحمية. يتحقق الخادم من الصلاحيات مستقلاً عن الدور المعروض في المتصفح.

| العملية | المسار |
|---|---|
| فحص الجاهزية | `GET /health` |
| إنشاء حساب وتسجيل الدخول | `POST /auth/register`، `POST /auth/login` |
| الحساب الحالي | `GET /me` |
| التصنيفات والتخصصات والجامعات | `GET /ref/categories`، `GET /ref/majors`، `GET /ref/universities` |
| المساقات مع رابط الخطة | `GET /ref/courses` مع مرشّحين اختياريين `universityId` و`majorId` |
| البحث | `GET /products?q=math&page=0&size=12` |
| عرض المنتجات وإدارتها | `GET /products/mine`، `POST /products`، `GET PUT DELETE /products/:id` |
| الطلبات | `POST /orders`، `GET /orders/mine`، `GET /orders/incoming`، `PATCH /orders/:id/status` |
| المفضلة | `GET /favorites`، `PUT DELETE /favorites/:productId` |
| التنبيهات | `GET /notifications`، `GET /notifications/unread-count`، `POST /notifications/:id/read`، `POST /notifications/read-all` |
| التفضيلات | `GET PUT /preferences` |
| البحث في Open Library | `GET /external/books/:isbn` |
| البلاغات ومراجعتها | `POST /reports`، `GET /moderation/reports`، `PATCH /moderation/reports/:id` |
| التواصل مع الإدارة | `POST /support`، `GET /support/mine`، `GET /support/inbox`، `PATCH /support/:id/resolve` |
| الإدارة | `GET /admin/dashboard`، `GET /admin/users`، `PATCH /admin/users/:id` |
| استيراد الكتب | `POST /admin/import/books/preview` ثم `POST /admin/import/books/confirm` |

## حسابات المستخدمين

أرسل عند التسجيل `fullName` و`studentNumber` كنص من 6 إلى 10 أرقام و`email` و`password` من 8 أحرف على الأقل. يمكن إضافة `phone` و`majorId` و`universityId`. عند الدخول يرسل الطالب `studentNumber` و`password`، ويرسل المشرف والمدير `email` و`password`. يبقى البريد متاحًا للحسابات القديمة بلا رقم جامعي. الرد يحتوي على `token` و`user`. لا تحفظ كلمات المرور في المتصفح.

## الإعلان والطلب

اجلب المعرّفات من `/ref/categories`، وراجع [القيم المسموحة](../database/README.md). يرسل التعديل PUT نموذج الإعلان كاملًا. المثال التالي يفترض أن معرّف Books هو 1.

```json
{"categoryId":1,"title":"هياكل البيانات","doctorName":"أحمد","condition":"GOOD","offerType":"BORROW","loanPeriod":"WEEK","pickupPlace":"المكتبة"}
```

للسلايدات أرسل `materialFormat` بدل الحالة، وللتبادل أرسل `exchangeWant` بدل المدة. لا ترسل سعرًا. البحث يقبل `q` و`categoryId` و`offerType` و`majorId` و`universityId` و`materialFormat`. اختر `sort=rel` للمطابقة أو `sort=new` للأحدث. يبدأ `page` من صفر والحد الأعلى لـ `size` هو 50. النتائج في `content` مع `totalElements` و`totalPages`.

- الاستعارة ترسل `productId` و`orderType=BORROW` مع تاريخي `borrowStart` و`borrowEnd` اختياريًا بالصيغة YYYY-MM-DD.
- التبادل يرسل `productId` و`orderType=EXCHANGE` و`exchangeOfferText` لوصف المقابل. يمكن إضافة `note` للحالتين.
- يرسل صاحب الإعلان `{"status":"ACCEPTED"}` أو `REJECTED`. القبول يحجز الإعلان ويرفض بقية الطلبات المعلّقة. يمكن للطالب إلغاء الطلب المعلّق وللطرفين إلغاء المقبول باستخدام `CANCELLED`. يؤكد المالك التسليم عبر `COMPLETED`، وتصبح المادة `BORROWED` أو `EXCHANGED`. عند الإرجاع يرسل المالك `RETURNED` لتتاح المادة مجددًا.

## الاستيراد والدعم

ارفع CSV في حقل `file` باستخدام `multipart/form-data` في مرحلتي المعاينة والتأكيد. استخدم عمودَي `title,doctorName` مع `isbn` اختياريًا، أو «اسم الكتاب، اسم الدكتور» بفاصلة إنجليزية. يمكن حذف الترويسة مع الالتزام بالترتيب. الحد 1000 صف و2 ميغابايت. تعرض المعاينة `valid` و`errors` قبل الحفظ. يعيد التأكيد التحقق ويضيف الكتب الصالحة للاستعارة بحالة جيدة ومدة بالاتفاق ويعيد `jobId` و`status` مع الملخص.

للدعم أرسل `to` بقيمة `admin` أو `mod` و`kind` و`text` من 10 إلى 400 حرف و`ref` اختياريًا. تعيد قائمة الرسائل 50 رسالة في الصفحة. يرى المشرف رسائل المشرفين فقط ويرى المدير كل الرسائل. معالجة الرسالة تعيد 204.
