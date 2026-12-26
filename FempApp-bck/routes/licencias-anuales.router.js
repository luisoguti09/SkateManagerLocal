'use strict';
const express=require('express'),{Op}=require('sequelize');
const {verifyToken,requireRole}=require('../middleware/auth.middleware');
const {wrap}=require('../services/cuenta'),{fail}=require('../services/cuenta-reglas');
const R=require('../services/licencias/cobro-reglas'),A=require('../services/licencias/anuales');
function router({models=require('../models/licenciaanual.model'),Usuario=require('../models/usuario.model'),Config=require('../models/licenciaconfiguracion.model').Config,Beca=require('../models/licenciabeca.model').Beca,Perfil=require('../models/perfildeportivo.model'),Sede=require('../models/clubSede.model'),Cud=require('../models/cud.model').Cud,antecedentes,beneficioCud,provider=require('../services/licencias/proveedor').api(),env=process.env}={}){
 const r=express.Router(),s=A.service({...models,Usuario,Config,Beca,provider,antecedentes,beneficioCud,env});
 r.use((_q,res,next)=>{res.set('Cache-Control','private, no-store');next();});
 r.post('/webhook',wrap(async(req,res)=>{
  const id=req.query['data.id'];if(!R.verificarFirma({dataId:id,requestId:req.get('x-request-id'),signature:req.get('x-signature'),secret:env.MP_LICENCIAS_WEBHOOK_SECRET}))return res.status(401).json({error:'Firma inválida.'});
  const payment=await provider.pago(String(id));if(String(payment.id)!==String(id))fail(502,'Respuesta no correspondiente al pago notificado.');
  await s.conciliar(payment,true);res.json({recibido:true});
 }));
 r.use(verifyToken);
 const year=req=>A.temporada(req.query.temporada??req.body?.temporada??env.MP_LICENCIAS_TEMPORADA??2027);
 r.get('/mia',requireRole('deportista','delegado','tecnico'),wrap(async(req,res)=>res.json(await s.detalle(req.auth.id,year(req),String(req.query.tipo||'normal')))));
 r.post('/solicitar',requireRole('deportista','delegado','tecnico'),wrap(async(req,res)=>{await s.solicitar(req.auth.id,year(req));res.json(await s.detalle(req.auth.id,year(req),String(req.query.tipo||'normal')));}));
 r.post('/checkout',requireRole('deportista','delegado','tecnico'),wrap(async(req,res)=>res.json(await (await s.solicitar(req.auth.id,year(req)),await s.checkout(req.auth.id,year(req),req.body?.tipo||'normal',req.body?.declaracionPromocional)))));
 r.post('/comprobar',requireRole('deportista','delegado','tecnico'),wrap(async(req,res)=>res.json(await s.comprobar(req.auth.id,year(req)))));
 r.use(requireRole('tesoreria','administrador'));
 r.get('/preparacion',wrap(async(_req,res)=>{
  let connection;try{connection=await provider.verificar();}catch(e){connection={connected:false,message:e.status?e.message:'No se pudo verificar Mercado Pago.'};}
  res.json({connected:connection.connected===true,mensaje:connection.message||'',habilitado:String(env.MP_LICENCIAS_ENABLED||'').trim().toLowerCase()==='true',pilotoUsuarioId:String(env.MP_LICENCIAS_PILOTO_USUARIO_ID||'').trim()||null,temporada:Number(env.MP_LICENCIAS_TEMPORADA||2027)});
 }));
 async function listar(req,limitar=true){const temporada=year(req),buscar=String(req.query.buscar||'').trim();if(buscar.length>100)fail(400,'Búsqueda demasiado larga.');
  const usuarios=await Usuario.findAll({where:{rol:{[Op.in]:['deportista','delegado','tecnico']},...(buscar?{[Op.or]:[{nombre:{[Op.like]:'%'+buscar+'%'}},{dni:{[Op.like]:'%'+buscar+'%'}}]}:{})},attributes:['id','rol','nombre','dni','club','estado','aprobado','documentacionAprobada','fichaMedica','fichaMedicaFecha','certificadoWada','wadaFecha'],order:[['nombre','ASC']]});
  const sedes=await require('../services/licencias/sedes-listado').porDeportista(Perfil,Sede,usuarios.filter(u=>u.rol==='deportista').map(u=>u.id),temporada);
  const aprobados=usuarios.filter(u=>u.rol==='deportista'&&A.cuentaAprobada(u)).map(u=>u.id);
  const exenciones=aprobados.length?await Cud.findAll({where:{usuarioId:{[Op.in]:aprobados},temporada,estado:'aprobado'},attributes:['usuarioId','estado','archivo'],raw:true}):[];
  const conExencion=new Set(exenciones.filter(c=>require('../services/cud').beneficio(c)).map(c=>c.usuarioId));
  const idsAprobados=usuarios.filter(A.cuentaAprobada).map(u=>u.id);
  if(idsAprobados.length)for(const b of await Beca.findAll({where:{usuarioId:{[Op.in]:idsAprobados},temporada,activa:true,alcance:'licencia_anual',porcentaje:100},attributes:['usuarioId'],raw:true}))conExencion.add(b.usuarioId);
  const ls=await models.Licencia.findAll({where:{temporada,usuarioId:{[Op.in]:usuarios.map(u=>u.id)}}});const result=[];
  const intentos=await models.Intento.findAll({where:{licenciaId:{[Op.in]:ls.map(l=>l.id)}}}),operaciones=await models.Operacion.findAll({where:{licenciaId:{[Op.in]:ls.map(l=>l.id)}}});
  for(const u of usuarios){const l=ls.find(x=>x.usuarioId===u.id),i=l?intentos.find(i=>i.licenciaId===l.id):null,ops=l?operaciones.filter(o=>o.licenciaId===l.id):[];
   const estadoPago=conExencion.has(u.id)&&!['conciliada','requiere_revision','pago_duplicado','en_proceso'].includes(l?.estado)?'exenta':l?.estado;
   result.push({id:u.id,rol:u.rol,nombre:u.nombre,dni:u.dni,club:u.club,cuentaAprobada:A.cuentaAprobada(u),sedes:sedes.get(u.id)||[],documentos:A.documentos({...u.toJSON(),rol:'deportista'},require('../services/documentos-vigencia').hoyArgentina()),licencia:l?.toJSON()||null,estadoPago,cotizacion:estadoPago==='exenta'?(l?.exencion||null):(i?.cotizacion||null),intentoEstado:i?.estado||null,operaciones:ops.map(o=>({paymentId:o.paymentId,webhook:o.webhook,...o.datos}))});
  }const estado=String(req.query.estadoPago||'todos');
  const filtrados=require('../services/licencias/listado').filtrar(result,estado);return limitar?filtrados.slice(0,200):filtrados;
 }
 r.get('/resumen',wrap(async(req,res)=>res.json(require('../services/licencias/listado').resumen(await listar(req,false)))));
 r.get('/movimientos',wrap(async(req,res)=>{const rows=await listar(req,false),page=Math.max(1,Number.parseInt(req.query.page,10)||1);res.json({usuarios:rows.slice((page-1)*50,page*50),total:rows.length,page,resumen:require('../services/licencias/listado').resumen(rows)});}));
 r.get('/tesoreria',wrap(async(req,res)=>res.json(await listar(req))));
 r.put('/fecha-nacional',requireRole('tesoreria'),wrap(async(req,res)=>res.status(410).json({error:'La fecha nacional ya no se utiliza para el cobro provincial.'})));
 r.post('/comprobar/:usuarioId',requireRole('tesoreria'),wrap(async(req,res)=>{const id=Number(req.params.usuarioId);if(!Number.isSafeInteger(id)||id<=0)fail(400,'Deportista inválida.');res.json(await s.comprobar(id,year(req)));}));
 r.get('/exportar.csv',requireRole('tesoreria'),wrap(async(req,res)=>{
  const rows=await listar(req,false),cell=v=>'"'+(/^[\s]*[=+@-]/.test(String(v??''))?"'":'')+String(v??'').replace(/"/g,'""')+'"';
  const lines=[['usuarioId','nombre','dni','club','temporada','fechaNacional','estadoLicencia','importeCotizadoARS','becaPorcentaje','paymentId','estadoPago','importePagoARS','fechaAprobacion','reintegradoARS','webhookRecibido','sede']];
  for(const u of rows)for(const o of u.operaciones.length?u.operaciones:[{}])lines.push([u.id,u.nombre,u.dni,u.club,year(req),u.licencia?.fechaNacional,u.estadoPago,u.cotizacion?u.cotizacion.totalCentavos/100:'',u.cotizacion?.porcentaje,o.paymentId,o.estado,o.importeCentavos!==undefined?o.importeCentavos/100:'',o.fechaAprobacion,o.reintegradoCentavos!==undefined?o.reintegradoCentavos/100:'',o.webhook??'',u.sedes.join(' / ')]);
  res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="licencias-'+year(req)+'.csv"'});res.send('\uFEFF'+lines.map(row=>row.map(cell).join(';')).join('\r\n'));
 }));
 return r;
}
module.exports={router};
