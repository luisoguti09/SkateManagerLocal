'use strict';
const V=require('../documentos-vigencia');
function aplicar(result,usuario,hoy){
 // Excepción de apertura del padrón 2027. No se prolonga a otras temporadas.
 const alta=usuario.createdAt?new Date(usuario.createdAt):null;
 const anterior=alta&&Number.isFinite(alta.getTime())&&V.hoyArgentina(alta)<'2026-12-10';
 const puedePostergar=result.temporada===2027&&hoy<='2026-12-10'&&anterior&&result.cuentaAprobada&&result.cobrosHabilitados&&!result.habilitada&&!!result.requierePago&&!['requiere_revision','pago_duplicado'].includes(result.licencia?.estado);
 return {...result,puedePostergar:!!puedePostergar,postergacionHasta:puedePostergar?'2026-12-10':null,requierePago:!!result.requierePago&&!puedePostergar};
}
module.exports={aplicar};
