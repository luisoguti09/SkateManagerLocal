'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {Op}=require('sequelize');
const {listar}=require('../services/seguimiento-club');
test('seguimiento acota al club y no expone documentos, pagos o motivos privados',async()=>{
 const base={rol:'deportista',estado:'aprobado',aprobado:true,nombre:'Prueba'};
 const cuentas=[{...base,id:1,estado:'requiere_correcciones',aprobado:false},{...base,id:2},{...base,id:3},{...base,id:4}];
 const r=await listar('Club Prueba',{
  Usuario:{findAll:async ({where})=>{assert.equal(where.club,'Club Prueba');assert.equal(where.rol,'deportista');return cuentas;}},
  Licencia:{findAll:async ({where})=>{assert.deepEqual(where.usuarioId[Op.in],[2,3,4]);assert.equal(where.temporada,2027);return [{usuarioId:2,estado:'conciliada'}];}},
  Beca:{findAll:async ()=>[]},
  Cud:{findAll:async ()=>[{usuarioId:3,estado:'aprobado',archivo:'privado.pdf'}]}
 },{MP_LICENCIAS_ENABLED:'true'});
 assert.deepEqual(r.cuentas.map(x=>x.licencia),['Todavía no habilitada para pagar','Pagada','Exenta','Pendiente']);
 assert.deepEqual(Object.keys(r.cuentas[0]),['id','nombre','cuenta','licencia']);
 assert.equal(r.cuentas[0].cuenta,'Requiere correcciones');
});
