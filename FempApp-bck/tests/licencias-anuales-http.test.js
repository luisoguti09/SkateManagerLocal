'use strict';
const {test,after}=require('node:test'),assert=require('node:assert/strict'),express=require('express'),jwt=require('jsonwebtoken'),{createHmac}=require('node:crypto');
const {fixture}=require('./licencias-anuales.test');
process.env.JWT_SECRET='prueba-http-licencia-no-produccion';
const f=fixture();f.u.nombre='Persona prueba';f.u.dni='100';f.u.toJSON=()=>({...f.u});
const users=[f.u,{id:99,rol:'tesoreria',estado:'aprobado',aprobado:true,sessionVersion:0},{id:98,rol:'administrador',estado:'aprobado',aprobado:true,sessionVersion:0}];
const Usuario={findByPk:async id=>users.find(u=>u.id===Number(id)),findAll:async()=>[f.u]};
require.cache[require.resolve('../models/usuario.model')]={exports:Usuario};
require.cache[require.resolve('../services/cuenta')]={exports:{wrap:fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(e=>res.status(e.status||500).json({error:e.message}))}};
f.env.MP_LICENCIAS_WEBHOOK_SECRET='webhook-local-test';let gets=0;f.provider.pago=async id=>{assert.equal(id,'100');gets++;return f.payment();};f.provider.verificar=async()=>({connected:true});
const Perfil={findAll:async ({where})=>{
 const {Op}=require('sequelize');assert.equal(where.activa,true);assert.deepEqual(where.usuarioId[Op.in],[f.u.id]);
 assert.equal(where[Op.or][0].temporada,'2027');
 return [{usuarioId:f.u.id,temporada:'2027',clubId:4,clubSedeId:5},{usuarioId:f.u.id,temporada:null,clubId:4,clubSedeId:6}];
}};
const Sede={findAll:async ({where})=>{
 assert.deepEqual(where.id[require('sequelize').Op.in],[5]);
 return [{id:5,clubId:4,nombre:'Belén'}];
}};
let cudEstado=null;
const Cud={findAll:async ({where})=>{
 assert.equal(where.temporada,2027);assert.equal(where.estado,'aprobado');
 return cudEstado==='aprobado'?[{usuarioId:f.u.id,estado:cudEstado,archivo:'privado.pdf'}]:[];
}};
const app=express();app.use(express.json());app.use('/licencias',require('../routes/licencias-anuales.router').router({models:f.m,Usuario,Perfil,Sede,Cud,Config:{findByPk:async()=>f.cfg},Beca:{findOne:async()=>null,findAll:async()=>[]},provider:f.provider,beneficioCud:async(_id,_y,_t,b)=>b,antecedentes:async()=>({fechaAprobacion:'2026-11-10',promocionalDisponible:false}),env:f.env}));
let server,base;after(()=>server?.close());
async function request(path,id,body,method=body?'POST':'GET',headers={}){if(!server){server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;}
 const token=id?jwt.sign({id,sv:0,rol:'tesoreria'},process.env.JWT_SECRET):null;const r=await fetch(base+'/licencias'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});return{status:r.status,data:r.headers.get('content-type')?.includes('application/json')?await r.json():await r.text()};}
test('Tesorería ve la sede en una licencia pendiente, aun sin operación de pago',async()=>{
 const r=await request('/movimientos?temporada=2027&estadoPago=pendientes',99);
 assert.equal(r.status,200);assert.deepEqual(r.data.usuarios[0].sedes,['Belén']);
 assert.deepEqual(r.data.usuarios[0].operaciones,[]);
 const csv=await request('/exportar.csv?temporada=2027&estadoPago=pendientes',99);
 assert.equal(csv.status,200);assert.ok(csv.data.includes('"sede"'));assert.ok(csv.data.includes('"Belén"'));
});

test('Correcciones quedan fuera del reclamo tanto en pantalla como en CSV',async()=>{
 const antes={estado:f.u.estado,aprobado:f.u.aprobado};
 Object.assign(f.u,{estado:'requiere_correcciones',aprobado:false});
 try {
  const r=await request('/movimientos?estadoPago=pendientes',99);
  assert.equal(r.status,200);assert.equal(r.data.total,0);
  const csv=await request('/exportar.csv?estadoPago=pendientes',99);
  assert.equal(csv.status,200);assert.equal(csv.data.includes(f.u.nombre),false);
 } finally { Object.assign(f.u,antes); }
});

