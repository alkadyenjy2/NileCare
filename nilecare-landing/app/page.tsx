import ContactForm from "./ContactForm";
import PatientIntakeForm from "./PatientIntakeForm";

export default function Home() {
  return (
    <main>
      <section className="hero">
        <p className="eyebrow">NileCare</p>
        <h1>Cross-border care, coordinated</h1>
        <p className="lead">Medical travel coordination for international patients.</p>
        <p>We help international patients coordinate communication and appointment requests with participating clinics. NileCare does not diagnose, prescribe treatment, or set medical prices.</p>
        <a className="cta" href="#contact">Request Coordination</a>
      </section>
      <section className="grid">
        <article><h2>Receive inquiry</h2><p>Capture the patient request without collecting sensitive medical details.</p></article>
        <article><h2>Qualify lead</h2><p>Review the coordination request and confirm the service category and contact route.</p></article>
        <article><h2>Coordinate with clinics</h2><p>Coordinate only with real participating clinics and approved commercial terms.</p></article>
        <article><h2>Track to outcome</h2><p>Workflow: NEW → PAID / CLOSED_LOST. Paid status requires provider evidence.</p></article>
      </section>
      {process.env.NODE_ENV !== "production" && process.env.NILECARE_PATIENT_INTAKE_ENABLED === "true" && (
        <section id="patient-intake" className="contact">
          <h2>Patient request — local demo</h2>
          <p>Share only contact details and the service you are interested in. Do not submit symptoms, diagnoses, records, or other medical information. A human review is required; this demo does not contact you.</p>
          <PatientIntakeForm />
        </section>
      )}
      <section id="contact" className="contact">
        <h2>Request Coordination</h2>
        <p>Tell us what you need coordinated. Do not include sensitive medical details.</p>
        <ContactForm />
      </section>
      <footer>NileCare · Coordination, not care. Built as a coordination MVP — no clinical claims.</footer>
    </main>
  );
}
