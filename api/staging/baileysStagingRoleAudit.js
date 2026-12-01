/** Auditoría parcial de SOLO LECTURA. No inicia API, runtime ni sockets.
 * No verifica de manera independiente la identidad de la rama Neon ni todos los
 * caminos de privilegios. Nunca usarla como autorización para producción.
 */
import {stagingSeparatedConfigs} from './baileysSeparatedPools.js';
import {ExperimentalChannelBindingClient} from '../db/pgRequireChannelBindingExperimental.js';
import {inspectBaileysGatewayIsolation} from '../services/baileysGatewayIsolationPreflight.js';

const IDENTITY_SQL = `SELECT current_user::text AS role, session_user::text AS session_role,
 current_database()::text AS database, r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls,
 has_schema_privilege(current_user,'public','CREATE') AS schema_create,
 has_database_privilege(current_user,current_database(),'CREATE') AS database_create,
 EXISTS(SELECT 1 FROM pg_catalog.pg_roles m WHERE pg_has_role(current_user,m.oid,'MEMBER') AND
 (m.rolsuper OR m.rolcreaterole OR m.rolcreatedb OR m.rolreplication OR m.rolbypassrls OR
 m.rolname IN ('pg_read_all_data','pg_write_all_data','pg_execute_server_program','pg_read_server_files','pg_write_server_files') OR
 has_schema_privilege(m.oid,'public','CREATE') OR has_database_privilege(m.oid,current_database(),'CREATE'))) AS dangerous_membership
 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`;
const flags=['rolsuper','rolcreaterole','rolcreatedb','rolreplication','rolbypassrls','schema_create','database_create','dangerous_membership'];
export async function auditStagingRoles(env,{Client=ExperimentalChannelBindingClient}={}){
 if(env.BAILEYS_STAGING_ROLE_AUDIT_CONFIRM!=='AUDITORIA_SOLO_LECTURA_SIN_WHATSAPP')throw Error('STAGING_ROLES_PREFLIGHT_RECHAZADO');
 let cfg;
 try{cfg=stagingSeparatedConfigs(env)}catch{throw Error('STAGING_ROLES_PREFLIGHT_RECHAZADO')}
 const clients=[];const started=new Set();let result,failed=false;
 try{
  for(const c of [cfg.runtimeConfig,cfg.gatewayConfig]){
   const client=new Client({...c,application_name:'baileys_staging_role_audit'});clients.push(client);
   await client.connect();await client.query('BEGIN READ ONLY');started.add(client);
  }
  const rows=[];
  for(const client of clients)rows.push((await client.query(IDENTITY_SQL)).rows[0]);
  const checks=rows.map((row,i)=>!!row&&row.role===[cfg.runtimeConfig,cfg.gatewayConfig][i].user&&
   row.session_role===row.role&&row.database===cfg.runtimeConfig.database&&flags.every(k=>row[k]===false));
  const gateway=await inspectBaileysGatewayIsolation({query:(...a)=>clients[1].query(...a)});
  result={runtimeIdentityAndBasicPrivileges:checks[0],gatewayIdentityAndBasicPrivileges:checks[1],
   gatewayPartialAuditPassed:gateway.passed,missingProtectedTables:gateway.missingTables,issues:gateway.issues};
 }catch{failed=true}
 finally{
  for(const client of clients){if(started.has(client))try{await client.query('ROLLBACK')}catch{failed=true}
   try{await client.end()}catch{failed=true}}
 }
 if(failed)throw Error('STAGING_ROLES_AUDITORIA_FALLIDA');
 return result;
}
