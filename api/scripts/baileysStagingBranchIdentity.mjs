import {verifyStagingBranchIdentity} from '../staging/neonBranchIdentityPreflight.js';
try{await verifyStagingBranchIdentity(process.env);console.log('STAGING_IDENTIDAD_OK PROYECTO RAMA_HIJA ENDPOINT_DIRECTO BASE')}
catch(e){console.error(e?.message==='STAGING_IDENTIDAD_PREFLIGHT_RECHAZADO'?'STAGING_IDENTIDAD_PREFLIGHT_RECHAZADO':'STAGING_IDENTIDAD_NO_VERIFICADA');process.exitCode=1}
