"use client";

import { useActionState } from "react";
import { signInAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = { error: null };

export default function SignInForm() {
  const [state, action, pending] = useActionState(signInAction, initialState);

  return (
    <form action={action} className="auth-form">
      <label>
        البريد الإلكتروني
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        كلمة المرور
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending}>{pending ? "جارٍ التحقق..." : "تسجيل الدخول"}</button>
    </form>
  );
}
