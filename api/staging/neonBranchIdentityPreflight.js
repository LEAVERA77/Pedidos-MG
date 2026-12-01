/** Verificación de metadatos de Neon de solo lectura: no conecta a Postgres.
 * La clave de API puede tener permisos amplios aunque aquí solo se usa GET.
 * La identidad verificada no equivale a seguridad del runtime ni a BD vacía.
 */
const PROJECT='hidden-glade-24680288',PARENT='br-wandering-flower-bfpwpl2j',DATABASE='baileys_staging_disposable';
const FAIL='STAGING_IDENTIDAD_NO_VERIFICADA',BLOCK='STAGING_IDENTIDAD_PREFLIGHT_RECHAZADO';
export async function verifyStagingBranchIdentity(env,{fetcher=globalThis.fetch}={}){
 const {NEON_STAGING_API_KEY:key,NEON_STAGING_BRANCH_ID:branch,BAILEYS_STAGING_EXPECTED_HOST:host}=env;
 if(env.NEON_STAGING_PROJECT_ID!==PROJECT||!/^br-[a-z0-9-]+$/.test(branch||'')||branch===PARENT||
    env.BAILEYS_STAGING_EXPECTED_DB!==DATABASE||!/^ep-[a-z0-9-]+\.[a-z0-9-]+(?:\.[a-z0-9-]+)*\.neon\.tech$/.test(host||'')||host.includes('-pooler.')||
    typeof key!=='string'||!key||typeof fetcher!=='function'||env.NEON_STAGING_IDENTITY_CONFIRM!=='VERIFICAR_RAMA_DESCARTABLE_SOLO_LECTURA')throw Error(BLOCK);
 const root=`https://console.neon.tech/api/v2/projects/${PROJECT}/branches/${branch}`;
 try{
  const get=async url=>{
   const response=await fetcher(url,{method:'GET',headers:{authorization:`Bearer ${key}`,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error(FAIL);return response.json();
  };
  const [b,e,d]=await Promise.all([get(root),get(`${root}/endpoints`),get(`${root}/databases/${DATABASE}`)]);
  const row=b?.branch,entries=e?.endpoints,db=d?.database;
  if(!row||row.id!==branch||row.project_id!==PROJECT||row.parent_id!==PARENT||row.default!==false||row.protected!==false||
     !Array.isArray(entries)||!entries.some(x=>x.host===host&&x.branch_id===branch&&x.project_id===PROJECT&&x.type==='read_write'&&x.disabled===false)||
     !db||db.branch_id!==branch||db.name!==DATABASE)throw Error(FAIL);
  return {projectVerified:true,branchVerified:true,directEndpointVerified:true,databaseVerified:true};
 }catch{throw Error(FAIL)}
}
