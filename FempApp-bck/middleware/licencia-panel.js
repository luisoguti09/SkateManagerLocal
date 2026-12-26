'use strict';

function crearVerificador(detalle, env = process.env) {
  return async (req, res, next) => {
    if (!['deportista', 'delegado', 'tecnico'].includes(req.auth?.rol)) return next();
    try {
      const temporada = Number(env.MP_LICENCIAS_TEMPORADA || 2027);
      const estado = await detalle(req.auth.id, temporada);
      if (estado.requierePago) {
        return res.status(403).json({ code: 'LICENCIA_PENDIENTE', error: 'Completá el pago de tu licencia para acceder a los perfiles deportivos.' });
      }
      return next();
    } catch {
      return res.status(503).json({ error: 'No se pudo verificar el estado de tu licencia. Intentá nuevamente.' });
    }
  };
}

let servicio;
const verificarLicenciaPanel = crearVerificador((id, temporada) => {
  servicio ||= require('../services/licencias/anuales').service({
    ...require('../models/licenciaanual.model'),
    Usuario: require('../models/usuario.model'),
    Config: require('../models/licenciaconfiguracion.model').Config,
    Beca: require('../models/licenciabeca.model').Beca
  });
  return servicio.detalle(id, temporada);
});

module.exports = { crearVerificador, verificarLicenciaPanel };
