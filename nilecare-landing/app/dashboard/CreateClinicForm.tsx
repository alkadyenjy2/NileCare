"use client";

import { useActionState } from "react";
import { createClinicAction, type AuthActionState } from "../auth/actions";

const initialState: AuthActionState = { error: null };

export default function CreateClinicForm() {
  const [state, action, pending] = useActionState(createClinicAction, initialState);

  return (
    <form action={action} className="auth-form">
      <label>
        اسم العيادة
        <input name="name" maxLength={120} required />
      </label>
      <label>
        معرّف العيادة (بالإنجليزية)
        <input name="slug" maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
      </label>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending}>{pending ? "جارٍ الإنشاء..." : "إنشاء العيادة"}</button>
    </form>
  );
}
