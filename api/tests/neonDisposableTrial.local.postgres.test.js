/* Solo PostgreSQL local explícito. No conecta a Neon ni utiliza datos reales. */
import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {readFileSync} from 'node:fs';
import {ExperimentalChannelBindingClient as Base} from '../db/pgRequireChannelBindingExperimental.js';
import {createExperimentalSeparatedPools} from '../staging/baileysSeparatedPools.js';
import {runSimulatedStagingTrial} from '../staging/baileysStagingSimulatedTrial.js';
import {runDisposableTrial} from '../staging/neonDisposableTrial.js';
import {createBaileysTenantIsolatedRuntime} from '../services/baileysTenantIsolatedRuntime.js';
const cert=process.env.PG_CHANNEL_BIND_TEST_CERT||'';
if(cert&&cert!=='/home/user/pg-test-cert.pem')throw Error('Solo fixture local explícita');
if(cert&&(process.env.DB_CONNECTION||process.env.DATABASE_URL))throw Error('Se exige ausencia de DB global');
const db='baileys_staging_disposable',password='local_disposable_test_only';
const local=c=>({...c,host:'127.0.0.1',port:55443,ssl:{rejectUnauthorized:true,servername:'127.0.0.1',ca:readFileSync(cert)},enableChannelBinding:true});
class LocalClient extends Base {constructor(c){super(local(c))}}
const e={NEON_STAGING_BRANCH_ID:'br-mute-hat-bfroag5i',BAILEYS_STAGING_DISPOSABLE_CONFIRM:'CREAR_DATOS_FICTICIOS_SOLO_RAMA_DESCARTABLE',BAILEYS_STAGING_READONLY_CONFIRM:'SOLO_LECTURA_BASE_DE_PRUEBA',BAILEYS_STAGING_EXPECTED_HOST:'ep-ficticio.us-east-2.aws.neon.tech',BAILEYS_STAGING_EXPECTED_DB:db,DB_CONNECTION:'postgresql://test_local:local_disposable_test_only@ep-ficticio.us-east-2.aws.neon.tech/baileys_staging_disposable?sslmode=require&channel_binding=require'};
describe.skipIf(!cert)('ensayo de provisión solo en PostgreSQL local',()=>{
 let admin,created=false;
 beforeAll(async()=>{
  admin=new LocalClient({user:'test_local',password,database:'campo_offline_test'});await admin.connect();
  const exists=await admin.query("SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname=$1) AS db,EXISTS(SELECT 1 FROM pg_roles WHERE rolname ~ '^gn_(rt|gw)_[0-9a-f]{20}$') AS roles",[db]);
  if(exists.rows[0].db||exists.rows[0].roles)throw Error('Fixture local no vacía');
  await admin.query(`CREATE DATABASE "${db}" TEMPLATE template0`);created=true;
 });
 afterAll(async()=>{if(created){await admin.query(`DROP DATABASE "${db}"`);const r=await admin.query("SELECT rolname FROM pg_roles WHERE rolname ~ '^gn_(rt|gw)_[0-9a-f]{20}$'");for(const {rolname} of r.rows)await admin.query(`DROP ROLE "${rolname}"`)}await admin?.end()});
 it('provisiona, simula dos tenants, confirma locks y cierra conexiones, sin mocks de runtime',async()=>{
  const verified=async()=>({projectVerified:true,branchVerified:true,directEndpointVerified:true,databaseVerified:true});
  const runTrial=(env,{Client,createRuntime})=>runSimulatedStagingTrial(env,{Client,createRuntime,
   createPools:({runtimeConfig,gatewayConfig})=>createExperimentalSeparatedPools({runtimeConfig:local(runtimeConfig),gatewayConfig:local(gatewayConfig)})});
  const r=await runDisposableTrial(e,{verifyIdentity:verified,Client:LocalClient,runTrial,createRuntime:createBaileysTenantIsolatedRuntime});
  expect(r).toEqual({tenants:2,repliesSimulated:2,locksReleased:true,connectionsClosed:true,manualBranchDeletionRequired:true});
  const roles=await admin.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname ~ '^gn_(rt|gw)_[0-9a-f]{20}$'");expect(roles.rows[0].n).toBe(2);
 },25000);
});
