import { MatDialog } from '@angular/material/dialog';
import { ConfirmarPerfilesComponent } from './confirmar-perfiles.component';
import { Component, Input, Output, EventEmitter, OnChanges, OnInit, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { RouterLink } from '@angular/router';
import { TarifarioGeneralComponent } from '../tarifario-general/tarifario-general.component';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';
@Component({
  selector: 'app-circuito-evento',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TarifarioGeneralComponent],
  templateUrl: './circuito-evento.component.html',
  styleUrls: ['./circuito-evento.component.scss'],
})
export class CircuitoEventoComponent implements OnInit, OnChanges {
  @Input() eventoId: number | null = null;
  @Output() estadoActualizado = new EventEmitter<any>();
  private dialog = inject(MatDialog);
  confirmando = false;
  auth = inject(AuthService);
  private http = inject(HttpClient);
  private api = environment.SERVER_API;
  rol = this.auth.getRolNombre();
  eventos: any[] = [];
  busquedaEvento = '';
  mostrarBuscador = false;
  private textoBusqueda(value: unknown): string {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  }
  get eventosFiltrados(): any[] {
    const palabras = this.textoBusqueda(this.busquedaEvento).split(/\s+/).filter(Boolean);
    return this.eventos.filter(ev => {
      const nombre = this.textoBusqueda(`${ev.titulo || ''} ${ev.nombre || ''} ${ev.id}`);
      return palabras.every(palabra => nombre.includes(palabra));
    }).sort((a, b) => String(a.titulo || a.nombre || '').localeCompare(String(b.titulo || b.nombre || ''), 'es', { sensitivity: 'base' }) || Number(a.id) - Number(b.id));
  }
  get eventoSeleccionado(): any {
    return this.eventos.find(ev => Number(ev.id) === Number(this.eventoId));
  }
  seleccionarEvento(ev: any): void {
    if (this.ocupado) return;
    this.eventoId = Number(ev.id);
    this.mostrarBuscador = false;
    this.busquedaEvento = '';
    this.mensaje = '';
    void this.cargar();
  }
  data: any = null;
  cargos: any[] = [];
  seleccion: number[] = [];
  ocupado = false;
  error = '';
  mensaje = '';
  filtroEstado = '';
  filtroMes = '';
  filtroClub = '';
  private sequence = 0;
  get options() {
    return {
      headers: new HttpHeaders({
        Authorization: `Bearer ${this.auth.getToken() || ''}`,
      }),
    };
  }
  private readonly moneda = new Intl.NumberFormat('es-AR', {
    style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2,
  });
  formatoImporte(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') return '—';
    const numero = Number(valor);
    return Number.isFinite(numero) ? this.moneda.format(numero) : '—';
  }
  get pagado(): boolean { return this.data?.cargo?.estado === 'pagado'; }
  get puedePagar(): boolean {
    return this.data?.etapa === 'pago' &&
      ['adeudado', 'pendiente'].includes(this.data?.cargo?.estado);
  }
  estadoCargo(estado: string): string {
    return ({
      pagado: 'Pagado', adeudado: 'Adeudado',
      pendiente: 'Pendiente de acreditación', sin_cargo: 'Sin cargo',
      requiere_revision: 'En revisión',
    } as Record<string, string>)[estado] || estado;
  }
  @HostListener('window:focus')
  alRecuperarFoco(): void {
    if (this.rol === 'deportista' && this.eventoId && !this.ocupado && !this.confirmando &&
        (!this.editable || this.yaInscripto)) void this.cargar();
  }
  get yaInscripto(): boolean { return !!this.data?.inscripciones?.length; }
  get editable() {
    return this.data && ['inscripcion', 'abm'].includes(this.data.etapa);
  }
  get clubesCargos(): string[] { return [...new Set<string>(this.cargos.flatMap(c=>(c.participacionesSnapshot||[]).map((p:any)=>String(p.club||'').trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')); }
  get mesesCargos(): string[] { return [...new Set<string>(this.cargos.map(c=>new Date(c.createdAt).toLocaleDateString('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'}).slice(0,7)))].sort().reverse(); }
  nombreMes(m:string):string { return new Date(m+'-15T12:00:00Z').toLocaleDateString('es-AR',{month:'long',year:'numeric',timeZone:'UTC'}); }
  get gestionEvento():number { return this.cargosFiltrados.filter(c=>c.estado==='pagado').reduce((n,c)=>n+Math.round(Number(c.liquidacionSnapshot?.gestionFempaReferencia||0)*100),0)/100; }
  get cargosFiltrados() {
    return this.cargos.filter(
      (c) =>
        (!this.filtroEstado || c.estado === this.filtroEstado) &&
        (!this.filtroMes ||
          new Date(c.createdAt)
            .toLocaleDateString('sv-SE', {
              timeZone: 'America/Argentina/Buenos_Aires',
            })
            .startsWith(this.filtroMes)) &&
        (!this.filtroClub ||
          (c.participacionesSnapshot || []).some((p: any) =>
            String(p.club || '').trim() === this.filtroClub,
          )),
    );
  }
  etiquetas: Record<string, string> = {
    sin_configurar: 'Calendario pendiente',
    por_abrir: 'Inscripción aún no abierta',
    inscripcion: 'Inscripción abierta',
    cuadernillo: 'Preparación y difusión del cuadernillo',
    abm: 'Edición de inscripciones habilitada',
    por_confirmar: 'Nómina pendiente de confirmación',
    gratuito_confirmado: 'Inscripción definitiva · evento gratuito',
    pago_por_abrir: 'Inscripción confirmada · pago aún no habilitado',
    pago: 'Pago habilitado',
    pago_cerrado: 'Plazo de pago finalizado',
  };
  ngOnInit() {
    if (this.rol === 'tesoreria')
      this.http
        .get<any[]>(`${this.api}/eventos`, this.options)
        .subscribe({
          next: (r) => (this.eventos = r),
          error: (e) =>
            (this.error =
              e.error?.error || 'No se pudieron cargar los eventos.'),
        });
  }
  ngOnChanges() {
    if (this.eventoId) void this.cargar();
  }
  async cargar() {
    const seq = ++this.sequence;
    this.error = '';
    this.data = null;
    this.cargos = [];
    this.estadoActualizado.emit(null);
    if (!this.eventoId) return;
    this.ocupado = true;
    try {
      if (this.rol === 'tesoreria') {
        const cargos = await firstValueFrom(
          this.http.get<any[]>(
            `${this.api}/pagos/cargos?eventoId=${this.eventoId}`,
            this.options,
          ),
        );
        if (seq === this.sequence) this.cargos = cargos;
      } else {
        const data = await firstValueFrom(
          this.http.get<any>(
            `${this.api}/eventos/${this.eventoId}/circuito`,
            this.options,
          ),
        );
        if (seq === this.sequence) {
          this.data = data;
          this.estadoActualizado.emit(data);
          this.seleccion = data.inscripciones.map(
            (i: any) => i.perfilDeportivoId,
          );
        }
      }
    } catch (e: any) {
      if (seq === this.sequence)
        this.error = e.error?.error || 'No se pudieron cargar los datos.';
    } finally {
      if (seq === this.sequence) this.ocupado = false;
    }
  }
  get puedeGuardar(): boolean {
    return !this.ocupado && !this.confirmando && !!this.editable &&
      (!this.yaInscripto || this.data.etapa === 'abm') &&
      (this.seleccion.length > 0 || (this.yaInscripto && this.data.etapa === 'abm'));
  }
  toggle(id: number, checked: boolean) {
    if (this.ocupado || this.confirmando || !this.editable || (this.yaInscripto && this.data.etapa !== 'abm')) return;
    this.seleccion = checked
      ? [...new Set([...this.seleccion, id])]
      : this.seleccion.filter((x) => x !== id);
  }
  async accion(fn: () => Promise<any>, message: string) {
    this.ocupado = true;
    this.error = '';
    this.mensaje = '';
    try {
      await fn();
      this.mensaje = message;
      await this.cargar();
    } catch (e: any) {
      this.error = e.error?.error || 'No se pudo completar la operación.';
    } finally {
      this.ocupado = false;
    }
  }
  async guardar() {
    if (!this.puedeGuardar) return;
    const ids = [...this.seleccion];
    const eventoId = this.eventoId;
    this.confirmando = true;
    let confirmado = false;
    try {
      confirmado = await firstValueFrom(this.dialog.open(ConfirmarPerfilesComponent, {
        width: '520px', maxWidth: '94vw', autoFocus: 'first-tabbable',
        data: { perfiles: this.data.perfiles.filter((p: any) => ids.includes(p.id)), abm: this.data.etapa === 'abm' }
      }).afterClosed());
    } finally { this.confirmando = false; }
    if (!confirmado || eventoId !== this.eventoId) return;
    return this.accion(() => firstValueFrom(this.http.put(
      `${this.api}/eventos/${eventoId}/mi-inscripcion`,
      { perfilDeportivoIds: ids }, this.options
    )), ids.length ? 'Tu inscripción se actualizó correctamente.' : 'Se registró la baja de tus participaciones.');
  }
  confirmar() {
    if (
      !window.confirm(
        '¿Confirmar la nómina definitiva? Las inscripciones quedarán cerradas y sus importes se conservarán.',
      )
    )
      return;
    return this.accion(
      () =>
        firstValueFrom(
          this.http.post(
            `${this.api}/eventos/${this.eventoId}/confirmar-inscripciones`,
            {},
            this.options,
          ),
        ),
      'Nómina confirmada.',
    );
  }
  async pagar() {
    if (this.ocupado || !this.puedePagar) return;
    this.ocupado = true;
    this.error = '';
    try {
      const r: any = await firstValueFrom(
        this.http.post(
          `${this.api}/pagos/crear-preferencia`,
          { eventoId: this.eventoId },
          this.options,
        ),
      );
      if(r.exento){this.ocupado=false;await this.cargar();return;}
      if (typeof r.init_point !== 'string' || !r.init_point.startsWith('https://')) {
        throw new Error('Respuesta de checkout inválida');
      }
      // Contexto de navegación; nunca se usa para dar un pago por aprobado.
      if (r.id && this.eventoId) {
        try {
          sessionStorage.setItem('fempa.checkout.' + String(r.id), JSON.stringify({
            eventoId: this.eventoId,
            usuarioId: this.auth.getUsuario()?.id,
          }));
        } catch { /* Si el navegador bloquea el almacenamiento, vuelve a Mis eventos. */ }
      }
      window.location.assign(r.init_point);
    } catch (e: any) {
      this.error = e.error?.error || 'No se pudo abrir el pago.';
      this.ocupado = false;
    }
  }
  async exportarCuadernillo() {
    this.ocupado = true;
    this.error = '';
    try {
      const blob = await firstValueFrom(
        this.http.get(
          `${this.api}/eventos/${this.eventoId}/inscripciones.csv`,
          { ...this.options, responseType: 'blob' },
        ),
      );
      this.descargar(
        blob,
        `cuadernillo_${this.data?.evento?.inscripcionesConfirmadasAt ? 'final' : 'provisorio'}_${this.eventoId}.csv`,
      );
    } catch {
      this.error = 'No se pudo exportar el cuadernillo.';
    } finally {
      this.ocupado = false;
    }
  }
  exportarCargos() {
    const esc = (v: any) =>
      '"' +
      String(v ?? '')
        .replace(/^[\s]*[=+@-]/, "'$&")
        .replace(/"/g, '""') +
      '"';
    const rows = this.cargosFiltrados.map((c) => [
      c.eventoNombre,
      c.deportista,
      c.dni,
      (c.participacionesSnapshot || [])
        .map((p: any) => p.club)
        .filter((x: any, i: number, a: any[]) => a.indexOf(x) === i)
        .join(' / '),
      c.perfilDeportivoIds.length,
      c.montoBase,
      c.estado === 'pagado' ? (c.liquidacionSnapshot?.gestionFempaReferencia || '') : '',
      c.montoTotal,
      c.estado,
      c.vencido ? 'Sí' : 'No',
    ]);
    this.descargar(
      new Blob(
        [
          '\uFEFFEvento,Deportista,DNI,Club,Participaciones,Inscripción,Gestión Skate Manager a cargo de la entidad,Total,Estado,Vencido\r\n' +
            rows.map((r) => r.map(esc).join(',')).join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
      `movimientos_evento_${this.eventoId}_${this.filtroMes || 'todos'}.csv`,
    );
  }
  private descargar(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
