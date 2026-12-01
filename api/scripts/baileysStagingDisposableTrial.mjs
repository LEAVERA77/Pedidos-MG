// Prototipo: NO ejecutar hasta finalizar revisión de seguridad y prueba local.
import {runDisposableTrial} from '../staging/neonDisposableTrial.js';
const env={...process.env};
// Cualquier fallback a db/neon.js fallará en vez de usar las credenciales owner.
delete process.env.DB_CONNECTION;delete process.env.DATABASE_URL;delete process.env.NEON_STAGING_API_KEY;
try{
 const {createBaileysTenantIsolatedRuntime}=await import('../services/baileysTenantIsolatedRuntime.js');
 await runDisposableTrial(env,{createRuntime:createBaileysTenantIsolatedRuntime});
 console.log('STAGING_ENSAYO_SIMULADO_OK TENANTS=2 RESPUESTAS=2 LEASES_LIBERADOS CONEXIONES_CERRADAS LIMPIEZA_RAMA_PENDIENTE');
}catch(e){console.error(e?.message==='STAGING_DESCARTABLE_PREFLIGHT_RECHAZADO'?'STAGING_DESCARTABLE_PREFLIGHT_RECHAZADO':'STAGING_DESCARTABLE_FALLIDO_LIMPIEZA_MANUAL');process.exitCode=1}
