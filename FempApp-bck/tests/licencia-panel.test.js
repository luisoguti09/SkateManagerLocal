'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {crearVerificador}=require('../middleware/licencia-panel');

test('la API de perfiles consulta la temporada activa y aplica el mismo bloqueo que el panel',async()=>{
  let saldo=true,calls=0,exito=0;
  const verificar=crearVerificador(async(id,year)=>{
    assert.equal(id,12);assert.equal(year,2028);calls++;return {requierePago:saldo};
  },{MP_LICENCIAS_TEMPORADA:'2028'});
  const res={status(code){this.code=code;return this;},json(body){this.body=body;}};
  const ejecutar=rol=>verificar({auth:{id:12,rol},query:{temporada:2027}},res,()=>exito++);
  await ejecutar('deportista');
  assert.equal(res.code,403);assert.equal(res.body.code,'LICENCIA_PENDIENTE');assert.equal(exito,0);
  saldo=false;
  await ejecutar('deportista');
  await ejecutar('administrador');
  assert.equal(exito,2);assert.equal(calls,2);
});
