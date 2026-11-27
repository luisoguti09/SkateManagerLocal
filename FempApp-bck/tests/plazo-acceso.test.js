const {test}=require('node:test'),a=require('node:assert/strict'),{aplicar}=require('../services/licencias/plazo-acceso');
const base={temporada:2027,cuentaAprobada:true,cobrosHabilitados:true,habilitada:false,requierePago:true};
test('cuentas previas acceden hasta el 10 inclusive sin acreditar licencia',()=>{
 for(const rol of ['deportista','tecnico','delegado'])for(const dia of ['2026-11-21','2026-12-10']){const r=aplicar(base,{rol,createdAt:'2026-11-01T10:00:00Z'},dia);a.equal(r.requierePago,false);a.equal(r.puedePostergar,true);a.equal(r.habilitada,false);}
 a.equal(aplicar(base,{createdAt:'2026-11-01'},'2026-12-11').requierePago,true);
});
test('altas desde el 10 argentino pagan antes del panel',()=>{
 a.equal(aplicar(base,{createdAt:'2026-12-10T02:59:59Z'},'2026-12-10').puedePostergar,true);
 a.equal(aplicar(base,{createdAt:'2026-12-10T03:00:00Z'},'2026-12-10').puedePostergar,false);
 a.equal(aplicar(base,{createdAt:'2026-12-11T03:00:00Z'},'2026-12-11').requierePago,true);
});
test('no cambia pagos confirmados, exenciones, aprobación ni otros años',()=>{
 const u={createdAt:'2026-11-01'};
 for(const data of [{...base,habilitada:true,requierePago:false},{...base,cuentaAprobada:false,requierePago:false},{...base,cobrosHabilitados:false,requierePago:false}]){const r=aplicar(data,u,'2026-12-01');a.equal(r.puedePostergar,false);a.equal(r.requierePago,false);}
 a.equal(aplicar({...base,temporada:2028},u,'2026-12-01').requierePago,true);
 for(const estado of ['requiere_revision','pago_duplicado'])a.equal(aplicar({...base,licencia:{estado}},u,'2026-12-01').requierePago,true);
 a.equal(aplicar(base,{},'2026-12-01').requierePago,true);
});
const {fixture}=require('./licencias-anuales.test');
test('detalle integra postergación, permite checkout hoy y corta el 11 sin crear pagos',async()=>{
 const f=fixture();f.u.createdAt='2026-11-01T12:00:00Z';
 let r=await f.service.detalle(1,2027);a.equal(r.puedePostergar,true);a.equal(r.requierePago,false);a.equal(f.tables.Licencia.length,0);
 await f.service.solicitar(1,2027);r=await f.service.detalle(1,2027);a.equal(r.puedePostergar,true);a.equal(r.habilitada,false);
 await f.service.checkout(1,2027);a.equal(f.calls,1);
 f.time=Date.parse('2026-12-11T02:59:59Z');a.equal((await f.service.detalle(1,2027)).puedePostergar,true);
 f.time=Date.parse('2026-12-11T03:00:00Z');a.equal((await f.service.detalle(1,2027)).requierePago,true);
 a.equal(f.tables.Operacion.length,0);
});
