-- BORRADOR de fixture sintético para ensayo de runtime sin red.
-- NO es migración, NO es esquema productivo, NO contiene datos reales.
-- Contiene marcadores vacíos para tablas fuera del flujo probado. No demuestra
-- seguridad del outbox, journal, auditoría ni RLS. No ejecutar aún en Neon.
-- Requiere base descartable VACÍA y provisión/control externo de roles.
-- Sin IF NOT EXISTS: ante conflictos falla en vez de modificar objetos previos.
-- Bloqueo deliberado: este borrador solo puede probarse en PostgreSQL local
-- con el nombre aleatorio utilizado por el test. No habilita uso remoto.
DO $$ BEGIN
 IF inet_server_addr() <> '127.0.0.1'::inet OR inet_server_addr() IS NULL
    OR current_database() !~ '^gn_pool_test_[0-9a-f]{24}$'
    OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
               WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')) THEN
  RAISE EXCEPTION 'Fixture limitado a base local descartable vacía';
 END IF;
END $$;
CREATE TABLE public.clientes (id integer PRIMARY KEY);
CREATE TABLE public.usuarios (id integer PRIMARY KEY);
CREATE TABLE public.baileys_tenant_auth (
 tenant_id integer NOT NULL, category text NOT NULL, key_id text NOT NULL,
 nonce bytea NOT NULL, ciphertext bytea NOT NULL, auth_tag bytea NOT NULL,
 content_mac bytea NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,category,key_id));
CREATE TABLE public.baileys_tenant_fence (tenant_id integer PRIMARY KEY,generation bigint NOT NULL);
CREATE TABLE public.baileys_tenant_fence_identity (singleton boolean PRIMARY KEY,instance_id uuid NOT NULL);
INSERT INTO public.baileys_tenant_fence_identity VALUES(true,gen_random_uuid());
CREATE TABLE public.baileys_guard_contacts (
 tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,last_message_at timestamptz NOT NULL,
 repeat_hmac bytea,repeat_started_at timestamptz,repeat_count integer NOT NULL DEFAULT 0,muted_until timestamptz,
 PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_guard_inbound_ids (tenant_id integer NOT NULL,message_hmac bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,message_hmac));
CREATE TABLE public.baileys_guard_limits (tenant_id integer PRIMARY KEY,next_attempt_at timestamptz);
CREATE TABLE public.baileys_guard_attempts (tenant_id integer NOT NULL,attempted_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.baileys_warmup_state (tenant_id integer PRIMARY KEY,warmup_enabled boolean NOT NULL DEFAULT false,
 warmup_paused boolean NOT NULL DEFAULT false,warmup_started_at timestamptz,warmup_forced_ready boolean NOT NULL DEFAULT false,
 warmup_count_date date,warmup_daily_sent integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.baileys_tenant_safety (tenant_id integer PRIMARY KEY,paused boolean NOT NULL DEFAULT false,
 revision bigint NOT NULL DEFAULT 0,reason text,updated_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE public.baileys_tenant_optout (tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_trusted_contacts (tenant_id integer NOT NULL,contact_hmac bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,contact_hmac));
CREATE TABLE public.baileys_tenant_delivery_ledger (tenant_id integer NOT NULL,event_hmac bytea NOT NULL,
 state text NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,event_hmac));
-- Marcadores sin interfaz funcional para permitir que la inspección de ACL los
-- incluya: NO se usa ni valida funcionalidad de estas tablas en el ensayo.
CREATE TABLE public.baileys_tenant_safety_audit (fixture_placeholder integer);
CREATE TABLE public.baileys_trusted_contacts_audit (fixture_placeholder integer);
CREATE TABLE public.baileys_tenant_response_outbox (fixture_placeholder integer);
CREATE TABLE public.baileys_tenant_inbound_journal (fixture_placeholder integer);
CREATE TABLE public.baileys_admin_audit (fixture_placeholder integer);
CREATE TABLE public.baileys_session_admin_audit (fixture_placeholder integer);
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
INSERT INTO public.clientes VALUES (1),(2);
INSERT INTO public.baileys_warmup_state(tenant_id,warmup_forced_ready) VALUES (1,true),(2,true);
