'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../services/licencias/propuesta'),{consultar}=require('../services/licencias/antecedentes'),{fixture}=require('./licencias-anuales.test');
const config=()=>structuredClone(P.inicial);
test('24 inclusive conserva 115mil al pagar el 10; 25 y 31 corresponden a 130mil',()=>{
 for(const [aprobacion,importe] of [['2026-11-06',11500000],['2026-11-24',11500000],['2026-11-25',13000000],['2026-12-31',13000000]]){
  const q=P.cotizarAprobacion(config(),'2026-12-31','deportista',aprobacion);assert.equal(q.totalCentavos,importe);assert.equal(q.fechaAprobacionCuenta,aprobacion);
 }
 assert.equal(P.cotizarAprobacion(config(),'2026-12-10','deportista','2026-11-06').totalCentavos,11500000);
 assert.throws(()=>P.cotizarAprobacion(config(),'2026-12-10','deportista',null),/aprobación/);
 assert.throws(()=>P.cotizarAprobacion(config(),'2026-11-27','deportista','2026-12-01'),/aprobación/);
});
test('historial toma primera aprobación de cuenta, no documentación, lecturas o nombre; DNI histórico normalizado',async()=>{
 const history=[{id:1,estado:'pendiente',accion:'registro',createdAt:'2026-11-01T12:00:00Z'},{id:2,estado:'aprobado',accion:'estado_actualizado',createdAt:'2026-11-25T02:59:59Z'},{id:3,estado:'aprobado',accion:'documentacion_aprobada',createdAt:'2026-11-25T12:00:00Z'},{id:4,estado:'aprobado',accion:'estado_actualizado',createdAt:'2026-11-26T12:00:00Z'}];
 const CuentaHistorial={findOne:async o=>{assert.deepEqual(o.where,{usuarioId:99,estado:'aprobado',accion:'estado_actualizado'});assert.deepEqual(o.order,[['createdAt','ASC'],['id','ASC']]);return history.filter(h=>h.estado===o.where.estado&&h.accion===o.where.accion).sort((a,b)=>a.createdAt.localeCompare(b.createdAt))[0];}};
 let rows=[{documentoN:'048.543.705',temporada:'2020',activo:false}];const Padron={findAll:async o=>{assert.equal(o.where,undefined);return rows;}};
 const check=consultar({CuentaHistorial,Padron});assert.deepEqual(await check({id:99,dni:'48543705',rol:'deportista'}),{fechaAprobacion:'2026-11-24',promocionalDisponible:false});
 rows=[];assert.equal((await check({id:99,dni:'48543705',rol:'deportista'})).promocionalDisponible,true);assert.equal((await check({id:99,dni:'',rol:'deportista'})).promocionalDisponible,false);
});
test('promocional 100mil, configurable por temporada y sin confundir descuento normal',()=>{
 const c=config();assert.equal(P.cotizarAprobacion(c,'2026-11-27','deportista','2026-11-06','promocional').totalCentavos,10000000);
 c.importePromocional=80000;assert.equal(P.validar(c).importePromocional,80000);assert.equal(P.cotizarAprobacion(c,'2026-11-27','deportista','2026-11-06','promocional').totalCentavos,8000000);
 c.temporada=2028;assert.equal(P.cotizarAprobacion(c,'2027-11-27','deportista','2026-11-06','promocional').totalCentavos,8000000);
 for(const importe of [0,-1,1.5,'100000'])assert.throws(()=>P.validar({...c,importePromocional:importe}));
 assert.throws(()=>P.cotizarAprobacion(c,'2027-11-27','tecnico','2026-11-06','promocional'));
});
test('servidor impide promo del padrón, exige declaración y vuelve a consultar al cobrar',async()=>{
 let disponible=true;const f=fixture({antecedentes:async()=>({fechaAprobacion:'2026-11-10',promocionalDisponible:disponible})});await f.service.solicitar(1,2027);
 assert.equal((await f.service.detalle(1,2027,'promocional')).cotizacion.totalCentavos,10000000);
 await assert.rejects(()=>f.service.checkout(1,2027,'promocional',false),e=>e.status===400);disponible=false;
 await assert.rejects(()=>f.service.checkout(1,2027,'promocional',true),e=>e.status===409);assert.equal(f.calls,0);
 disponible=true;await f.service.checkout(1,2027,'promocional',true);assert.equal(f.tables.Intento[0].cotizacion.totalCentavos,10000000);assert.equal(f.tables.Intento[0].cotizacion.declaracionNuncaFederado,true);
});
test('corrige enlace de 130 a 115 conservando historia; pago tardío viejo se registra para revisión',async()=>{
 const f=fixture();f.cfg.datos=config();await f.service.solicitar(1,2027);await f.service.checkout(1,2027);
 const i=f.tables.Intento[0];i.cotizacion={...i.cotizacion,criterio:'inicio_pago_provincial',importeArancelCentavos:13000000,totalCentavos:13000000};
 assert.equal((await f.service.detalle(1,2027)).cotizacion.totalCentavos,11500000);
 let cerrado=false;f.provider.renovar=async(_id,vence)=>{assert.ok(vence.getTime()<Date.parse('2026-11-14T18:00:00Z'));cerrado=true;};
 const crear=f.provider.crear;f.provider.crear=async(...args)=>{assert.equal(cerrado,true);return crear(...args);};
 await Promise.all([f.service.checkout(1,2027),f.service.checkout(1,2027)]);assert.equal(f.calls,2);assert.equal(i.cotizacion.totalCentavos,11500000);assert.equal(i.cotizacion.cotizacionesAnteriores[0].totalCentavos,13000000);
 await f.service.conciliar(f.payment({transaction_amount:130000}),true);assert.equal(f.tables.Operacion[0].datos.importeCentavos,13000000);assert.equal(f.tables.Licencia[0].estado,'requiere_revision');
});
test('pago en proceso o aprobado impide reemplazo; error de cierre no crea nuevo enlace',async()=>{
 for(const status of ['pending','in_process','authorized','approved']){
 const f=fixture();await f.service.solicitar(1,2027);await f.service.checkout(1,2027);f.cfg.datos.tramos[0].importe=115000;f.payments=[f.payment({status})];await assert.rejects(()=>f.service.checkout(1,2027),e=>e.status===409);assert.equal(f.calls,1);
 }
 const f=fixture();await f.service.solicitar(1,2027);await f.service.checkout(1,2027);f.cfg.datos.tramos[0].importe=115000;f.provider.renovar=async()=>{throw Error('timeout');};await assert.rejects(()=>f.service.checkout(1,2027));assert.equal(f.calls,1);
});
test('fallo de creación nueva se conserva; reintento no crea otro; 100% no genera pago ficticio',async()=>{
 const f=fixture();await f.service.solicitar(1,2027);await f.service.checkout(1,2027);f.cfg.datos.tramos[0].importe=115000;f.fail=true;await assert.rejects(()=>f.service.checkout(1,2027));assert.equal(f.tables.Intento[0].estado,'requiere_revision');await assert.rejects(()=>f.service.checkout(1,2027));assert.equal(f.calls,2);
 const g=fixture();await g.service.solicitar(1,2027);await g.service.checkout(1,2027);g.benefit={id:1,usuarioId:1,temporada:2027,porcentaje:100,activa:true,alcance:'licencia_anual'};assert.equal((await g.service.checkout(1,2027)).exenta,true);assert.equal(g.calls,1);assert.equal(g.tables.Operacion.length,0);
});
test('pagos confirmados conservan importe y no admiten otro checkout',async()=>{
 const f=fixture();await f.service.solicitar(1,2027);await f.service.checkout(1,2027);await f.service.conciliar(f.payment(),true);f.cfg.datos=config();assert.equal((await f.service.detalle(1,2027)).cotizacion.totalCentavos,13000000);await assert.rejects(()=>f.service.checkout(1,2027));assert.equal(f.calls,1);
});
test('Pre Élite Senior solo Danza Nacional CAP; no Junior, Libre ni WS',()=>{
 const {validar}=require('../services/perfil-catalogo-validacion');const base={disciplina:'Danza',origenCategoria:'CAP',modalidad:'Individual',licencia:'Nacional',divisional:'Danza Nacional',categoria:'Pre Élite · Senior · Combinada',temporada:'2027'};
 validar(base);for(const cambios of [{categoria:'Pre Élite · Junior · Combinada'},{disciplina:'Libre'},{divisional:'World Skate / Internacional'},{origenCategoria:'PROMOS_FEMPA'}])assert.throws(()=>validar({...base,...cambios}));
});
test('licencia previa pagada o exenta excluye promoción aunque no esté en padrón',async()=>{
 const check=consultar({CuentaHistorial:{findOne:async()=>({createdAt:'2026-11-06T12:00:00Z'})},Padron:{findAll:async()=>[]},Licencia:{findOne:async o=>{assert.equal(o.where.usuarioId,5);return {estado:'conciliada',temporada:2026};}}});
 assert.equal((await check({id:5,dni:'12345678',rol:'deportista'})).promocionalDisponible,false);
});
test('sin aprobación histórica no inventa fecha de creación ni manda un cobro a MP',async()=>{
 const f=fixture({antecedentes:async()=>({fechaAprobacion:null,promocionalDisponible:false})});f.u.createdAt='2026-11-01';await f.service.solicitar(1,2027);assert.equal((await f.service.detalle(1,2027)).cotizacion,null);await assert.rejects(()=>f.service.checkout(1,2027),e=>e.status===409);assert.equal(f.calls,0);
});
test('cierre de preferencia exige confirmación de expiración, no solo ID',async()=>{
 const {api}=require('../services/licencias/proveedor');let answer={id:'pref'};const p=api({receptor:{accessToken:async()=>'test'},fetcher:async()=>({ok:true,json:async()=>answer})});const vence=new Date('2026-11-27T12:00:00Z');
 await assert.rejects(()=>p.renovar('pref',vence),e=>e.status===502);answer={id:'pref',expires:true,expiration_date_to:vence.toISOString()};await p.renovar('pref',vence);
});
