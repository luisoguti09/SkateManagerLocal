import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { DashboardDeportComponent } from './components/dashboard-deport/dashboard-deport.component';
import { RegistroComponent } from './components/registro/registro.component';
import { RegistroFastComponent } from './components/registro-fast/registro-fast.component';
import { DeportistComponent } from './components/deportist/deportist.component';
import { DashboardProfComponent } from './components/dashboard-prof/dashboard-prof.component';
import { EventoDetailComponent } from './components/evento-detail/evento-detail.component';
import { ElementosDetailComponent } from './components/elementos-detail/elementos-detail.component';
import { DashboardTecnicoComponent } from './dashboard-tecnico/dashboard-tecnico.component';
import { DialogsComponent } from './components/dialogs/dialogs.component';
import { UsuariosComponent } from './components/usuarios/usuarios.component';
import { DocumentacionComponent } from './components/documentacion/documentacion.component';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { EventEditorComponent } from './admin/eventos/event-editor/event-editor.component';
import { EventsListComponent } from './admin/eventos/events-list/events-list.component';
import { EventQrComponent } from './admin/eventos/event-qr/event-qr.component';

export const routes: Routes = [
  {path:'mi-certificado',canActivate:[authGuard],loadComponent:()=>import('./components/federado/federado.component').then(m=>m.FederadoComponent)},
  { path: 'mi-solicitud', canActivate: [authGuard], data: { permitirSolicitud: true }, loadComponent: () => import('./components/solicitud/solicitud.component').then(m => m.SolicitudComponent) },
  { path: 'recuperar-cuenta', loadComponent: () => import('./components/recuperar-cuenta/recuperar-cuenta.component').then(m => m.RecuperarCuentaComponent) },
  { path: 'login', component: LoginComponent }, // canActivate: [noAuthGuard] },
  { path: 'registro', component: RegistroComponent }, // canActivate: [noAuthGuard] },
  { path: 'registroFast', redirectTo: 'registro', pathMatch: 'full' }, // canActivate: [noAuthGuard] },

  { path: 'deportist', component: DeportistComponent, canActivate: [authGuard] },
  { path: 'evento-detail/:evento', component: EventoDetailComponent, canActivate: [authGuard] },
  { path: 'elementos/:id', component: ElementosDetailComponent, canActivate: [authGuard] },
  { path: 'dialogs', component: DialogsComponent, canActivate: [authGuard] },
  { path: 'usuarios', component: UsuariosComponent, canActivate: [authGuard], data: { roles: ['administrador'] } },
  { path: 'documentacion', component: DocumentacionComponent, canActivate: [authGuard] },
  { path: 'test', component: LoginComponent },
  {
    path: 'dashboard-deport',
    component: DashboardDeportComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: 'mis-datos',
        loadComponent: () =>
          import('./components/my-profile/my-profile.component').then(
            (m) => m.MyProfileComponent,
          ),
      },
      {
        path: 'mis-eventos',
        loadComponent: () =>
          import('./components/evento-detail/evento-detail.component').then(
            (m) => m.EventoDetailComponent,
          ),
        data: { mode: 'inscriptos' },
      },
    ],
  }, // canActivate: [authGuard] },
  {
    path: 'pago-exitoso',
    loadComponent: () =>
      import('./components/pagos/pago-exitoso/pago-exitoso.component').then(
        (m) => m.PagoExitosoComponent,
      ),
  },
  {
    path: 'pago-fallido',
    loadComponent: () =>
      import('./components/pagos/pago-fallido/pago-fallido.component').then(
        (m) => m.PagoFallidoComponent,
      ),
  },
  {
    path: 'pago-pendiente',
    loadComponent: () =>
      import('./components/pagos/pago-pendiente/pago-pendiente.component').then(
        (m) => m.PagoPendienteComponent,
      ),
  },
  { path: 'dashboard-admin', redirectTo: 'admin', pathMatch: 'full' }, // canActivate: [authGuard] },
  {path:'licencia',canActivate:[authGuard],data:{roles:['deportista','delegado','tecnico']},loadComponent:()=>import('./components/licencias-config/licencia-anual.component').then(m=>m.LicenciaAnualComponent)},
  {path:'tesoreria/licencias',canActivate:[authGuard],data:{roles:['tesoreria','administrador'],gestion:true},loadComponent:()=>import('./components/licencias-config/licencia-anual.component').then(m=>m.LicenciaAnualComponent)},
  {path:'tesoreria/becas',canActivate:[authGuard],data:{roles:['tesoreria']},loadComponent:()=>import('./components/licencias-config/licencias-becas.component').then(m=>m.LicenciasBecasComponent)},
  {path:'deportes/administracion',canActivate:[authGuard],loadComponent:()=>import('./admin/deportes-catalogo.component').then(m=>m.DeportesCatalogoComponent)},
  {path:'licencias/configuracion',canActivate:[authGuard],data:{roles:['tesoreria','administrador']},loadComponent:()=>import('./components/licencias-config/licencias-config.component').then(m=>m.LicenciasConfigComponent)},
  {path:'gestion-club',canActivate:[authGuard],data:{roles:['tecnico','delegado']},loadComponent:()=>import('./components/gestion-club/gestion-club.component').then(m=>m.GestionClubComponent)},
  { path: 'dashboard-tecnico', redirectTo: 'dashboard-juez', pathMatch: 'full' },
  { path: 'dashboard-juez', component: DashboardTecnicoComponent, canActivate: [authGuard], data: { roles: ['juez', 'administrador'] } }, // canActivate: [authGuard] },
  {
    path: 'dashboard-prof',
    loadComponent: () => import('./components/panel-tecnica/panel-tecnica.component').then(m => m.PanelTecnicaComponent),
    canActivate: [authGuard],
    data: { roles: ['tecnico','delegado'] },
  }, // canActivate: [authGuard] },
  // Ruta por defecto redirige a login
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'dashboard-admin', redirectTo: 'admin', pathMatch: 'full' },

  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/my-profile/my-profile.component').then(
        (c) => c.MyProfileComponent,
      ),
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    canActivateChild: [authGuard],
    loadComponent: () =>
      import('./admin/admin-shell/admin-shell.component').then(
        (c) => c.AdminShellComponent,
      ),
    children: [
      { path: '', redirectTo: 'usuarios/pendientes', pathMatch: 'full' },
      {
        path: 'usuarios/pendientes',
        loadComponent: () =>
          import('./admin/users/revision-cuentas/revision-cuentas.component').then(
            (c) => c.RevisionCuentasComponent,
          ),
      },
      {path:'usuarios/por-completar',loadComponent:()=>import('./admin/users/revision-cuentas/revision-cuentas.component').then(c=>c.RevisionCuentasComponent)},
      {
        path: 'usuarios/todos',
        loadComponent: () =>
          import('./admin/users/revision-cuentas/revision-cuentas.component').then(
            (c) => c.RevisionCuentasComponent,
          ),
      },
      {
        path: 'qr',
        loadComponent: () =>
          import('./admin/qr/qr-viewer/qr-viewer.component').then(
            (c) => c.QrViewerComponent,
          ),
      },
    ],
  },
  {
    path: 'asistencias',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        data: { roles: ['administrador','juez','tecnico'] },
        loadComponent: () =>
          import(
            './components/asistencias-list/asistencias-list.component'
          ).then((m) => m.AsistenciasListComponent),
      },
      {
        path: 'scanner',
        data: { roles: ['deportista'] },
        // canActivate: [authGuard],   deportista debe estar logueado
        loadComponent: () =>
          import(
            './components/asistencias-scanner/asistencias-scanner.component'
          ).then((c) => c.AsistenciasScannerComponent),
      },
    ],
  },

  // ...otras
  {
    path: 'eventos/:id/qr',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../app/pages/evento-qr-page/evento-qr-page.component').then(
        (m) => m.EventoQrPageComponent,
      ),
  },
  {
    path: 'admin/eventos',
    component: EventsListComponent,
    canActivate: [authGuard],
    data: { roles: ['administrador'] },
  },
  {
    path: 'admin/eventos/:id',
    component: EventEditorComponent,
    canActivate: [authGuard],
    data: { roles: ['administrador'] },
  },
  {
    path: 'dashboard-tesoreria',
    loadComponent: () =>
      import(
        './components/dashboard-tesoreria/dashboard-tesoreria.component'
      ).then((m) => m.DashboardTesoreriaComponent),
    canActivate: [authGuard],
    data: { roles: ['tesoreria'] },
  },

  {
    path: 'tesoreria/aranceles',
    loadComponent: () =>
      import('./components/circuito-evento/circuito-evento.component').then(
        (m) => m.CircuitoEventoComponent,
      ),
    canActivate: [authGuard],
    data: { roles: ['tesoreria'] },
  },

  {
    path: 'tesoreria/mercadopago',
    loadComponent: () => import('./components/mercadopago-conexion/mercadopago-conexion.component').then(m => m.MercadopagoConexionComponent),
    canActivate: [authGuard],
    data: { roles: ['tesoreria'] },
  },

  // Ruta comodín para rutas inválidas
  { path: '**', redirectTo: 'login' },
];
