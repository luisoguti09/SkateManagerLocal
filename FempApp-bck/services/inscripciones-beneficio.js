 'use strict';
const {fail}=require('./cuenta-reglas'),B=require('./licencias/becas');
function year(ev){const m=String(ev.fechaInicio||'').match(/^(20\d{2}|21\d{2})-/);if(!m)fail(409,'El evento necesita una fecha de inicio válida.');return Number(m[1]);}
function aplicar(cargo,beca,temporada,eventoId){
 const anterior=cargo.liquidacionSnapshot||{},baseCentavos=anterior.beneficio?.baseCentavos??Math.round(Number(cargo.montoBase)*100);
 const q=B.aplicar(baseCentavos,beca,cargo.usuarioId,temporada,{tipo:'inscripcion',eventoId});
 return {montoBase:(q.totalCentavos/100).toFixed(2),montoComision:'0.00',montoTotal:(q.totalCentavos/100).toFixed(2),estado:q.exento?'sin_cargo':'adeudado',liquidacionSnapshot:{...anterior,beneficio:{...q,temporada,eventoId}}};
}
async function cotizar(cargo,ev,t){const temporada=year(ev);const {Beca}=require('../models/licenciabeca.model');let b=await Beca.findOne({where:{usuarioId:cargo.usuarioId,temporada},transaction:t});b=await require('./cud').efectiva(cargo.usuarioId,temporada,t,b);const data=aplicar(cargo,b,temporada,ev.id);return data;}
async function actualizar(cargo,ev,t){const data=await cotizar(cargo,ev,t);await cargo.update(data,{transaction:t});return data;}
module.exports={aplicar,actualizar,cotizar,year};
