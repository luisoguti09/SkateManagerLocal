 'use strict';
const crypto=require('node:crypto'),{fail}=require('./cuenta-reglas');
function rango(p){if(p.divisional==='Adaptados'||p.modalidad==='Adaptados')return 0;const d=p.divisional||'';if(/World Skate|Internacional/.test(d))return 4;if(d==='Sub Divisional A'||d==='Danza Nacional')return 3;if(d==='Sub Divisional B')return 2;if(/Copa Roberto|Copa Gonzalez/.test(d))return 1;return 0;}
const artistico=p=>!p.deporte||/ART[IÍ]STICO/i.test(p.deporte);
function elegibles(perfiles){const arts=perfiles.filter(artistico),max=Math.max(0,...arts.map(rango));return perfiles.filter(p=>!artistico(p)||rango(p)===max||p.divisional==='Adaptados');}
function datos(u,p,year){const N=require('./nombres-formato');const n=u.apellido&&u.nombres?N.formatear(u.apellido,u.nombres):null;return {nombre:n?n.apellido+' '+n.nombres:u.nombre,dni:u.dni,deporte:p.deporte||'PATINAJE ARTÍSTICO',disciplina:p.disciplina,modalidad:p.modalidad,divisional:artistico(p)?({4:'WS',3:'A',2:'B',1:'C'}[rango(p)]||p.divisional):p.divisional,categoria:p.categoria,club:p.club||u.club||'',temporada:year};}
// Las columnas JSON de MySQL pueden devolver las claves en otro orden.
const {isDeepStrictEqual}=require('node:util');
const mismosDatos=(guardados,actuales)=>isDeepStrictEqual(guardados,JSON.parse(JSON.stringify(actuales)));
function service({Usuario,Perfil,Licencia,Beca,Certificado,cud}){
 async function situacion(id,year){
  const u=await Usuario.findByPk(id);if(!u||u.rol!=='deportista'||u.estado!=='aprobado'||!u.aprobado)fail(403,'La cuenta debe estar aprobada.');
  const l=await Licencia.findOne({where:{usuarioId:id,temporada:year}}),b=await Beca.findOne({where:{usuarioId:id,temporada:year}}),benef=await cud(id,year,null,b);
  const habilitada=Number(require('./documentos-vigencia').hoyArgentina().slice(0,4))<=year&&(l?.estado==='conciliada'||!!require('./licencias/anuales').exentaVigente(l||{},benef));
  const perfiles=elegibles(await Perfil.findAll({where:{usuarioId:id,temporada:String(year),activa:true},order:[['id','ASC']]}));
  return {u,l,habilitada,perfiles};
 }
 async function emitir(id,year,perfilId){const s=await situacion(id,year);if(!s.habilitada)fail(409,'Necesitás la licencia pagada o una exención vigente.');const p=s.perfiles.find(p=>p.id===perfilId);if(!p)fail(400,'Seleccioná un perfil vigente del listado.');
  const d=datos(s.u,p,year);const previous=await Certificado.findOne({where:{usuarioId:id,temporada:year,perfilId},order:[['createdAt','DESC']]});if(previous&&mismosDatos(previous.datos,d))return previous;
  return Certificado.create({token:crypto.randomBytes(24).toString('hex'),usuarioId:id,temporada:year,perfilId,datos:d});
 }
 async function verificar(token){if(!/^[a-f0-9]{48}$/.test(token))fail(404,'Certificado no encontrado.');const c=await Certificado.findByPk(token);if(!c)fail(404,'Certificado no encontrado.');let vigente=false;
  try{const s=await situacion(c.usuarioId,c.temporada),p=s.perfiles.find(p=>p.id===c.perfilId);vigente=s.habilitada&&!!p&&mismosDatos(c.datos,datos(s.u,p,c.temporada));}catch(e){if(!e.status)throw e;}
  return {vigente,datos:{...c.datos,dni:'••••'+String(c.datos.dni).slice(-4)},emitidoAt:c.createdAt};
 }
 return {situacion,emitir,verificar};
}
module.exports={rango,elegibles,datos,service};
