'use strict';
function aplicar(result,temporadaActiva){
 const alcanzado = result.rol==='deportista' || !!result.cotizacion || !!result.intento || !!result.licencia;
 const requierePago = result.temporada===temporadaActiva && result.cuentaAprobada && alcanzado && !result.habilitada;
 return {...result,requierePago:!!requierePago};
}
module.exports={aplicar};
