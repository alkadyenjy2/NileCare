-- NileCare multi-clinic tenant isolation.
-- Requires Neon Managed Better Auth + Organization plugin and Neon Data API JWT auth.
-- Tenant context comes from the verified JWT through owner-backed, fixed-search-path wrappers.
-- API roles do not need USAGE on the protected auth schema; never trust request tenant_id as authorization.

CREATE OR REPLACE FUNCTION public.nilecare_auth_user_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth
AS $function$
  SELECT auth.user_id()
$function$;
REVOKE ALL ON FUNCTION public.nilecare_auth_user_id() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.nilecare_auth_user_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.nilecare_auth_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth
AS $function$
  SELECT auth.organization_id()
$function$;
REVOKE ALL ON FUNCTION public.nilecare_auth_organization_id() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.nilecare_auth_organization_id() TO authenticated;

ALTER TABLE public.leads
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE RESTRICT;
ALTER TABLE public.lead_events
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE RESTRICT;
ALTER TABLE public.clinic_offers
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE RESTRICT;
ALTER TABLE public.payment_events
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE RESTRICT;
ALTER TABLE public.whatsapp_messages
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE RESTRICT;

ALTER TABLE public.leads
  ADD CONSTRAINT leads_tenant_id_id_key UNIQUE (tenant_id, id);

ALTER TABLE public.lead_events
  DROP CONSTRAINT IF EXISTS lead_events_lead_id_fkey;
ALTER TABLE public.lead_events
  ADD CONSTRAINT lead_events_tenant_lead_fkey
  FOREIGN KEY (tenant_id, lead_id)
  REFERENCES public.leads (tenant_id, id)
  ON DELETE CASCADE;

ALTER TABLE public.payment_events
  DROP CONSTRAINT IF EXISTS payment_events_lead_id_fkey;
ALTER TABLE public.payment_events
  ADD CONSTRAINT payment_events_tenant_lead_fkey
  FOREIGN KEY (tenant_id, lead_id)
  REFERENCES public.leads (tenant_id, id);

ALTER TABLE public.lead_events
  DROP CONSTRAINT IF EXISTS lead_events_event_type_external_id_key;
ALTER TABLE public.lead_events
  ADD CONSTRAINT lead_events_tenant_event_external_key
  UNIQUE (tenant_id, event_type, external_id);

ALTER TABLE public.payment_events
  DROP CONSTRAINT IF EXISTS payment_events_provider_event_id_key;
ALTER TABLE public.payment_events
  ADD CONSTRAINT payment_events_tenant_provider_event_key
  UNIQUE (tenant_id, provider_event_id);

ALTER TABLE public.whatsapp_messages
  DROP CONSTRAINT IF EXISTS whatsapp_messages_provider_message_id_key;
ALTER TABLE public.whatsapp_messages
  ADD CONSTRAINT whatsapp_messages_tenant_provider_message_key
  UNIQUE (tenant_id, provider_message_id);

CREATE INDEX IF NOT EXISTS leads_tenant_created_idx ON public.leads (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS lead_events_tenant_created_idx ON public.lead_events (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS clinic_offers_tenant_created_idx ON public.clinic_offers (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_events_tenant_created_idx ON public.payment_events (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_messages_tenant_created_idx ON public.whatsapp_messages (tenant_id, created_at DESC);

-- SECURITY DEFINER keeps membership reads private while RLS is evaluated.
-- Fixed search_path and schema-qualified objects prevent search_path injection.
CREATE OR REPLACE FUNCTION public.nilecare_is_current_member(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, neon_auth, public
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM neon_auth.member AS membership
    WHERE membership."organizationId" = p_tenant_id
      AND membership."userId"::text = public.nilecare_auth_user_id()
  )
$function$;

REVOKE ALL ON FUNCTION public.nilecare_is_current_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nilecare_is_current_member(uuid) TO authenticated;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.leads,
  public.lead_events,
  public.clinic_offers,
  public.payment_events,
  public.whatsapp_messages
TO authenticated;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;
CREATE POLICY nilecare_tenant_isolation ON public.leads
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id))
  WITH CHECK (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id));

ALTER TABLE public.lead_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_events FORCE ROW LEVEL SECURITY;
CREATE POLICY nilecare_tenant_isolation ON public.lead_events
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id))
  WITH CHECK (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id));

ALTER TABLE public.clinic_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_offers FORCE ROW LEVEL SECURITY;
CREATE POLICY nilecare_tenant_isolation ON public.clinic_offers
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id))
  WITH CHECK (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id));

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events FORCE ROW LEVEL SECURITY;
CREATE POLICY nilecare_tenant_isolation ON public.payment_events
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id))
  WITH CHECK (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id));

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY nilecare_tenant_isolation ON public.whatsapp_messages
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id))
  WITH CHECK (tenant_id = (SELECT public.nilecare_auth_organization_id()) AND public.nilecare_is_current_member(tenant_id));

COMMENT ON COLUMN public.leads.tenant_id IS 'Owning clinic organization. Set from verified Managed Better Auth active-organization JWT claim.';
COMMENT ON COLUMN public.lead_events.tenant_id IS 'Owning clinic organization and must match the referenced lead tenant.';
COMMENT ON COLUMN public.clinic_offers.tenant_id IS 'Owning clinic organization.';
COMMENT ON COLUMN public.payment_events.tenant_id IS 'Owning clinic organization and must match the referenced lead tenant.';
COMMENT ON COLUMN public.whatsapp_messages.tenant_id IS 'Owning clinic organization.';
