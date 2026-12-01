import {describe,it,expect,vi} from 'vitest';
import {runDisposableTrial as run} from '../staging/neonDisposableTrial.js';
const env=()=>({NEON_STAGING_BRANCH_ID:'br-mute-hat-bfroag5i',BAILEYS_STAGING_DISPOSABLE_CONFIRM:'CREAR_DATOS_FICTICIOS_SOLO_RAMA_DESCARTABLE',BAILEYS_STAGING_READONLY_CONFIRM:'SOLO_LECTURA_BASE_DE_PRUEBA',BAILEYS_STAGING_EXPECTED_HOST:'ep-ficticio.us-east-2.aws.neon.tech',BAILEYS_STAGING_EXPECTED_DB:'baileys_staging_disposable',DB_CONNECTION:'postgresql://neondb_owner:secret@ep-ficticio.us-east-2.aws.neon.tech/baileys_staging_disposable?sslmode=require&channel_binding=require'});
const identity={projectVerified:true,branchVerified:true,directEndpointVerified:true,databaseVerified:true};
function fake({hasObjects=false,failFixture=false,failTrial=false,lockHeld=false}={}){
 const calls=[],verifyIdentity=vi.fn(async()=>identity),runTrial=vi.fn(async()=>{if(failTrial)throw Error('secret')}),createRuntime=()=>{};
 class Client{async connect(){calls.push('connect')} async end(){calls.push('end')} async query(q){calls.push(q);
  if(q.includes('AS relations'))return {rows:[{db:'baileys_staging_disposable',role:'neondb_owner',locked:true,relations:hasObjects?1:0,functions:0,types:0,other_schemas:0,collisions:0}]};
  if(q.includes('CREATE TABLE public.clientes')&&failFixture)throw Error('secret');
  if(q==='COMMIT')return {command:'COMMIT'};
  if(q.includes('pg_try_advisory_lock'))return {rows:[{held:!lockHeld}]};
  if(q.includes('pg_advisory_unlock'))return {rows:[{unlocked:true}]};
  if(q.includes('pg_stat_activity'))return {rows:[{n:0}]};return {rows:[]}}
 }
 return {calls,verifyIdentity,runTrial,createRuntime,Client};
}
describe('provisión de rama descartable',()=>{
 it('bloquea rama, base o confirmación incorrectas sin conectar ni verificar',async()=>{for(const change of [{NEON_STAGING_BRANCH_ID:'br-wandering-flower-bfpwpl2j'},{BAILEYS_STAGING_EXPECTED_DB:'asignacion_schema_prueba'},{BAILEYS_STAGING_DISPOSABLE_CONFIRM:''}]){const f=fake();await expect(run({...env(),...change},f)).rejects.toThrow('STAGING_DESCARTABLE_PREFLIGHT_RECHAZADO');expect(f.verifyIdentity).not.toHaveBeenCalled();expect(f.calls).toEqual([])}});
 it('no conecta si la API no verifica el destino',async()=>{const f=fake();f.verifyIdentity.mockRejectedValue(Error('secret'));await expect(run(env(),f)).rejects.toThrow('STAGING_DESCARTABLE_PREFLIGHT_RECHAZADO');expect(f.calls).toEqual([])});
 it('hace rollback y cierra si la base no está vacía o falla la preparación',async()=>{for(const opts of [{hasObjects:true},{failFixture:true}]){const f=fake(opts);await expect(run(env(),f)).rejects.toThrow('STAGING_DESCARTABLE_FALLIDO_LIMPIEZA_MANUAL');expect(f.calls).toContain('ROLLBACK');expect(f.calls.at(-1)).toBe('end');expect(f.runTrial).not.toHaveBeenCalled()}});
 it('confirma fixture, simula, comprueba locks y sesiones y exige eliminación manual',async()=>{const f=fake();expect(await run(env(),f)).toEqual({tenants:2,repliesSimulated:2,locksReleased:true,connectionsClosed:true,manualBranchDeletionRequired:true});expect(f.calls).toContain('COMMIT');expect(f.runTrial).toHaveBeenCalledOnce();expect(f.calls.at(-1)).toBe('end');const commands=f.calls.join('\n');expect(commands).not.toContain('secret')});
 it('falla cerrado tras commit si falla runtime o lease, cierra owner y no declara limpieza',async()=>{for(const opts of [{failTrial:true},{lockHeld:true}]){const f=fake(opts);await expect(run(env(),f)).rejects.toThrow('STAGING_DESCARTABLE_FALLIDO_LIMPIEZA_MANUAL');expect(f.calls).toContain('COMMIT');expect(f.calls.at(-1)).toBe('end')}});
});
