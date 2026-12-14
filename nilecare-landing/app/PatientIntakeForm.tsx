"use client";

import { FormEvent, useState } from "react";

export default function PatientIntakeForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: Record<string, unknown> = Object.fromEntries(form.entries());
    payload.consent = form.get("consent") === "on";
    payload.demo_data = form.get("demo_data") === "on";
    if (payload.preferred_contact === "email" && !String(payload.email || "").trim()) {
      setState("error"); setMessage("Enter a demo email or choose phone as the preferred contact."); return;
    }
    if (payload.preferred_contact === "phone" && !String(payload.phone || "").trim()) {
      setState("error"); setMessage("Enter a demo phone number or choose email as the preferred contact."); return;
    }
    try {
      const response = await fetch("/api/patient-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.readback) throw new Error(result.status || "INTAKE_FAILED");
      setState("sent");
      setMessage("Synthetic demo record stored for review. No real patient data or messages were sent.");
      formElement.reset();
    } catch {
      setState("error");
      setMessage("Local demo intake is unavailable. No contact was made.");
    }
  }
  return (
    <form className="lead-form" onSubmit={submit}>
      <p><strong>Test data only.</strong> Use fictional details ending in .test. Never enter a real person's information.</p>
      <label>Fictional full name<input name="patient_name" required minLength={2} maxLength={100} /></label>
      <label>Demo email<input name="email" type="email" maxLength={254} /></label>
      <label>Demo phone<input name="phone" type="tel" maxLength={40} /></label>
      <label>Preferred contact
        <select name="preferred_contact" defaultValue="email" required>
          <option value="email">Email</option><option value="phone">Phone</option>
        </select>
      </label>
      <label>Service of interest
        <select name="service" defaultValue="dentistry" required>
          <option value="dentistry">Dentistry</option><option value="dermatology">Dermatology</option>
          <option value="physiotherapy">Physiotherapy</option><option value="other">Other / not sure</option>
        </select>
      </label>
      <label className="consent-row"><input name="consent" type="checkbox" required /> I consent to storing this fictional test record for this local demo. No real clinic or patient contact is authorized.</label>
      <label className="consent-row"><input name="demo_data" type="checkbox" required /> I confirm all details above are fictional test data, not real patient information.</label>
      <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Submitting…" : "Submit test record"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
