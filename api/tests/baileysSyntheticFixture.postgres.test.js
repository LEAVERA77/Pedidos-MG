/* Servidor TLS de pruebas local explícito, no ejecutar en Neon. */
import {describe,it,expect,beforeAll,afterAll,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {EventEmitter} from 'node:events';
// Sin mock del módulo global: no se definen DB_CONNECTION ni DATABASE_URL.
import {ExperimentalChannelBindingClient} from '../db/pgRequireChannelBindingExperimental.js';
import {createBaileysTenantIsolatedRuntime} from '../services/baileysTenantIsolatedRuntime.js';
import {acquireBaileysTenantLease} from '../services/baileysTenantLease.js';
import {createExperimentalSeparatedPools as create} from '../staging/baileysSeparatedPools.js';
import {runSimulatedStagingTrial} from '../staging/baileysStagingSimulatedTrial.js';
const cert=process.env.PG_CHANNEL_BIND_TEST_CERT||'';
if(cert&&cert!=='/home/user/pg-test-cert.pem')throw Error('Solo fixture local explícita');
if(cert&&(process.env.DB_CONNECTION||process.env.DATABASE_URL))throw Error('La prueba exige ausencia de configuración global de BD');
const tables=['baileys_tenant_auth','baileys_tenant_fence','baileys_tenant_fence_identity','baileys_tenant_safety','baileys_tenant_optout','baileys_tenant_safety_audit','baileys_trusted_contacts','baileys_trusted_contacts_audit','baileys_tenant_delivery_ledger','baileys_tenant_response_outbox','baileys_tenant_inbound_journal','baileys_guard_contacts','baileys_guard_inbound_ids','baileys_guard_limits','baileys_guard_attempts','baileys_warmup_state','baileys_admin_audit','baileys_session_admin_audit'];
describe.skipIf(!cert)('fixture sintético: PostgreSQL TLS local, no Neon',()=>{
 const suffix=randomBytes(12).toString('hex'),name='gn_pool_test_'+suffix,rr='gn_pool_runtime_'+suffix,gr='gn_pool_gateway_'+suffix;
 let admin,owner,r,g,createdDb=false,createdR=false,createdG=false;
 const config=(user,database)=>({host:'127.0.0.1',port:55443,user,password:'local_disposable_test_only',database,enableChannelBinding:true,ssl:{rejectUnauthorized:true,servername:'127.0.0.1',ca:readFileSync(cert)}});
 beforeAll(async()=>{
  admin=new pg.Client(config('test_local','campo_offline_test'));await admin.connect();
  await admin.query(`CREATE ROLE "${rr}" LOGIN NOINHERIT PASSWORD 'local_disposable_test_only'`);createdR=true;
  await admin.query(`CREATE ROLE "${gr}" LOGIN NOINHERIT PASSWORD 'local_disposable_test_only'`);createdG=true;
  await admin.query(`CREATE DATABASE "${name}" TEMPLATE template0`);createdDb=true;
  owner=new pg.Client(config('test_local',name));await owner.connect();
  await owner.query(readFileSync(new URL('../staging/baileysSyntheticFixture.sql',import.meta.url),'utf8'));
  await owner.query('CREATE TABLE public.gn_sample(v text)');
  await owner.query(`REVOKE CREATE ON SCHEMA public FROM PUBLIC; REVOKE CREATE ON DATABASE "${name}" FROM PUBLIC`);
  await owner.query(`GRANT SELECT,INSERT ON public.gn_sample TO "${rr}"; GRANT SELECT ON public.clientes,public.usuarios TO "${rr}"`);
  await owner.query(`GRANT SELECT,INSERT,UPDATE,DELETE ON ${tables.map(t=>'public.'+t).join(',')} TO "${rr}"`);
  r=config(rr,name);g=config(gr,name);
 });
 afterAll(async()=>{await owner?.end();if(createdDb)await admin.query(`DROP DATABASE "${name}"`);if(createdR)await admin.query(`DROP ROLE "${rr}"`);if(createdG)await admin.query(`DROP ROLE "${gr}"`);await admin?.end()});
 it('rechaza aplicar el fixture en una base de nombre distinto',async()=>{
  const sql=readFileSync(new URL('../staging/baileysSyntheticFixture.sql',import.meta.url),'utf8');
  await expect(admin.query(sql)).rejects.toThrow('Fixture limitado a base local descartable vacía');
  expect((await admin.query("SELECT to_regclass('public.clientes') AS t")).rows[0].t).toBeNull();
 });
 it('rechaza repetir el fixture en una base con objetos previos',async()=>{
  const sql=readFileSync(new URL('../staging/baileysSyntheticFixture.sql',import.meta.url),'utf8');
  await expect(owner.query(sql)).rejects.toThrow('Fixture limitado a base local descartable vacía');
  expect((await owner.query('SELECT count(*)::int AS n FROM public.clientes')).rows[0].n).toBe(2);
 });
 it('verifica roles distintos y ejecuta transacciones en el pool de runtime',async()=>{
  const pair=await create({runtimeConfig:r,gatewayConfig:g});
  try{
   expect((await pair.runtimeDb.query('SELECT current_user AS u')).rows[0].u).toBe(rr);
   await pair.runtimeDb.transaction(db=>db.query("INSERT INTO gn_sample VALUES('ficticio')"));
   await expect(pair.runtimeDb.transaction(async db=>{await db.query("INSERT INTO gn_sample VALUES('rollback')");throw Error('ficticio')})).rejects.toThrow('ficticio');
   await expect(pair.runtimeDb.transaction(async db=>{await db.query("INSERT INTO gn_sample VALUES('abortada')");try{await db.query('SELECT * FROM inexistente')}catch{}return 'no confirmado'})).rejects.toThrow('Transacción no confirmada');
   expect((await owner.query('SELECT v FROM gn_sample')).rows).toEqual([{v:'ficticio'}]);
   expect((await pair.inspectGateway()).passed).toBe(true);
  }finally{await pair.close()}
 });
 it('ejecuta el ensayo de dos entidades real en BD local con pools y leases PLUS, sin mock global',async()=>{
  // El preflight Neon se alimenta solo con datos ficticios; los adaptadores
  // inyectados redirigen toda conexión a PostgreSQL local y nunca a Neon.
  const host='ep-ficticio.us-east-2.aws.neon.tech',db='baileys_staging_disposable';
  const url=user=>`postgresql://${user}:secret@${host}/${db}?sslmode=require&channel_binding=require`;
  const env={BAILEYS_STAGING_SIMULATED_CONFIRM:'SOLO_BD_DESCARTABLE_SIN_WHATSAPP',BAILEYS_STAGING_READONLY_CONFIRM:'SOLO_LECTURA_BASE_DE_PRUEBA',
   BAILEYS_STAGING_EXPECTED_HOST:host,BAILEYS_STAGING_EXPECTED_DB:db,BAILEYS_STAGING_RUNTIME_DB_CONNECTION:url('runtime'),BAILEYS_STAGING_GATEWAY_DB_CONNECTION:url('gateway')};
  class LocalClient extends ExperimentalChannelBindingClient {constructor(){super({...r,application_name:'local_trial_lease'})}}
  const result=await runSimulatedStagingTrial(env,{createPools:()=>create({runtimeConfig:r,gatewayConfig:g}),createRuntime:createBaileysTenantIsolatedRuntime,Client:LocalClient});
  expect(result).toEqual({tenants:2,simulatedReplies:2,stopped:true});
  const ledger=await owner.query('SELECT tenant_id,state FROM baileys_tenant_delivery_ledger WHERE tenant_id IN (1,2) ORDER BY tenant_id');
  expect(ledger.rows).toEqual([{tenant_id:1,state:'transport_returned'},{tenant_id:2,state:'transport_returned'}]);
  for(const id of [1,2]){
   const lock=await owner.query("SELECT pg_try_advisory_lock(hashtext('gestornova_baileys'),$1::integer) AS held",[id]);
   expect(lock.rows[0].held).toBe(true);
   await owner.query("SELECT pg_advisory_unlock(hashtext('gestornova_baileys'),$1::integer)",[id]);
  }
  const remaining=await owner.query('SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=$1 AND usename IN ($2,$3)',[name,rr,gr]);
  expect(remaining.rows[0].n).toBe(0);
 },15000);
 it('deniega gateway con privilegio indebido y credenciales o TLS erróneos',async()=>{
  await owner.query(`GRANT SELECT ON public.baileys_tenant_auth TO "${gr}"`);
  try{await expect(create({runtimeConfig:r,gatewayConfig:g})).rejects.toThrow('BAILEYS_POOLS_NO_VERIFICADOS')}
  finally{await owner.query(`REVOKE SELECT ON public.baileys_tenant_auth FROM "${gr}"`)}
  await expect(create({runtimeConfig:r,gatewayConfig:{...g,password:'erronea'}})).rejects.toThrow('BAILEYS_POOLS_NO_VERIFICADOS');
  await expect(create({runtimeConfig:r,gatewayConfig:{...g,ssl:{...g.ssl,ca:undefined}}})).rejects.toThrow('BAILEYS_POOLS_NO_VERIFICADOS');
 },15000);
});
