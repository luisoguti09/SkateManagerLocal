const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./licencias-anuales.test');

test('cuenta anterior sin pago queda en licencia, exista o no una solicitud; no crea cobros',async()=>{
 const f=fixture();f.u.createdAt='2026-11-01T12:00:00Z';
 assert.equal((await f.service.detalle(1,2027)).requierePago,true);
 assert.equal(f.tables.Licencia.length,0);
 const l=await f.service.solicitar(1,2027);await l.update({estado:'pendiente'});
 assert.equal((await f.service.detalle(1,2027)).requierePago,true);
 assert.equal((await f.service.detalle(1,2026)).requierePago,false);
 assert.equal(f.calls,0);
});

test('beca total o CUD efectivo libera sin activar checkout; beca parcial deja saldo',async()=>{
 const f=fixture();
 const beca={id:19,usuarioId:1,temporada:2027,activa:true,alcance:'licencia_anual',revision:1};
 for(const id of [19,'cud:42']){
  f.benefit={...beca,id,porcentaje:100};
  const r=await f.service.detalle(1,2027);
  assert.equal(r.requierePago,false);assert.equal(r.habilitada,true);assert.equal(r.licencia,null);
 }
 f.benefit={...beca,porcentaje:50};
 const r=await f.service.detalle(1,2027);
 assert.equal(r.requierePago,true);assert.equal(r.cotizacion.totalCentavos,6500000);
 assert.equal(f.calls,0);
});
