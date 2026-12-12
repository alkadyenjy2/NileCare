export default function AuthUnavailablePage() {
  return (
    <main className="auth-shell" dir="rtl">
      <section className="auth-card">
        <p className="eyebrow">NileCare</p>
        <h1>المصادقة غير مهيأة</h1>
        <p>تم إيقاف الوصول إلى لوحة العيادات لأن إعدادات المصادقة غير مكتملة في هذه البيئة. لم يتم فتح أي مسار إداري بدون تسجيل دخول.</p>
        <a href="/">العودة إلى الموقع</a>
      </section>
    </main>
  );
}
