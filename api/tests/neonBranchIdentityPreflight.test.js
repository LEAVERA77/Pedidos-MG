import {describe,it,expect,vi} from 'vitest';
import {verifyStagingBranchIdentity as verify} from '../staging/neonBranchIdentityPreflight.js';
const env=()=>({NEON_STAGING_PROJECT_ID:'hidden-glade-24680288',NEON_STAGING_BRANCH_ID:'br-noisy-lab-bfxngvki',NEON_STAGING_API_KEY:'secreto',NEON_STAGING_IDENTITY_CONFIRM:'VERIFICAR_RAMA_DESCARTABLE_SOLO_LECTURA',BAILEYS_STAGING_EXPECTED_HOST:'ep-ficticio.us-west-2.aws.neon.tech',BAILEYS_STAGING_EXPECTED_DB:'baileys_staging_disposable'});
function api({branch={},endpoint={},database={},status=200,throws=false}={}){
 const e=env(),calls=[];
 const fetcher=vi.fn(async(url,options)=>{calls.push({url,options});if(throws)throw Error('secreto');
 let payload=url.endsWith('/endpoints')?{endpoints:[{host:e.BAILEYS_STAGING_EXPECTED_HOST,branch_id:e.NEON_STAGING_BRANCH_ID,project_id:e.NEON_STAGING_PROJECT_ID,type:'read_write',disabled:false,...endpoint}]}:
 url.endsWith('/databases/baileys_staging_disposable')?{database:{name:e.BAILEYS_STAGING_EXPECTED_DB,branch_id:e.NEON_STAGING_BRANCH_ID,...database}}:
 {branch:{id:e.NEON_STAGING_BRANCH_ID,project_id:e.NEON_STAGING_PROJECT_ID,parent_id:'br-wandering-flower-bfpwpl2j',default:false,protected:false,...branch}};
 return {ok:status===200,json:async()=>payload}});
 return {fetcher,calls};
}
describe('identidad Neon por API de solo lectura',()=>{
 it('rechaza configuraciones inseguras antes de la red',async()=>{for(const change of [{NEON_STAGING_PROJECT_ID:'otro'},{NEON_STAGING_BRANCH_ID:'br-wandering-flower-bfpwpl2j'},{BAILEYS_STAGING_EXPECTED_DB:'asignacion_schema_prueba'},{BAILEYS_STAGING_EXPECTED_HOST:'ep-otro-pooler.us-west-2.aws.neon.tech'},{NEON_STAGING_API_KEY:''},{NEON_STAGING_IDENTITY_CONFIRM:''}]){const f=api();await expect(verify({...env(),...change},f)).rejects.toThrow('STAGING_IDENTIDAD_PREFLIGHT_RECHAZADO');expect(f.fetcher).not.toHaveBeenCalled()}});
 it('verifica proyecto, rama, padre, endpoint directo y base mediante GET sin redirecciones',async()=>{const f=api();expect(await verify(env(),f)).toEqual({projectVerified:true,branchVerified:true,directEndpointVerified:true,databaseVerified:true});expect(f.calls).toHaveLength(3);for(const c of f.calls){expect(c.options.method).toBe('GET');expect(c.options.redirect).toBe('error');expect(c.url).not.toContain('secreto')}});
 it('falla cerrado con datos inconsistentes, estados de error o errores de red sanitizados',async()=>{for(const opts of [{branch:{default:true}},{branch:{parent_id:'otra'}},{branch:{project_id:'otro'}},{branch:{protected:true}},{endpoint:{host:'otro'}},{endpoint:{disabled:true}},{database:{branch_id:'otra'}},{database:{name:'otra'}},{status:403},{throws:true}]){await expect(verify(env(),api(opts))).rejects.toThrow('STAGING_IDENTIDAD_NO_VERIFICADA')}});
});
