import {describe,it,expect} from 'vitest';
import {auditStagingRoles} from '../staging/baileysStagingRoleAudit.js';
const env=()=>({BAILEYS_STAGING_ROLE_AUDIT_CONFIRM:'AUDITORIA_SOLO_LECTURA_SIN_WHATSAPP',BAILEYS_STAGING_READONLY_CONFIRM:'SOLO_LECTURA_BASE_DE_PRUEBA',BAILEYS_STAGING_EXPECTED_HOST:'ep-ficticio.us-east-2.aws.neon.tech',BAILEYS_STAGING_EXPECTED_DB:'testdb',BAILEYS_STAGING_RUNTIME_DB_CONNECTION:'postgresql://runtime:secret@ep-ficticio.us-east-2.aws.neon.tech/testdb?sslmode=require&channel_binding=require',BAILEYS_STAGING_GATEWAY_DB_CONNECTION:'postgresql://gateway:secret@ep-ficticio.us-east-2.aws.neon.tech/testdb?sslmode=require&channel_binding=require'});
function fixture({failConnect=false,failRollback=false,missing=0,dangerous=false}={}){
 const all=[];
 class Client{constructor(c){this.c=c;this.calls=[];all.push(this)}
 async connect(){this.calls.push('connect');if(failConnect&&this.c.user==='gateway')throw Error('secreto')}
 async query(q){this.calls.push(q);if(q==='ROLLBACK'&&failRollback)throw Error('secret');
 if(q.includes('current_user::text AS role'))return {rows:[{role:this.c.user,session_role:this.c.user,database:'testdb',rolsuper:dangerous,rolcreaterole:false,rolcreatedb:false,rolreplication:false,rolbypassrls:false,schema_create:false,database_create:false,dangerous_membership:false}]};
 if(q.includes('WITH reachable'))return {rows:[{current_role:'gateway',session_role:'gateway',missing_tables:missing,dangerous_role:false,can_create:false,table_access:false,callable_definer:false}]};return {rows:[]}}
 async end(){this.calls.push('end')}
 }
 return {Client,all};
}
describe('auditoría staging solo lectura',()=>{
 it('requiere confirmación y rechaza destinos o roles incorrectos antes de conectar',async()=>{for(const e of [{...env(),BAILEYS_STAGING_ROLE_AUDIT_CONFIRM:''},{...env(),BAILEYS_STAGING_EXPECTED_DB:'otra'},{...env(),BAILEYS_STAGING_GATEWAY_DB_CONNECTION:env().BAILEYS_STAGING_RUNTIME_DB_CONNECTION}]){const f=fixture();await expect(auditStagingRoles(e,f)).rejects.toThrow('STAGING_ROLES_PREFLIGHT_RECHAZADO');expect(f.all).toHaveLength(0)}});
 it('audita ambos roles en transacciones de solo lectura y cierra conexiones',async()=>{const f=fixture();const r=await auditStagingRoles(env(),f);expect(r).toMatchObject({runtimeIdentityAndBasicPrivileges:true,gatewayIdentityAndBasicPrivileges:true,gatewayPartialAuditPassed:true,missingProtectedTables:0});for(const c of f.all){expect(c.calls).toContain('BEGIN READ ONLY');expect(c.calls).toContain('ROLLBACK');expect(c.calls.at(-1)).toBe('end')}});
 it('reporta tablas ausentes y roles peligrosos sin declararlos seguros',async()=>{const f=fixture({missing:18,dangerous:true});const r=await auditStagingRoles(env(),f);expect(r.runtimeIdentityAndBasicPrivileges).toBe(false);expect(r.gatewayPartialAuditPassed).toBe(false);expect(r.issues).toContain('protected_tables_missing')});
 it('cierra conexiones y oculta errores en fallo de conexión y rollback',async()=>{for(const opts of [{failConnect:true},{failRollback:true}]){const f=fixture(opts);await expect(auditStagingRoles(env(),f)).rejects.toThrow('STAGING_ROLES_AUDITORIA_FALLIDA');for(const c of f.all)expect(c.calls.at(-1)).toBe('end')}});
});
