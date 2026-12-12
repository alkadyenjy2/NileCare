-- Central patient intake is platform-owned until an authenticated platform admin assigns a clinic.
-- Public submission is limited to a SECURITY DEFINER function owned by a NOLOGIN insert-only role.
-- No clinic tenant table grants or policies are changed by this migration.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nilecare_intake_writer') THEN
    CREATE ROLE nilecare_intake_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nilecare_platform_admin_executor') THEN
    CREATE ROLE nilecare_platform_admin_executor NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END
$$;

CREATE TABLE public.nilecare_platform_admins (
  user_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.central_patient_intakes (
  id uuid PRIMARY KEY,
  patient_name text NOT NULL CHECK (length(btrim(patient_name)) BETWEEN 2 AND 100),
  email text,
  phone text,
  preferred_contact text NOT NULL CHECK (preferred_contact IN ('email', 'phone')),
  service text NOT NULL CHECK (service IN ('dentistry', 'dermatology', 'physiotherapy', 'other')),
  consent boolean NOT NULL CHECK (consent IS TRUE),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'assigned', 'transferred', 'rejected')),
  assigned_tenant_id uuid REFERENCES neon_auth.organization(id) ON DELETE RESTRICT,
  assigned_by_user_id uuid,
  assigned_at timestamptz,
  transferred_lead_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT central_intake_contact_present CHECK (
    (email IS NOT NULL AND length(btrim(email)) BETWEEN 3 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') OR
    (phone IS NOT NULL AND length(btrim(phone)) BETWEEN 7 AND 40 AND phone ~ '^[+0-9() .-]+$')
  ),
  CONSTRAINT central_intake_email_format CHECK (email IS NULL OR (length(btrim(email)) BETWEEN 3 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')) ,
  CONSTRAINT central_intake_phone_format CHECK (phone IS NULL OR (length(btrim(phone)) BETWEEN 7 AND 40 AND phone ~ '^[+0-9() .-]+$')),
  CONSTRAINT central_intake_preferred_contact_present CHECK (
    (preferred_contact = 'email' AND email IS NOT NULL) OR
    (preferred_contact = 'phone' AND phone IS NOT NULL)
  ),
  CONSTRAINT central_intake_assignment_state CHECK (
    (status = 'pending' AND assigned_tenant_id IS NULL AND assigned_by_user_id IS NULL AND assigned_at IS NULL AND transferred_lead_id IS NULL) OR
    (status = 'assigned' AND assigned_tenant_id IS NOT NULL AND assigned_by_user_id IS NOT NULL AND assigned_at IS NOT NULL AND transferred_lead_id IS NULL) OR
    (status = 'transferred' AND assigned_tenant_id IS NOT NULL AND assigned_by_user_id IS NOT NULL AND assigned_at IS NOT NULL AND transferred_lead_id IS NOT NULL) OR
    (status = 'rejected' AND transferred_lead_id IS NULL)
  ),
  CONSTRAINT central_intake_transfer_same_tenant_fk
    FOREIGN KEY (assigned_tenant_id, transferred_lead_id)
    REFERENCES public.leads (tenant_id, id)
    ON DELETE RESTRICT
);

CREATE TABLE public.central_patient_intake_events (
  id uuid PRIMARY KEY,
  intake_id uuid NOT NULL REFERENCES public.central_patient_intakes(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('assigned', 'transferred')),
  from_status text NOT NULL CHECK (from_status IN ('pending', 'assigned')),
  to_status text NOT NULL CHECK (to_status IN ('assigned', 'transferred')),
  assigned_tenant_id uuid REFERENCES neon_auth.organization(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX central_patient_intake_events_intake_idx ON public.central_patient_intake_events (intake_id, created_at ASC);

CREATE INDEX central_patient_intakes_pending_idx
  ON public.central_patient_intakes (created_at ASC) WHERE status = 'pending';
CREATE INDEX central_patient_intakes_assigned_idx
  ON public.central_patient_intakes (assigned_tenant_id, created_at DESC)
  WHERE status IN ('assigned', 'transferred');

ALTER TABLE public.nilecare_platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nilecare_platform_admins FORCE ROW LEVEL SECURITY;
ALTER TABLE public.central_patient_intakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_patient_intakes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.central_patient_intake_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_patient_intake_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.nilecare_platform_admins FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.central_patient_intakes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.central_patient_intake_events FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, nilecare_intake_writer, nilecare_platform_admin_executor, authenticated;
GRANT USAGE ON SCHEMA auth TO nilecare_platform_admin_executor;
GRANT INSERT (id, patient_name, email, phone, preferred_contact, service, consent)
  ON public.central_patient_intakes TO nilecare_intake_writer;
GRANT SELECT ON public.nilecare_platform_admins TO nilecare_platform_admin_executor;
GRANT SELECT, UPDATE (status, assigned_tenant_id, assigned_by_user_id, assigned_at)
  ON public.central_patient_intakes TO nilecare_platform_admin_executor;
GRANT SELECT ON public.central_patient_intakes TO authenticated;
GRANT UPDATE (status, transferred_lead_id) ON public.central_patient_intakes TO authenticated;
GRANT SELECT ON public.central_patient_intake_events TO authenticated;
GRANT SELECT, INSERT ON public.central_patient_intake_events TO nilecare_platform_admin_executor;

CREATE OR REPLACE FUNCTION public.nilecare_is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.nilecare_platform_admins
    WHERE user_id::text = auth.user_id() AND enabled IS TRUE
  )
$function$;
ALTER FUNCTION public.nilecare_is_platform_admin() OWNER TO nilecare_platform_admin_executor;
REVOKE ALL ON FUNCTION public.nilecare_is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nilecare_is_platform_admin() TO authenticated;

CREATE POLICY central_intake_writer_insert_only
  ON public.central_patient_intakes FOR INSERT TO nilecare_intake_writer
  WITH CHECK (
    status = 'pending' AND assigned_tenant_id IS NULL AND assigned_by_user_id IS NULL
    AND assigned_at IS NULL AND transferred_lead_id IS NULL AND consent IS TRUE
  );
CREATE POLICY platform_executor_admin_registry_read
  ON public.nilecare_platform_admins FOR SELECT TO nilecare_platform_admin_executor
  USING (true);
CREATE POLICY platform_executor_central_queue_access
  ON public.central_patient_intakes FOR ALL TO nilecare_platform_admin_executor
  USING (true) WITH CHECK (true);
CREATE POLICY platform_executor_intake_events ON public.central_patient_intake_events FOR ALL TO nilecare_platform_admin_executor USING (true) WITH CHECK (true);
CREATE POLICY platform_admin_intake_events_read ON public.central_patient_intake_events FOR SELECT TO authenticated USING (public.nilecare_is_platform_admin());

CREATE POLICY authenticated_central_queue_read
  ON public.central_patient_intakes FOR SELECT TO authenticated
  USING (
    assigned_tenant_id = (SELECT auth.organization_id())
    OR public.nilecare_is_platform_admin()
  );
CREATE POLICY assigned_clinic_transfer_only
  ON public.central_patient_intakes FOR UPDATE TO authenticated
  USING (
    assigned_tenant_id = (SELECT auth.organization_id()) AND status = 'assigned'
  )
  WITH CHECK (
    assigned_tenant_id = (SELECT auth.organization_id()) AND status = 'transferred'
    AND transferred_lead_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = transferred_lead_id
        AND l.tenant_id = assigned_tenant_id
        AND l.full_name = patient_name
        AND l.email IS NOT DISTINCT FROM central_patient_intakes.email
        AND l.phone IS NOT DISTINCT FROM central_patient_intakes.phone
        AND l.service_category = central_patient_intakes.service
    )
  );

CREATE OR REPLACE FUNCTION public.nilecare_record_central_intake_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.central_patient_intake_events (id, intake_id, event_type, from_status, to_status, assigned_tenant_id, actor_user_id)
    VALUES (gen_random_uuid(), NEW.id, CASE NEW.status WHEN 'assigned' THEN 'assigned' ELSE 'transferred' END,
      OLD.status, NEW.status, NEW.assigned_tenant_id,
      CASE WHEN NEW.status = 'assigned' THEN NEW.assigned_by_user_id ELSE auth.user_id()::uuid END);
  END IF;
  RETURN NEW;
END
$function$;
ALTER FUNCTION public.nilecare_record_central_intake_event() OWNER TO nilecare_platform_admin_executor;
REVOKE ALL ON FUNCTION public.nilecare_record_central_intake_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER central_patient_intake_audit_event AFTER UPDATE OF status ON public.central_patient_intakes
FOR EACH ROW EXECUTE FUNCTION public.nilecare_record_central_intake_event();

CREATE OR REPLACE FUNCTION public.nilecare_submit_central_intake(
  p_patient_name text,
  p_email text,
  p_phone text,
  p_preferred_contact text,
  p_service text,
  p_consent boolean
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_id uuid := gen_random_uuid();
  v_name text := btrim(coalesce(p_patient_name, ''));
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
BEGIN
  IF length(v_name) NOT BETWEEN 2 AND 100
    OR p_preferred_contact NOT IN ('email', 'phone')
    OR p_service NOT IN ('dentistry', 'dermatology', 'physiotherapy', 'other')
    OR p_consent IS DISTINCT FROM true
    OR NOT (
      (v_email IS NOT NULL AND length(v_email) BETWEEN 3 AND 254 AND v_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
      OR (v_phone IS NOT NULL AND length(v_phone) BETWEEN 7 AND 40 AND v_phone ~ '^[+0-9() .-]+$')
    )
    OR (v_email IS NOT NULL AND (length(v_email) NOT BETWEEN 3 AND 254 OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'))
    OR (v_phone IS NOT NULL AND (length(v_phone) NOT BETWEEN 7 AND 40 OR v_phone !~ '^[+0-9() .-]+$'))
    OR (p_preferred_contact = 'email' AND v_email IS NULL)
    OR (p_preferred_contact = 'phone' AND v_phone IS NULL)
  THEN
    RAISE EXCEPTION 'invalid central intake payload' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.central_patient_intakes
    (id, patient_name, email, phone, preferred_contact, service, consent)
  VALUES
    (v_id, v_name, v_email, v_phone, p_preferred_contact, p_service, true);
  RETURN v_id;
END
$function$;
ALTER FUNCTION public.nilecare_submit_central_intake(text, text, text, text, text, boolean)
  OWNER TO nilecare_intake_writer;
REVOKE ALL ON FUNCTION public.nilecare_submit_central_intake(text, text, text, text, text, boolean)
  FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.nilecare_submit_central_intake(text, text, text, text, text, boolean)
  TO anon;

CREATE OR REPLACE FUNCTION public.nilecare_assign_central_intake(
  p_intake_id uuid,
  p_tenant_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF NOT public.nilecare_is_platform_admin() THEN
    RAISE EXCEPTION 'platform administrator required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.central_patient_intakes
  SET status = 'assigned',
      assigned_tenant_id = p_tenant_id,
      assigned_by_user_id = auth.user_id()::uuid,
      assigned_at = now()
  WHERE id = p_intake_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pending intake or clinic not found' USING ERRCODE = 'P0002';
  END IF;
END
$function$;
ALTER FUNCTION public.nilecare_assign_central_intake(uuid, uuid)
  OWNER TO nilecare_platform_admin_executor;
REVOKE ALL ON FUNCTION public.nilecare_assign_central_intake(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nilecare_assign_central_intake(uuid, uuid) TO authenticated;

COMMENT ON TABLE public.central_patient_intakes IS
  'Platform-owned patient inquiry queue. Anonymous users may submit only through nilecare_submit_central_intake; clinics see only inquiries explicitly assigned to their tenant.';
COMMENT ON TABLE public.nilecare_platform_admins IS
  'Privileged platform operator registry keyed by verified Neon Auth user UUID. Provision only through an audited administrative migration.';
