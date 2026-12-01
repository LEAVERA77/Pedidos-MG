// No ejecuta la API ni Baileys. Salida limitada, sin credenciales ni nombres de roles.
import {auditStagingRoles} from '../staging/baileysStagingRoleAudit.js';
try {
 const r=await auditStagingRoles(process.env);
 console.log(`STAGING_ROLES_AUDIT runtime_basico=${r.runtimeIdentityAndBasicPrivileges?'OK':'NO'} gateway_basico=${r.gatewayIdentityAndBasicPrivileges?'OK':'NO'} gateway_parcial=${r.gatewayPartialAuditPassed?'OK':'NO'} tablas_faltantes=${r.missingProtectedTables} problemas=${r.issues.join(',')||'ninguno'}`);
 if(!r.runtimeIdentityAndBasicPrivileges||!r.gatewayIdentityAndBasicPrivileges||!r.gatewayPartialAuditPassed)process.exitCode=1;
} catch(e) {
 console.error(e?.message==='STAGING_ROLES_PREFLIGHT_RECHAZADO'?'STAGING_ROLES_PREFLIGHT_RECHAZADO':'STAGING_ROLES_AUDITORIA_FALLIDA');process.exitCode=1;
}
