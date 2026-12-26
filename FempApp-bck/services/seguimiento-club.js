'use strict';

const { Op } = require('sequelize');

async function listar(club, {Usuario, Licencia, Beca, Cud}, env = process.env) {
  const A = require('./licencias/anuales');
  const temporada = A.temporada(env.MP_LICENCIAS_TEMPORADA || 2027);
  const cuentas = await Usuario.findAll({
    where: {club, rol:'deportista', estado:{[Op.in]:['pendiente','requiere_correcciones','aprobado']}},
    attributes:['id','nombre','estado','aprobado','rol'], order:[['nombre','ASC']]
  });
  const ids = cuentas.filter(A.cuentaAprobada).map(u=>u.id);
  const where = {usuarioId:{[Op.in]:ids},temporada};
  const [licencias,becas,cuds] = ids.length ? await Promise.all([
    Licencia.findAll({where,attributes:['usuarioId','estado'],raw:true}),
    Beca.findAll({where:{...where,activa:true,alcance:'licencia_anual',porcentaje:100},attributes:['usuarioId'],raw:true}),
    Cud.findAll({where:{...where,estado:'aprobado'},attributes:['usuarioId','estado','archivo'],raw:true})
  ]) : [[],[],[]];
  const estados = new Map(licencias.map(r=>[r.usuarioId,r.estado]));
  const exentas = new Set([...becas,...cuds.filter(require('./cud').beneficio)].map(r=>r.usuarioId));
  return {temporada, cuentas:cuentas.map(u=>{
    const estado=estados.get(u.id);
    let licencia='Todavía no habilitada para pagar';
    if(A.cuentaAprobada(u)){
      if(estado==='conciliada')licencia='Pagada';
      else if(['requiere_revision','pago_duplicado','en_proceso'].includes(estado))licencia='En verificación';
      else if(exentas.has(u.id))licencia='Exenta';
      else if(!A.motivoCierre(env,u.id,temporada))licencia='Pendiente';
    }
    return {id:u.id,nombre:u.nombre,cuenta:A.cuentaAprobada(u)?'Aprobada':u.estado==='requiere_correcciones'?'Requiere correcciones':'Pendiente de aprobación',licencia};
  })};
}
module.exports={listar};
