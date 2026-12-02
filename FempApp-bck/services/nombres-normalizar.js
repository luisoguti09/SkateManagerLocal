 'use strict';
async function normalizar(Usuario,Historial){const {Op}=require('sequelize'),N=require('./nombres-formato');return Usuario.sequelize.transaction(async t=>{
 const rows=await Usuario.findAll({where:{apellido:{[Op.ne]:null},nombres:{[Op.ne]:null}},transaction:t,lock:t.LOCK.UPDATE});let cambios=0;
 for(const u of rows){if(!u.apellido?.trim()||!u.nombres?.trim())continue;const d=N.formatear(u.apellido,u.nombres);d.nombre=d.apellido+' '+d.nombres;
 if(d.apellido===u.apellido&&d.nombres===u.nombres&&d.nombre===u.nombre)continue;
 const anterior={apellido:u.apellido,nombres:u.nombres,nombre:u.nombre};await u.update({...d,revision:u.revision+1},{transaction:t});await Historial.create({usuarioId:u.id,actorId:null,accion:'formato_nombre',estado:u.estado,revision:u.revision,motivo:JSON.stringify({anterior,actual:d})},{transaction:t});cambios++;
 }return cambios;
});}module.exports={normalizar};
