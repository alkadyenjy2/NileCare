import SignInForm from "./SignInForm";

export default function SignInPage() {
  return (
    <main className="auth-shell" dir="rtl">
      <section className="auth-card">
        <p className="eyebrow">NileCare · فريق التشغيل</p>
        <h1>تسجيل الدخول</h1>
        <p>الدخول مخصص للمستخدمين الذين تمت دعوتهم أو إضافتهم مسبقًا. إنشاء الحسابات العامة مغلق.</p>
        <SignInForm />
        <a href="/">العودة إلى الموقع</a>
      </section>
    </main>
  );
}
