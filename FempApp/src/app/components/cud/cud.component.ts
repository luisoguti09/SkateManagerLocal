import {Component,Input,OnChanges,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {HttpClient} from '@angular/common/http';
import {finalize} from 'rxjs';
import {AuthService} from '../../services/auth.service';
import {environment} from '../../../environments/environment';
@Component({selector:'app-cud',standalone:true,imports:[CommonModule,FormsModule],template:`
<section><h2>Certificado Único de Discapacidad</h2><label>Temporada<input type="number" [(ngModel)]="temporada" (ngModelChange)="cargar()" min="2020" max="2100" [disabled]="busy"></label><p *ngIf="error" role="alert">{{error}}</p>
<ng-container *ngIf="admin;else personal"><p *ngIf="!datos">Sin solicitud de beneficio.</p></ng-container>
<ng-template #personal><label *ngIf="!datos"><input type="checkbox" [(ngModel)]="tiene"> Tengo CUD</label></ng-template>
<p *ngIf="datos"><strong>{{estado}}</strong></p><p *ngIf="datos?.motivo">{{datos.motivo}}</p>
<p *ngIf="datos?.estado==='aprobado'">Licencia e inscripciones: exención del 100% para esta temporada.</p>
<ng-container *ngIf="!admin && (tiene||datos) && datos?.estado!=='aprobado'"><label>Certificado CUD<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" (change)="archivo($event)" [disabled]="busy"></label><button (click)="subir()" [disabled]="busy||!file">Enviar certificado</button></ng-container>
<button *ngIf="datos?.tieneArchivo" (click)="ver()" [disabled]="busy">Ver certificado</button>
<ng-container *ngIf="admin && datos?.tieneArchivo"><label>Observación<input [(ngModel)]="motivo" maxlength="500" [disabled]="busy"></label><button (click)="resolver('aprobado')" [disabled]="busy||datos.estado==='aprobado'">Aprobar beneficio</button><button (click)="resolver('observado')" [disabled]="busy||motivo.trim().length<5">Solicitar corrección</button></ng-container>
</section>`,styles:[`:host{display:block;margin:20px 0}section{padding:24px;border:1px solid #d8e5f8;border-radius:18px;background:#fff;color:#17344d}h2{color:#155ab5;font-size:22px}label{display:block;margin:14px 0}input:not([type=checkbox]){display:block;padding:10px;max-width:100%;border:1px solid #b8cbe1;border-radius:8px}button{background:#155ab5;color:white;padding:12px;border:0;border-radius:9px;margin:6px;cursor:pointer}button:disabled{opacity:.5}[role=alert]{color:#9a2323}`]})
export class CudComponent implements OnChanges{
 @Input() usuarioId?:number;@Input() temporada=2027;private auth=inject(AuthService);private http=inject(HttpClient);private base=environment.SERVER_API.replace(/\/$/,'')+'/cud';datos:any=null;tiene=false;file:File|null=null;busy=false;error='';motivo='';private carga=0;
 get id(){return this.usuarioId||this.auth.getUsuario()?.id;}
 get admin(){return this.auth.getUsuario()?.rol==='administrador';}
 get opts(){return {headers:{Authorization:'Bearer '+this.auth.getToken()}};}
 get estado(){return ({pendiente:this.datos?.tieneArchivo?'Pendiente de revisión':'Falta cargar el certificado',aprobado:'Beneficio aprobado',observado:'Requiere corrección'} as any)[this.datos?.estado]||'';}
 ngOnChanges(){this.cargar();}
 cargar(){if(!this.id)return;const carga=++this.carga;this.datos=null;this.file=null;this.busy=true;this.error='';this.http.get(this.base+'/'+this.id+'?temporada='+this.temporada,this.opts).pipe(finalize(()=>{if(carga===this.carga)this.busy=false;})).subscribe({next:r=>{if(carga===this.carga){this.datos=r;this.motivo='';}},error:e=>{if(carga===this.carga)this.error=e.error?.error||'No se pudo consultar la solicitud.';}});}
 archivo(e:Event){this.file=(e.target as HTMLInputElement).files?.[0]||null;}
 subir(){if(!this.file||this.busy)return;const carga=this.carga;const f=new FormData();f.append('certificado',this.file);f.append('temporada',String(this.temporada));f.append('revision',String(this.datos?.revision||0));this.busy=true;this.error='';this.http.post(this.base,f,this.opts).pipe(finalize(()=>{if(carga===this.carga)this.busy=false;})).subscribe({next:r=>{if(carga===this.carga){this.datos=r;this.file=null;}},error:e=>this.error=e.error?.error||'No se pudo enviar el certificado.'});}
 resolver(estado:string){if(this.busy)return;const carga=this.carga;this.busy=true;this.error='';this.http.patch(this.base+'/'+this.id,{temporada:this.temporada,revision:this.datos.revision,estado,motivo:this.motivo},this.opts).pipe(finalize(()=>{if(carga===this.carga)this.busy=false;})).subscribe({next:r=>{if(carga===this.carga)this.datos=r;},error:e=>this.error=e.error?.error||'No se pudo guardar.'});}
 ver(){this.http.get(this.base+'/'+this.id+'/archivo?temporada='+this.temporada,{...this.opts,responseType:'blob'}).subscribe({next:b=>{const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=b.type==='application/pdf'?'CUD.pdf':'CUD.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},error:e=>this.error='No se pudo abrir el certificado.'});}
}
