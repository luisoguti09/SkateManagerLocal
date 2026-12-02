 'use strict';
const {fail}=require('./cuenta-reglas');
function temporada(x){const n=Number(x);if(!Number.isInteger(n)||n<2020||n>2100)fail(400,'Seleccioná una temporada válida.');return n;}
function visible(r){return r?{id:r.id,temporada:r.temporada,estado:r.estado,motivo:r.motivo,revision:r.revision,tieneArchivo:!!r.archivo,aprobadoAt:r.aprobadoAt}:null;}
function beneficio(r){return r?.estado==='aprobado'&&r.archivo?{id:'cud:'+r.id,usuarioId:r.usuarioId,temporada:r.temporada,activa:true,alcance:'licencia_anual',porcentaje:100,porcentajeInscripciones:100,todosEventos:true,eventos:[],revision:r.revision}:null;}
function service({Cud,Audit,Usuario,existe=archivo=>require('./cuenta-archivos').existe(archivo,'certificadoAntecedentes')}){
 const tx=fn=>Cud.sequelize.transaction(fn);
 async function subir(id,year,revision,archivo){year=temporada(year);return tx(async t=>{
  const u=await Usuario.findByPk(id,{transaction:t,lock:t.LOCK.UPDATE});if(!u||u.rol!=='deportista'||u.estado==='bloqueado')fail(403,'Cuenta no habilitada.');
  const r=await Cud.findOne({where:{usuarioId:id,temporada:year},transaction:t,lock:t.LOCK.UPDATE});
  if(!Number.isInteger(revision)||revision!==(r?.revision||0))fail(409,'La solicitud cambió. Actualizá la pantalla.');
  if(r?.estado==='aprobado')fail(409,'El CUD ya está aprobado para esta temporada.');
  const data={usuarioId:id,temporada:year,archivo,estado:'pendiente',motivo:null,aprobadorId:null,aprobadoAt:null,revision:revision+1};
  const row=r?await r.update(data,{transaction:t}):await Cud.create(data,{transaction:t});
  await Audit.create({solicitudId:row.id,usuarioId:id,actorId:id,accion:'presentado',datos:{archivo,revision:row.revision}},{transaction:t});return visible(row);
 });}
 async function resolver(actor,id,year,body){year=temporada(year);return tx(async t=>{
  const admin=await Usuario.findByPk(actor,{transaction:t,lock:t.LOCK.UPDATE});if(!admin||admin.rol!=='administrador'||admin.estado!=='aprobado'||!admin.aprobado)fail(403,'No tenés permiso.');
  const u=await Usuario.findByPk(id,{transaction:t,lock:t.LOCK.UPDATE});if(!u||u.rol!=='deportista')fail(404,'Cuenta no encontrada.');
  const r=await Cud.findOne({where:{usuarioId:id,temporada:year},transaction:t,lock:t.LOCK.UPDATE});
  if(!r?.archivo||(body.estado==='aprobado'&&!await existe(r.archivo)))fail(409,'Falta cargar el certificado CUD.');
  if(!Number.isInteger(body.revision)||body.revision!==r.revision)fail(409,'La solicitud cambió. Actualizá la pantalla.');
  if(!['aprobado','observado'].includes(body.estado))fail(400,'Seleccioná un estado válido.');
  const motivo=String(body.motivo||'').trim();if(motivo.length>500||(body.estado==='observado'&&motivo.length<5))fail(400,'Indicá el motivo de la observación.');
  const antes=visible(r);await r.update({estado:body.estado,motivo:motivo||null,revision:r.revision+1,aprobadorId:actor,aprobadoAt:body.estado==='aprobado'?new Date():null},{transaction:t});
  await Audit.create({solicitudId:r.id,usuarioId:id,actorId:actor,accion:body.estado,datos:{antes,despues:visible(r)}},{transaction:t});return visible(r);
 });}
 return {subir,resolver};
}
async function efectiva(id,year,t,normal){const {Cud}=require('../models/cud.model');const r=await Cud.findOne({where:{usuarioId:id,temporada:year},...(t?{transaction:t}:{})});return beneficio(r)||normal;}
module.exports={service,temporada,visible,beneficio,efectiva};
