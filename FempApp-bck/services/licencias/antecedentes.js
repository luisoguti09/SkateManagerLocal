 'use strict';
const V=require('../documentos-vigencia');
const dni=s=>String(s||'').replace(/[^0-9]/g,'').replace(/^0+/, '');
function consultar({CuentaHistorial,Padron,Licencia}){return async function(u,t){
 const h=await CuentaHistorial.findOne({where:{usuarioId:u.id,estado:'aprobado',accion:'estado_actualizado'},order:[['createdAt','ASC'],['id','ASC']],...(t?{transaction:t}:{})});
 const fechaAprobacion=h?.createdAt?V.hoyArgentina(new Date(h.createdAt)):null;
 const documento=dni(u.dni);
 const rows=u.rol==='deportista'&&documento?await Padron.findAll({attributes:['documentoN','documentoNormalizado'],...(t?{transaction:t}:{})}):[];
 const enPadron=rows.some(p=>[p.documentoN,p.documentoNormalizado].some(v=>dni(v)===documento));
 const previa=Licencia?await Licencia.findOne({where:{usuarioId:u.id,estado:{[require('sequelize').Op.in]:['conciliada','exenta']}},...(t?{transaction:t}:{})}):null;
 return {fechaAprobacion,promocionalDisponible:!previa&&u.rol==='deportista'&&!!documento&&!enPadron};
};}
module.exports={consultar,dni};