test('CUD aprobado: figura exenta sin iniciar un pago, incluso en CSV y resumen',async()=>{
 cudEstado='aprobado';
 try {
  assert.equal((await request('/movimientos?estadoPago=pendientes',99)).data.total,0);
  const r=await request('/movimientos?estadoPago=exentos',99);
  assert.equal(r.data.total,1);assert.equal(r.data.usuarios[0].estadoPago,'exenta');
  assert.equal(r.data.usuarios[0].licencia,null);assert.equal(r.data.resumen.sinIniciar,0);
  assert.equal(r.data.resumen.totalCentavos,0);assert.equal(JSON.stringify(r.data).includes('privado.pdf'),false);
  assert.ok((await request('/exportar.csv?estadoPago=exentos',99)).data.includes('"exenta"'));
 } finally {cudEstado=null;}
});

test('HTTP anual: roles reales, precio no manipulable, firma obligatoria y webhook repetido',async()=>{
 assert.equal((await request('/mia?temporada=2027')).status,401);
 assert.equal((await request('/tesoreria?temporada=2027',1)).status,403);
 assert.equal((await request('/fecha-nacional',98,{},'PUT')).status,403);
 assert.equal((await request('/checkout',99,{temporada:2027})).status,403);
 assert.equal((await request('/solicitar',1,{temporada:2027})).status,200);
 assert.equal((await request('/checkout',1,{temporada:2027,tipo:'promocional'})).status,400);
 assert.equal((await request('/checkout',1,{temporada:2027,tipo:'promocional',declaracionPromocional:true,importe:1})).status,409);
 const body={usuarioId:1,temporada:2027,fechaNacional:'2026-11-10',revision:0,motivo:'Fecha verificada'};
 assert.equal((await request('/fecha-nacional',1,body,'PUT')).status,403);assert.equal((await request('/fecha-nacional',99,body,'PUT')).status,410);
 assert.equal((await request('/checkout',1,{temporada:2027,usuarioId:99,importe:1,porcentaje:100})).status,200);
 assert.equal(f.tables.Intento[0].cotizacion.totalCentavos,13000000);
 assert.equal((await request('/webhook?data.id=100',null,{type:'payment'})).status,401);assert.equal(gets,0);
 const ts=String(Date.now()),rid='request-test',signature=createHmac('sha256','webhook-local-test').update(`id:100;request-id:${rid};ts:${ts};`).digest('hex');
 const headers={'x-request-id':rid,'x-signature':`ts=${ts},v1=${signature}`};
 // Un ID del body diferente nunca decide qué pago consultar.
 assert.equal((await request('/webhook?data.id=100',null,{type:'payment',data:{id:999}},'POST',headers)).status,200);
 assert.equal((await request('/webhook?data.id=100',null,{type:'payment'},'POST',headers)).status,200);
 assert.equal(f.tables.Operacion.length,1);assert.equal(f.tables.Operacion[0].webhook,true);
 assert.equal((await request('/checkout',1,{temporada:2027})).status,409);
});

test('CSV anual: exclusivo de Tesorería, fechas/importes verificados y nombres seguros',async()=>{
 f.u.nombre='=1+1';
 assert.equal((await request('/exportar.csv?temporada=2027',1)).status,403);
 assert.equal((await request('/exportar.csv?temporada=2027',98)).status,403);
 const r=await request('/exportar.csv?temporada=2027',99);assert.equal(r.status,200);assert.ok(r.data.includes("'=1+1"));assert.ok(r.data.includes('2026-11-14T18:10:00Z'));assert.ok(r.data.includes('130000'));assert.ok(r.data.includes('conciliada'));
});

test('HTTP: técnicas y delegados consultan su pago, pendientes quedan fuera',async()=>{for(const rol of ['tecnico','delegado']){f.u.rol=rol;assert.equal((await request('/mia?temporada=2027',1)).status,200);}f.u.rol='deportista';f.u.estado='pendiente';assert.equal((await request('/checkout',1,{temporada:2027})).status,403);f.u.estado='aprobado';});

test('Tesorería filtra pagos confirmados y exporta el mismo conjunto',async()=>{
 const r=await request('/movimientos?temporada=2027&estadoPago=confirmados',99);assert.equal(r.status,200);assert.equal(r.data.total,1);assert.equal(r.data.resumen.totalCentavos,13000000);assert.equal(r.data.usuarios[0].licencia.estado,'conciliada');
 const none=await request('/movimientos?temporada=2027&estadoPago=pendientes',99);assert.equal(none.data.total,0);
 assert.equal((await request('/movimientos?temporada=2027&estadoPago=invalido',99)).status,400);
 assert.equal((await request('/movimientos?temporada=2027',1)).status,403);
 const csv=await request('/exportar.csv?temporada=2027&estadoPago=pendientes',99);assert.equal(csv.status,200);assert.equal(csv.data.includes('130000'),false);
});
