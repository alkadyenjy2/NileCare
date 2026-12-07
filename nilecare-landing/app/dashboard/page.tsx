import { redirect } from "next/navigation";
import { getAuth } from "../../lib/auth/server";
import { getOrganizationApi } from "../../lib/auth/organization";
import { isPlatformAdmin } from "../../lib/auth/config.mjs";
import { signOutAction, setActiveClinicAction } from "../auth/actions";
import CreateClinicForm from "./CreateClinicForm";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = getAuth();
  if (!auth) redirect("/auth/unavailable");

  const { data: session, error: sessionError } = await auth.getSession();
  if (sessionError || !session?.user) redirect("/auth/sign-in");

  const { data: organizations, error: organizationsError } = await getOrganizationApi(auth).list();
  const clinics = Array.isArray(organizations) ? organizations : [];
  const canCreateClinic = isPlatformAdmin(session.user.email);

  return (
    <main className="auth-shell" dir="rtl">
      <section className="auth-card auth-dashboard">
        <div className="auth-topline">
          <div>
            <p className="eyebrow">NileCare · لوحة التشغيل</p>
            <h1>العيادات</h1>
            <p>مرحبًا {session.user.name || session.user.email}</p>
          </div>
          <form action={signOutAction}>
            <button type="submit" className="button-secondary">تسجيل الخروج</button>
          </form>
        </div>

        {organizationsError ? (
          <p className="auth-error" role="alert">تعذر تحميل العيادات المرتبطة بهذا الحساب.</p>
        ) : clinics.length > 0 ? (
          <ul className="clinic-list">
            {clinics.map((clinic) => (
              <li key={clinic.id}>
                <div>
                  <strong>{clinic.name}</strong>
                  <small>{clinic.slug}</small>
                </div>
                <form action={setActiveClinicAction}>
                  <input type="hidden" name="organizationId" value={clinic.id} />
                  <button type="submit">اختيار العيادة</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p>لا توجد عيادات مرتبطة بالحساب حتى الآن.</p>
        )}

        {canCreateClinic && (
          <>
        <h2>إضافة عيادة</h2>
        <p>سيصبح منشئ العيادة مالكًا لها. يمكن إضافة الأعضاء بعد تهيئة مسار الدعوات والتحقق من البريد.</p>
        <CreateClinicForm />
          </>
        )}
      </section>
    </main>
  );
}
