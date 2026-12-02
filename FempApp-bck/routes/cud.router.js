 'use strict';
const r=require('express').Router(),multer=require('multer');
const {verifySession}=require('../middleware/auth.middleware'),{limite}=require('../middleware/cuenta-limites');
const C=require('../services/cuenta'),F=require('../services/cuenta-archivos'),S=require('../services/cud'),M=require('../models/cud.model');
const s=S.service({...M,Usuario:C.Usuario});const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:6*1024*1024,files:1,fields:3,parts:4}}).single('certificado');
r.use(verifySession);r.use((_q,res,next)=>{res.set('Cache-Control','private, no-store');next();});
function owner(req){const id=req.params.id?Number(req.params.id):req.auth.id;if(!Number.isSafeInteger(id)||id<=0)C.R.fail(400,'Cuenta inválida.');if(id!==req.auth.id&&!(req.cuenta.rol==='administrador'&&req.cuenta.estado==='aprobado'&&req.cuenta.aprobado))C.R.fail(403,'No tenés permiso.');return id;}
const year=req=>S.temporada(req.query.temporada??req.body?.temporada??process.env.MP_LICENCIAS_TEMPORADA??2027);
r.get('/:id',C.wrap(async(req,res)=>res.json(S.visible(await M.Cud.findOne({where:{usuarioId:owner(req),temporada:year(req)}})))));
r.post('/',limite('cud',8,3600000,q=>q.auth.id),(req,res,next)=>upload(req,res,e=>e?res.status(400).json({error:'Subí un archivo de hasta 6 MB.'}):next()),C.wrap(async(req,res)=>{
 if(!req.file)C.R.fail(400,'Seleccioná el certificado CUD.');const y=year(req),revision=Number(req.body.revision);
 const prepared=await F.preparar({certificadoAntecedentes:[req.file]});
 try{res.json(await s.subir(req.auth.id,y,revision,prepared.certificadoAntecedentes));}catch(e){await F.borrar(prepared.certificadoAntecedentes,'certificadoAntecedentes');throw e;}
}));
r.patch('/:id',C.wrap(async(req,res)=>res.json(await s.resolver(req.auth.id,owner(req),year(req),req.body))));
r.get('/:id/archivo',C.wrap(async(req,res)=>{const id=owner(req),row=await M.Cud.findOne({where:{usuarioId:id,temporada:year(req)}});if(!row?.archivo||!await F.existe(row.archivo,'certificadoAntecedentes'))C.R.fail(404,'Archivo no encontrado.');
 await M.Audit.create({solicitudId:row.id,usuarioId:id,actorId:req.auth.id,accion:'consultado',datos:{revision:row.revision}});
 res.set({'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"});const p=F.fullpath(row.archivo,'certificadoAntecedentes');res.download(p,'CUD.'+(p.endsWith('.pdf')?'pdf':'jpg'));
}));module.exports=r;
