 'use strict';
const titulo=s=>s.toLocaleLowerCase('es-AR').replace(/(^|[\s’'\-])(\p{L})/gu,(_m,a,b)=>a+b.toLocaleUpperCase('es-AR'));
function formatear(apellido,nombres){return {apellido:apellido.trim().replace(/\s+/g,' ').toLocaleUpperCase('es-AR'),nombres:titulo(nombres.trim().replace(/\s+/g,' '))};}
module.exports={formatear,titulo};
