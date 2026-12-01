/** Ensayo experimental con sockets y bot totalmente simulados, nunca en server.js.
 * Requiere BD descartable previamente provisionada y credenciales de roles
 * limitados. NO crea/esquema/roles ni borra datos; el operador elimina la BD.
 */
import {EventEmitter} from 'node:events';
import {randomBytes} from 'node:crypto';
import {stagingSeparatedConfigs,createExperimentalSeparatedPools} from './baileysSeparatedPools.js';
import {ExperimentalChannelBindingClient} from '../db/pgRequireChannelBindingExperimental.js';
import {acquireBaileysTenantLease} from '../services/baileysTenantLease.js';

const BLOCK='STAGING_RUNTIME_PREFLIGHT_RECHAZADO',FAIL='STAGING_RUNTIME_ENSAYO_FALLIDO';
async function waitUntil(predicate,timeout=8000){
 const end=Date.now()+timeout;while(Date.now()<end){if(predicate())return;await new Promise(r=>setTimeout(r,25))}
 throw Error(FAIL);
}
export async function runSimulatedStagingTrial(env,{createPools=createExperimentalSeparatedPools,createRuntime,acquireLease=acquireBaileysTenantLease,Client=ExperimentalChannelBindingClient}={}){
 // Nombre fijo, doble confirmación y endpoint directo; no garantiza por sí solo
 // identidad de proyecto/rama ni que la BD sea descartable: verificar en consola.
 if(env.BAILEYS_STAGING_SIMULATED_CONFIRM!=='SOLO_BD_DESCARTABLE_SIN_WHATSAPP'||env.BAILEYS_STAGING_EXPECTED_DB!=='baileys_staging_disposable'||typeof createRuntime!=='function')throw Error(BLOCK);
 let cfg;try{cfg=stagingSeparatedConfigs(env)}catch{throw Error(BLOCK)}
 let pools,runtime;let failed=false,stopped=false;const sockets=new Map(),results=[];
 try{
  pools=await createPools(cfg);
  if(await pools.assertGatewayAuthDenied()!==true)throw Error(FAIL);
  const fixture=await pools.runtimeDb.query(`SELECT (SELECT count(*)::int FROM public.clientes WHERE id IN (1,2)) AS tenants,
   (SELECT count(*)::int FROM public.baileys_warmup_state WHERE tenant_id IN (1,2) AND warmup_forced_ready) AS ready`);
  if(fixture.rows[0]?.tenants!==2||fixture.rows[0]?.ready!==2)throw Error(FAIL);
  // El constructor ignora los parámetros de URL del coordinador y aplica la
  // configuración TLS/PLUS verificada del rol runtime en cada conexión de lease.
  class LeaseClient extends Client {constructor(){super({...cfg.runtimeConfig,application_name:'baileys_staging_simulated_lease'})}}
  // La URL se procesa en memoria, nunca se muestra ni se usa para fallback.
  const leaseUrl=env.BAILEYS_STAGING_RUNTIME_DB_CONNECTION;
  const key=randomBytes(32).toString('base64');let clock=100000;
  runtime=createRuntime({db:pools.runtimeDb,guardKeyBase64:key,authKeyBase64:key,sleep:async ms=>{clock+=ms},now:()=>clock,random:()=>0,
   managerDependencies:{acquireLease:(id,onLost)=>acquireLease(id,{onLost,requireFence:true,Client:LeaseClient,connectionString:leaseUrl}),
    makeSocket:async({tenantId,auth})=>{const s={auth,ev:new EventEmitter(),closed:false,sent:[],ws:{close(){s.closed=true}},
      readMessages:async()=>{},sendPresenceUpdate:async()=>{},sendMessage:async(jid,msg)=>{s.sent.push({jid,msg});return {id:'simulado'}}};sockets.set(tenantId,s);return s},makeQr:async()=>''},
   extractText:m=>m.message.conversation||'',isStop:t=>t==='STOP',buildPayload:async()=>({}),
   handleBot:async(_payload,id,{sendReply,senderDigits})=>results.push(await sendReply({tenantId:id,toDigits:senderDigits,bodyText:`respuesta ${id}`})),
  });
  // Esperar AMBOS arranques incluso si uno falla: no intentar limpiar mientras
  // el otro todavía está abriendo un socket simulado o adquiriendo su lease.
  const starts=await Promise.allSettled([runtime.start(1),runtime.start(2)]);
  if(starts.some(s=>s.status!=='fulfilled'))throw Error(FAIL);
  if(sockets.size!==2)throw Error(FAIL);
  for(const s of sockets.values())s.ev.emit('connection.update',{connection:'open'});
  await waitUntil(()=>[1,2].every(id=>runtime.status(id).status==='connected'));
  const jid='5493436980000@s.whatsapp.net';
  for(const id of [1,2])sockets.get(id).ev.emit('messages.upsert',{type:'notify',messages:[{key:{remoteJid:jid,id:'ensayo-simulado'},messageTimestamp:Math.floor(Date.now()/1000),message:{conversation:'hola'}}]});
  await waitUntil(()=>results.length===2);
  if(results.some(x=>!x.ok)||[1,2].some(id=>{const sent=sockets.get(id).sent;return sent.length!==1||sent[0].jid!==jid||sent[0].msg.text!==`respuesta ${id}`}))throw Error(FAIL);
 }catch{failed=true}
 finally{
  if(runtime){const stops=await Promise.allSettled([runtime.stop(1),runtime.stop(2)]);if(stops.some(x=>x.status!=='fulfilled'))failed=true;
   stopped=[...sockets.values()].every(s=>s.closed);if(!stopped)failed=true}
  if(pools)try{await pools.close()}catch{failed=true}
 }
 if(failed||!stopped)throw Error(FAIL);
 return {tenants:2,simulatedReplies:2,stopped:true};
}
