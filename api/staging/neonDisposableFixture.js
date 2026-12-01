/** Definición sintética específica del ensayo descartable.
 * No es migración y no implementa outbox, journal, auditoría ni RLS.
 * Nunca se debe aplicar sin preflight de identidad, base vacía y transacción.
 */
export const FIXTURE_TABLES=Object.freeze([
 'baileys_tenant_auth','baileys_tenant_fence','baileys_tenant_fence_identity','baileys_tenant_safety',
 'baileys_tenant_optout','baileys_tenant_safety_audit','baileys_trusted_contacts','baileys_trusted_contacts_audit',
 'baileys_tenant_delivery_ledger','baileys_tenant_response_outbox','baileys_tenant_inbound_journal',
 'baileys_guard_contacts','baileys_guard_inbound_ids','baileys_guard_limits','baileys_guard_attempts',
 'baileys_warmup_state','baileys_admin_audit','baileys_session_admin_audit',
]);
export const FIXTURE_SQL=`
CREATE TABLE public.clientes(id integer PRIMARY KEY);
CREATE TABLE public.usuarios(id integer PRIMARY KEY);
CREATE TABLE public.baileys_tenant_auth(tenant_id integer NOT NULL,category text NOT NULL,key_id text NOT NULL,
 nonce bytea NOT NULL,ciphertext bytea NOT NULL,auth_tag bytea NOT NULL,content_mac bytea NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,category,key_id));
CREATE TABLE public.baileys_tenant_fence(tenant_id integer PRIMARY KEY,generation bigint NOT NULL);
CREATE TABLE public.baileys_tenant_fence_identity(singleton boolean PRIMARY KEY,instance_id uuid NOT NULL);
INSERT INTO public.baileys_tenant_fence_identity VALUES(true,gen_random_uuid());
CREATE TABLE public.baileys_guard_contacts(tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,last_message_at timestamptz NOT NULL,
 repeat_hmac bytea,repeat_started_at timestamptz,repeat_count integer NOT NULL DEFAULT 0,muted_until timestamptz,PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_guard_inbound_ids(tenant_id integer NOT NULL,message_hmac bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,message_hmac));
CREATE TABLE public.baileys_guard_limits(tenant_id integer PRIMARY KEY,next_attempt_at timestamptz);
CREATE TABLE public.baileys_guard_attempts(tenant_id integer NOT NULL,attempted_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.baileys_warmup_state(tenant_id integer PRIMARY KEY,warmup_enabled boolean NOT NULL DEFAULT false,warmup_paused boolean NOT NULL DEFAULT false,
 warmup_started_at timestamptz,warmup_forced_ready boolean NOT NULL DEFAULT false,warmup_count_date date,warmup_daily_sent integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.baileys_tenant_safety(tenant_id integer PRIMARY KEY,paused boolean NOT NULL DEFAULT false,revision bigint NOT NULL DEFAULT 0,reason text,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.baileys_tenant_optout(tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_trusted_contacts(tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_tenant_delivery_ledger(tenant_id integer NOT NULL,event_hmac bytea NOT NULL,state text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,event_hmac));
CREATE TABLE public.baileys_tenant_safety_audit(fixture_placeholder integer);
CREATE TABLE public.baileys_trusted_contacts_audit(fixture_placeholder integer);
CREATE TABLE public.baileys_tenant_response_outbox(fixture_placeholder integer);
CREATE TABLE public.baileys_tenant_inbound_journal(fixture_placeholder integer);
CREATE TABLE public.baileys_admin_audit(fixture_placeholder integer);
CREATE TABLE public.baileys_session_admin_audit(fixture_placeholder integer);
INSERT INTO public.clientes VALUES(1),(2);
INSERT INTO public.baileys_warmup_state(tenant_id,warmup_forced_ready) VALUES(1,true),(2,true);
`;
