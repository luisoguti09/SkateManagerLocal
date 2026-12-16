'use strict';
const { Op } = require('sequelize');

async function porDeportista(Perfil, Sede, ids, temporada) {
  const resultado = new Map();
  if (!ids.length) return resultado;

  const perfiles = await Perfil.findAll({
    where: {
      usuarioId: { [Op.in]: ids },
      activa: true,
      [Op.or]: [{ temporada: String(temporada) }, { temporada: null }, { temporada: '' }]
    },
    attributes: ['usuarioId', 'temporada', 'clubId', 'clubSedeId'],
    raw: true
  });
  const conTemporada = new Set(perfiles.filter(p => String(p.temporada) === String(temporada)).map(p => p.usuarioId));
  const candidatos = perfiles.filter(p => p.clubSedeId &&
    (String(p.temporada) === String(temporada) || !conTemporada.has(p.usuarioId)));
  if (!candidatos.length) return resultado;
  const sedes = await Sede.findAll({
    where: { id: { [Op.in]: [...new Set(candidatos.map(p => p.clubSedeId))] } },
    attributes: ['id', 'clubId', 'nombre'],
    raw: true
  });
  const porId = new Map(sedes.map(s => [s.id, s]));
  for (const p of candidatos) {
    const sede = porId.get(p.clubSedeId);
    if (!sede?.nombre || sede.clubId !== p.clubId) continue;
    if (!resultado.has(p.usuarioId)) resultado.set(p.usuarioId, []);
    const nombres = resultado.get(p.usuarioId);
    if (!nombres.includes(sede.nombre)) nombres.push(sede.nombre);
  }
  for (const nombres of resultado.values()) nombres.sort((a,b) => a.localeCompare(b,'es-AR'));
  return resultado;
}

module.exports = { porDeportista };
