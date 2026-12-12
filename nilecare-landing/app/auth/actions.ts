"use server";

import { redirect } from "next/navigation";
import { getAuth } from "../../lib/auth/server";
import { getOrganizationApi } from "../../lib/auth/organization";
import { isPlatformAdmin } from "../../lib/auth/config.mjs";

export type AuthActionState = { error: string | null };

const GENERIC_SIGN_IN_ERROR = "تعذر تسجيل الدخول. راجعي البريد وكلمة المرور أو حالة تفعيل الحساب.";

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const auth = getAuth();
  if (!auth) return { error: "المصادقة غير مهيأة على هذه البيئة." };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "أدخلي بريدًا إلكترونيًا وكلمة مرور صالحين." };
  }

  try {
    const { error } = await auth.signIn.email({ email, password });
    if (error) return { error: GENERIC_SIGN_IN_ERROR };
  } catch {
    return { error: GENERIC_SIGN_IN_ERROR };
  }

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const auth = getAuth();
  if (auth) {
    try {
      await auth.signOut();
    } catch {
      // Redirect to the sign-in page even if the upstream sign-out request fails.
    }
  }
  redirect("/auth/sign-in");
}

export async function createClinicAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const auth = getAuth();
  if (!auth) return { error: "المصادقة غير مهيأة على هذه البيئة." };

  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  if (!isPlatformAdmin(session.user.email)) return { error: "Only platform administrators can create clinics." };

  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  if (name.length < 2 || name.length > 120) return { error: "اسم العيادة يجب أن يكون بين حرفين و120 حرفًا." };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
    return { error: "معرّف العيادة يجب أن يكون إنجليزيًا صغيرًا، ويمكن استخدام الأرقام والشرطة فقط." };
  }

  try {
    const { error } = await getOrganizationApi(auth).create({ name, slug });
    if (error) return { error: "تعذر إنشاء العيادة. قد يكون المعرّف مستخدمًا بالفعل." };
  } catch {
    return { error: "تعذر إنشاء العيادة. تحققي من إعدادات المصادقة ثم أعيدي المحاولة." };
  }

  redirect("/dashboard");
}

export async function setActiveClinicAction(formData: FormData): Promise<void> {
  const auth = getAuth();
  if (!auth) redirect("/auth/unavailable");

  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const organizationId = String(formData.get("organizationId") ?? "");
  if (!organizationId) redirect("/dashboard");

  try {
    const { error } = await getOrganizationApi(auth).setActive({ organizationId });
    if (error) redirect("/dashboard?clinic=unavailable");
  } catch {
    redirect("/dashboard?clinic=unavailable");
  }

  redirect("/dashboard");
}
