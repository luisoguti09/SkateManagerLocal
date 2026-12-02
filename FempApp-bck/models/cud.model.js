 'use strict';
const {DataTypes:D}=require('sequelize'),db=require('../config/database');
const Cud=db.define('CudSolicitud',{usuarioId:{type:D.INTEGER,allowNull:false},temporada:{type:D.INTEGER,allowNull:false},archivo:D.STRING,estado:{type:D.STRING(30),allowNull:false,defaultValue:'pendiente'},motivo:D.STRING(500),revision:{type:D.INTEGER,allowNull:false,defaultValue:0},aprobadorId:D.INTEGER,aprobadoAt:D.DATE},{tableName:'cud_solicitudes',indexes:[{unique:true,fields:['usuarioId','temporada'],name:'uq_cud_persona_temporada'}]});
const Audit=db.define('CudAudit',{solicitudId:D.INTEGER,usuarioId:D.INTEGER,actorId:D.INTEGER,accion:D.STRING(40),datos:D.JSON},{tableName:'cud_historial'});
const Certificado=db.define('FederadoCertificado',{token:{type:D.STRING(64),primaryKey:true},usuarioId:{type:D.INTEGER,allowNull:false},temporada:{type:D.INTEGER,allowNull:false},perfilId:{type:D.INTEGER,allowNull:false},datos:{type:D.JSON,allowNull:false}},{tableName:'federado_certificados'});
module.exports={Cud,Audit,Certificado};
