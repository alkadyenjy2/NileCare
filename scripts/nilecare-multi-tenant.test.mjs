import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "scripts", "package.json"));
const { PGlite } = require("@electric-sql/pglite");
const db = new PGlite();
await db.waitReady;

const pass = (name) => console.log("PASS " + name);
await db.exec("create role anonymous; create role authenticated;");
for (const file of ["001_nilecare_core.sql", "002_production_hardening.sql", "003_patient_inquiry.sql"]) {
  await db.exec(readFileSync(join(root, "supabase", file), "utf8").replace(/create extension if not exists pgcrypto;/i, ""));
}
await db.exec(`
  create schema neon_auth;
  create table neon_auth.organization (id uuid primary key, name text not null, slug text not null unique);
  create table neon_auth.member ("organizationId" uuid not null references neon_auth.organization(id), "userId" uuid not null, role text not null, primary key ("organizationId", "userId"));
  create schema auth;
  create function auth.user_id() returns text language sql stable as $fn$
    select nullif(current_setting('nilecare.test_user_id', true), '')
  $fn$;
  create function auth.organization_id() returns uuid language sql stable as $fn$
    select nullif(current_setting('nilecare.test_org_id', true), '')::uuid
  $fn$;
  insert into neon_auth.organization values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Clinic A', 'clinic-a'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Clinic B', 'clinic-b');
  insert into neon_auth.member values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'owner');
`);

const migration = readFileSync(join(root, "supabase", "004_multi_tenant_isolation.sql"), "utf8");
await db.exec(migration);
pass("multi-tenant migration applies to an empty existing NileCare schema");

const setContext = async (user, org) => {
  await db.query("select set_config('nilecare.test_user_id', $1, false)", [user || ""]);
  await db.query("select set_config('nilecare.test_org_id', $1, false)", [org || ""]);
};
const insertLead = async (tenant, email) => db.query(
  "insert into public.leads (tenant_id, full_name, email, country, service_category, preferred_contact_method, message, consent, source) values ($1, $2, $3, 'Testland', 'consultation', 'email', 'Synthetic only', true, 'manual') returning id",
  [tenant, "Synthetic Patient", email]
);

await db.exec("set role authenticated");
await setContext("11111111-1111-4111-8111-111111111111", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
const leadA = (await insertLead("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "a@example.test")).rows[0].id;
const leadARead = await db.query("select id from public.leads");
assert.equal(leadARead.rows.length, 1);
pass("Clinic A can create and read its own lead");
await db.query("insert into public.lead_events (tenant_id, lead_id, event_type, external_id) values ($1,$2,'created','a-created')", ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", leadA]);
await db.query("insert into public.clinic_offers (tenant_id, clinic_name, service, price, currency, included, excluded, delivery_time, refund_policy, approved) values ($1,'Clinic A','Consultation',100,'EGP','[\"visit\"]','[]','2 days','Clinic policy',true)", ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]);
await db.query("insert into public.payment_events (tenant_id, lead_id, provider, provider_event_id, status) values ($1,$2,'test','payment-a','pending')", ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", leadA]);
await db.query("insert into public.whatsapp_messages (tenant_id, provider_message_id, direction, phone) values ($1,'wa-a','inbound','+200000000000')", ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]);
pass("Clinic A can create tenant-scoped events, offers, payments and WhatsApp messages");

await setContext("22222222-2222-4222-8222-222222222222", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
const leadB = (await insertLead("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "b@example.test")).rows[0].id;
const leadBRead = await db.query("select id from public.leads");
assert.equal(leadBRead.rows.length, 1);
assert.equal(leadBRead.rows[0].id, leadB);
assert.equal((await db.query("select id from public.lead_events")).rows.length, 0);
assert.equal((await db.query("select id from public.clinic_offers")).rows.length, 0);
assert.equal((await db.query("select id from public.payment_events")).rows.length, 0);
assert.equal((await db.query("select id from public.whatsapp_messages")).rows.length, 0);
pass("Clinic B sees only its own lead, not Clinic A");

await setContext("11111111-1111-4111-8111-111111111111", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
assert.equal((await db.query("select id from public.leads where id=$1", [leadB])).rows.length, 0);
await assert.rejects(() => insertLead("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "cross-write@example.test"));
await assert.rejects(() => db.query("insert into public.lead_events (tenant_id, event_type, external_id) values ($1,'cross','event-b')", ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]));
await assert.rejects(() => db.query("insert into public.clinic_offers (tenant_id, clinic_name, service, price, currency, included, delivery_time, refund_policy, approved) values ($1,'Clinic B','Consultation',100,'EGP','[]','2 days','Clinic policy',true)", ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]));
await assert.rejects(() => db.query("insert into public.payment_events (tenant_id, provider, provider_event_id, status) values ($1,'test','payment-b','pending')", ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]));
await assert.rejects(() => db.query("insert into public.whatsapp_messages (tenant_id, provider_message_id, direction) values ($1,'wa-b','inbound')", ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]));
await db.query("update public.leads set stage='qualified' where id=$1", [leadB]);
assert.equal((await db.query("select stage from public.leads where id=$1", [leadB])).rows.length, 0);
await db.query("delete from public.leads where id=$1", [leadB]);
assert.equal((await db.query("select id from public.leads").then(r => r.rows.length)), 1);
pass("Clinic A cannot read, insert, update or delete Clinic B records");

await assert.rejects(() => db.query(
  "insert into public.lead_events (tenant_id, lead_id, event_type, external_id) values ($1, $2, 'test', 'cross-tenant')",
  ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", leadB]
));
pass("composite foreign keys prevent cross-tenant event-to-lead references");

await setContext("11111111-1111-4111-8111-111111111111", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
assert.equal((await db.query("select id from public.leads")).rows.length, 0);
pass("a valid user cannot switch into a clinic where they are not a member");

await setContext("", "");
assert.equal((await db.query("select id from public.leads")).rows.length, 0);
await assert.rejects(() => insertLead("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "anonymous@example.test"));
pass("missing authentication/tenant context fails closed");

const tables = ["leads", "lead_events", "clinic_offers", "payment_events", "whatsapp_messages"];
for (const table of tables) {
  const row = (await db.query("select relrowsecurity, relforcerowsecurity from pg_class where oid=$1::regclass", ["public." + table])).rows[0];
  assert.equal(row.relrowsecurity, true, table + " RLS enabled");
  assert.equal(row.relforcerowsecurity, true, table + " FORCE RLS");
  assert.equal((await db.query("select has_table_privilege('anonymous',$1,'select') as allowed", ["public." + table])).rows[0].allowed, false);
}
pass("all tenant tables force RLS and anonymous role has no read grants");

await db.exec("reset role");
await db.close();
console.log("NILECARE_MULTI_TENANT_ISOLATION=8/8 PASS");
