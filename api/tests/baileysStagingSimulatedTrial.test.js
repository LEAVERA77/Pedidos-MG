import {describe,it,expect,vi} from 'vitest';
import {runSimulatedStagingTrial as run} from '../staging/baileysStagingSimulatedTrial.js';
const env=()=>({BAILEYS_STAGING_SIMULATED_CONFIRM:'SOLO_BD_DESCARTABLE_SIN_WHATSAPP',BAILEYS_STAGING_READONLY_CONFIRM:'SOLO_LECTURA_BASE_DE_PRUEBA',BAILEYS_STAGING_EXPECTED_HOST:'ep-ficticio.us-east-2.aws.neon.tech',BAILEYS_STAGING_EXPECTED_DB:'baileys_staging_disposable',BAILEYS_STAGING_RUNTIME_DB_CONNECTION:'postgresql://runtime:secret@ep-ficticio.us-east-2.aws.neon.tech/baileys_staging_disposable?sslmode=require&channel_binding=require',BAILEYS_STAGING_GATEWAY_DB_CONNECTION:'postgresql://gateway:secret@ep-ficticio.us-east-2.aws.neon.tech/baileys_staging_disposable?sslmode=require&channel_binding=require'});
function setup({badFixture=false,badReply=false,failStart=false,failStop=false}={}){
 const close=vi.fn(async()=>{}),stop=vi.fn(async(id)=>{if(failStop)throw Error('secret');sockets.get(id)?.ws.close()}),sockets=new Map();
 const createPools=vi.fn(async()=>({runtimeDb:{query:async()=>({rows:[{tenants:badFixture?1:2,ready:2}]})},assertGatewayAuthDenied:async()=>true,close}));
 const createRuntime=vi.fn(o=>({async start(id){if(failStart)throw Error('secret');const s=await o.managerDependencies.makeSocket({tenantId:id,auth:{}});sockets.set(id,s);s.ev.on('messages.upsert',async()=>o.handleBot({},id,{senderDigits:'5493436980000',sendReply:async({bodyText})=>{await s.sendMessage('5493436980000@s.whatsapp.net',{text:badReply?'cruce':bodyText});return {ok:true}}}))},status(){return {status:'connected'}},stop}));
 return {createPools,createRuntime,close,stop,sockets};
}
describe('ejecutor de staging sin WhatsApp',()=>{
 it('no conecta sin doble confirmación o base descartable fijada',async()=>{for(const e of [{...env(),BAILEYS_STAGING_SIMULATED_CONFIRM:''},{...env(),BAILEYS_STAGING_EXPECTED_DB:'asignacion_schema_prueba'}]){const f=setup();await expect(run(e,f)).rejects.toThrow('STAGING_RUNTIME_PREFLIGHT_RECHAZADO');expect(f.createPools).not.toHaveBeenCalled()}});
 it('simula dos respuestas aisladas, detiene ambos y cierra pools',async()=>{const f=setup();expect(await run(env(),f)).toEqual({tenants:2,simulatedReplies:2,stopped:true});expect(f.stop).toHaveBeenCalledTimes(2);expect(f.close).toHaveBeenCalledOnce();for(const s of f.sockets.values())expect(s.closed).toBe(true)});
 it('falla cerrado y limpia ante fixture incorrecto, fallo de arranque, cruce o fallo al detener',async()=>{for(const opts of [{badFixture:true},{failStart:true},{badReply:true},{failStop:true}]){const f=setup(opts);await expect(run(env(),f)).rejects.toThrow('STAGING_RUNTIME_ENSAYO_FALLIDO');expect(f.close).toHaveBeenCalledOnce();if(!opts.badFixture)expect(f.stop).toHaveBeenCalledTimes(2)}});
 it('espera ambos arranques antes de limpiar cuando uno falla',async()=>{
  const f=setup();let release;const pending=new Promise(resolve=>{release=resolve});
  f.createRuntime=()=>({start:id=>id===1?Promise.reject(Error('fallo')):pending,stop:f.stop,status:()=>({status:'connecting'})});
  const trial=run(env(),f);const rejected=expect(trial).rejects.toThrow('STAGING_RUNTIME_ENSAYO_FALLIDO');
  await new Promise(resolve=>setTimeout(resolve,10));expect(f.stop).not.toHaveBeenCalled();expect(f.close).not.toHaveBeenCalled();
  release();await rejected;expect(f.stop).toHaveBeenCalledTimes(2);expect(f.close).toHaveBeenCalledOnce();
 });
});
