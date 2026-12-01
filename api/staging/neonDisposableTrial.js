/** Ensayo integral experimental SOLO para rama/base descartables verificadas.
 * Crea roles y objetos ficticios persistentes; la limpieza final consiste en
 * eliminar la rama en Neon por operador. No usar con datos o WhatsApp reales.
 * El script llamador debe retirar DB_CONNECTION/DATABASE_URL del entorno global
 * antes de cargar el runtime para impedir cualquier fallback a la conexión owner.
 */
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {nodeProbeConfig} from './neonNodeChannelBindingProbe.js';
import {ExperimentalChannelBindingClient} from '../db/pgRequireChannelBindingExperimental.js';
import {verifyStagingBranchIdentity} from './neonBranchIdentityPreflight.js';
import {runSimulatedStagingTrial} from './baileysStagingSimulatedTrial.js';
import {FIXTURE_SQL,FIXTURE_TABLES} from './neonDisposableFixture.js';
const BLOCK='STAGING_DESCARTABLE_PREFLIGHT_RECHAZADO',FAIL='STAGING_DESCARTABLE_FALLIDO_LIMPIEZA_MANUAL';
const BRANCH='br-mute-hat-bfroag5i',DB='baileys_staging_disposable';
const Q=pg.escapeIdentifier;
export async function runDisposableTrial(env,{verifyIdentity=verifyStagingBranchIdentity,Client=ExperimentalChannelBindingClient,
 runTrial=runSimulatedStagingTrial,createRuntime}={}){
 if(env.BAILEYS_STAGING_DISPOSABLE_CONFIRM!=='CREAR_DATOS_FICTICIOS_SOLO_RAMA_DESCARTABLE'||env.NEON_STAGING_BRANCH_ID!==BRANCH||
    env.BAILEYS_STAGING_EXPECTED_DB!==DB||!createRuntime||process.env.DB_CONNECTION||process.env.DATABASE_URL)throw Error(BLOCK);
 let config;
 try{config=nodeProbeConfig(env);if(config.host.includes('-pooler.')||config.database!==DB)throw Error(BLOCK)}catch{throw Error(BLOCK)}
 // Nada de PostgreSQL ni DDL antes de verificar proyecto, padre, rama, base y host.
 try{const v=await verifyIdentity(env);if(!v?.projectVerified||!v.branchVerified||!v.directEndpointVerified||!v.databaseVerified)throw Error(BLOCK)}catch{throw Error(BLOCK)}
 const suffix=randomBytes(10).toString('hex'),runtime='gn_rt_'+suffix,gateway='gn_gw_'+suffix;
 const rp=randomBytes(32).toString('hex'),gp=randomBytes(32).toString('hex');
 let owner,began=false,committed=false,failed=false;
 try{
  owner=new Client({...config,application_name:'baileys_staging_owner_fixture'});await owner.connect();
  await owner.query('BEGIN');began=true;
  await owner.query("SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='20s'");
  const check=await owner.query(`SELECT current_database()::text AS db,current_user::text AS role,
    pg_try_advisory_xact_lock(hashtext('baileys_disposable_fixture')) AS locked,
    (SELECT count(*)::int FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public') AS relations,
    (SELECT count(*)::int FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') AS functions,
    (SELECT count(*)::int FROM pg_catalog.pg_type t JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typtype IN ('e','d','c','r','m')) AS types,
    (SELECT count(*)::int FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('public','information_schema') AND left(nspname,3)<>'pg_') AS other_schemas,
    (SELECT count(*)::int FROM pg_catalog.pg_roles WHERE rolname IN ($1,$2)) AS collisions`,[runtime,gateway]);
  const x=check.rows[0];if(!x||x.db!==DB||x.role!==config.user||x.locked!==true||x.relations!==0||x.functions!==0||x.types!==0||x.other_schemas!==0||x.collisions!==0)throw Error(FAIL);
  // Passwords van como parámetros, no en texto SQL ni logs de aplicación.
  // Se crean roles efímeros con privilegios mínimos para este ensayo, no de consola.
  await owner.query("SELECT set_config('baileys_fixture.rt_name',$1,true),set_config('baileys_fixture.rt_pass',$2,true),set_config('baileys_fixture.gw_name',$3,true),set_config('baileys_fixture.gw_pass',$4,true)",[runtime,rp,gateway,gp]);
  await owner.query(`DO $$ BEGIN
   EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',current_setting('baileys_fixture.rt_name'),current_setting('baileys_fixture.rt_pass'));
   EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',current_setting('baileys_fixture.gw_name'),current_setting('baileys_fixture.gw_pass'));
  END $$`);
  await owner.query(`REVOKE CREATE ON DATABASE ${Q(DB)} FROM PUBLIC; REVOKE CREATE ON SCHEMA public FROM PUBLIC;`);
  await owner.query(FIXTURE_SQL);
  const tables=FIXTURE_TABLES.map(t=>`public.${Q(t)}`).join(',');
  await owner.query(`REVOKE ALL ON ${tables},public.clientes,public.usuarios FROM PUBLIC;
   GRANT CONNECT ON DATABASE ${Q(DB)} TO ${Q(runtime)},${Q(gateway)};
   GRANT USAGE ON SCHEMA public TO ${Q(runtime)},${Q(gateway)};
   GRANT SELECT ON public.clientes,public.usuarios TO ${Q(runtime)};
   GRANT SELECT,INSERT,UPDATE,DELETE ON ${tables} TO ${Q(runtime)};`);
  const commit=await owner.query('COMMIT');began=false;if(commit.command!=='COMMIT')throw Error(FAIL);committed=true;
  const mkUrl=(name,password)=>{const u=new URL(env.DB_CONNECTION);u.username=name;u.password=password;return u.toString()};
  const testEnv={...env,BAILEYS_STAGING_SIMULATED_CONFIRM:'SOLO_BD_DESCARTABLE_SIN_WHATSAPP',
   BAILEYS_STAGING_RUNTIME_DB_CONNECTION:mkUrl(runtime,rp),BAILEYS_STAGING_GATEWAY_DB_CONNECTION:mkUrl(gateway,gp)};
  await runTrial(testEnv,{Client,createRuntime});
  // Confirma que los leases de ambas entidades se soltaron.
  for(const id of [1,2]){
   const l=await owner.query("SELECT pg_try_advisory_lock(hashtext('gestornova_baileys'),$1::integer) AS held",[id]);
   if(l.rows[0]?.held!==true)throw Error(FAIL);
   const u=await owner.query("SELECT pg_advisory_unlock(hashtext('gestornova_baileys'),$1::integer) AS unlocked",[id]);
   if(u.rows[0]?.unlocked!==true)throw Error(FAIL);
  }
  const sessions=await owner.query('SELECT count(*)::int AS n FROM pg_catalog.pg_stat_activity WHERE datname=$1 AND usename IN ($2,$3)',[DB,runtime,gateway]);
  if(sessions.rows[0]?.n!==0)throw Error(FAIL);
 }catch{failed=true}
 finally{
  if(owner){if(began)try{await owner.query('ROLLBACK')}catch{failed=true}try{await owner.end()}catch{failed=true}}
 }
 if(failed||!committed)throw Error(FAIL);
 return {tenants:2,repliesSimulated:2,locksReleased:true,connectionsClosed:true,manualBranchDeletionRequired:true};
}
