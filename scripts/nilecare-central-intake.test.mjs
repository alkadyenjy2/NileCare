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
  REVOKE ALL ON SCHEMA auth FROM PUBLIC;
  insert into neon_auth.organization values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Clinic A', 'clinic-a'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Clinic B', 'clinic-b');
  insert into neon_auth.member values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'owner');
`);
await db.exec(readFileSync(join(root, "supabase", "004_multi_tenant_isolation.sql"), "utf8"));
await db.exec(readFileSync(join(root, "supabase", "005_central_patient_intake.sql"), "utf8"));
pass("central intake migration applies after tenant isolation");

const setContext = async (user, org) => {
  await db.query("select set_config('nilecare.test_user_id', $1, false)", [user || ""]);
  await db.query("select set_config('nilecare.test_org_id', $1, false)", [org || ""]);
};
const orgA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const orgB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const userA = "11111111-1111-4111-8111-111111111111";
const userB = "22222222-2222-4222-8222-222222222222";
const adminUser = "33333333-3333-4333-8333-333333333333";

await db.exec("set role anonymous");
const submitted = await db.query(`select public.nilecare_submit_central_intake(
  'Synthetic Patient', 'patient@example.test', '+201000000000', 'phone', 'dentistry', true
) as id`);
const intakeId = submitted.rows[0].id;
assert.ok(intakeId);
await assert.rejects(() => db.query("select * from public.central_patient_intakes"));
await assert.rejects(() => db.query("insert into public.central_patient_intakes (patient_name,email,preferred_contact,service,consent) values ('X','x@example.test','email','other',true)"));
await assert.rejects(() => db.query("select public.nilecare_assign_central_intake($1,$2)", [intakeId, orgA]));
pass("anonymous role can submit only through the constrained function and cannot read, write tables, or assign");
await assert.rejects(() => db.query(`select public.nilecare_submit_central_intake('X','bad','+201000000000','email','diagnosis',true)`));
pass("central intake function rejects invalid email/service input");
await db.exec("reset role");

await db.query("insert into public.nilecare_platform_admins (user_id, enabled) values ($1, true)", [adminUser]);
await db.exec("set role authenticated");
await setContext(userA, orgA);
assert.equal((await db.query("select public.nilecare_auth_organization_id() as org")).rows[0].org, orgA);
assert.equal((await db.query("select has_schema_privilege('authenticated','auth','USAGE') as allowed")).rows[0].allowed, false);
await assert.rejects(() => db.query("select public.nilecare_assign_central_intake($1,$2)", [intakeId, orgA]));
pass("ordinary clinic member cannot assign central inquiries");

await setContext(adminUser, "");
await db.query("select public.nilecare_assign_central_intake($1,$2)", [intakeId, orgA]);
const adminRead = await db.query("select id,status,assigned_tenant_id from public.central_patient_intakes where id=$1", [intakeId]);
assert.equal(adminRead.rows[0].status, "assigned");
assert.equal(adminRead.rows[0].assigned_tenant_id, orgA);
await assert.rejects(() => db.query("select public.nilecare_assign_central_intake($1,$2)", [intakeId, orgB]));
assert.equal((await db.query("select id from public.central_patient_intake_events where intake_id=$1", [intakeId])).rows.length, 1);
await assert.rejects(() => db.query("update public.central_patient_intake_events set to_status='pending' where intake_id=$1", [intakeId]));
pass("platform admin can assign inquiry to an existing clinic with an audit identity");

await setContext(userB, orgB);
assert.equal((await db.query("select id from public.central_patient_intakes")).rows.length, 0);
assert.equal((await db.query("select id from public.central_patient_intake_events")).rows.length, 0);
assert.equal((await db.query("update public.central_patient_intakes set status='transferred' where id=$1 returning id", [intakeId])).rows.length, 0);
pass("unassigned clinic cannot see or mutate another clinic's central inquiry");

await setContext(userA, orgA);
const lead = await db.query(`insert into public.leads (tenant_id, full_name, email, phone, country, service_category, preferred_contact_method, message, consent, source)
 values ($1,'Synthetic Patient','patient@example.test','+201000000000','Egypt','dentistry','phone','Central intake transfer',true,'landing') returning id`, [orgA]);
const leadId = lead.rows[0].id;
await db.query("update public.central_patient_intakes set status='transferred', transferred_lead_id=$2 where id=$1", [intakeId, leadId]);
assert.equal((await db.query("select status from public.central_patient_intakes where id=$1", [intakeId])).rows[0].status, "transferred");
pass("assigned clinic can transfer inquiry only to a lead owned by the same tenant");

await setContext(userB, orgB);
assert.equal((await db.query("update public.central_patient_intakes set status='transferred' where id=$1 returning id", [intakeId])).rows.length, 0);
assert.equal((await db.query("select id from public.central_patient_intakes")).rows.length, 0);
pass("cross-clinic read and transfer remain blocked after assignment");

for (const role of ["anonymous", "authenticated"]) {
  assert.equal((await db.query("select has_table_privilege($1,'public.nilecare_platform_admins','select') as allowed", [role])).rows[0].allowed, false);
}
assert.equal((await db.query("select count(*)::int as count from pg_roles where rolname in ('nilecare_intake_writer','nilecare_platform_admin_executor')")).rows[0].count, 0);

const rls = (await db.query("select relrowsecurity,relforcerowsecurity from pg_class where oid='public.central_patient_intakes'::regclass")).rows[0];
assert.equal(rls.relrowsecurity, true);
assert.equal(rls.relforcerowsecurity, true);
pass("central queue forces RLS and platform admin registry is inaccessible to API roles");

await db.exec("reset role");
await db.close();
console.log("NILECARE_CENTRAL_INTAKE=8/8 PASS");
