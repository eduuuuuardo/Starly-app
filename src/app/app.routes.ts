import { Routes } from '@angular/router';
import { permisoGuard, rolGuard, sinSesionGuard } from './core/auth';
import { AdminAlta, AdminEmpresa, AdminEmpresas, AdminNovedades, AdminPanel, AdminPerfil, PESTANAS_ADMIN } from './paginas/admin';
import { ClienteCodigo, ClienteHistorial, ClienteInicio, ClienteNegocio, ClientePerfil, PESTANAS_CLIENTE } from './paginas/cliente';
import { ActivarPagina, ContenedorRol, EmpleadoPagina, LoginPagina, NotificacionesPagina } from './paginas/comun';
import {
  EmpresaBitacora,
  EmpresaClienteDetalle,
  EmpresaCorte,
  EmpresaClienteNuevo,
  EmpresaClientes,
  EmpresaPanel,
  EmpresaPerfil,
  EmpresaRecompensaForm,
  EmpresaRecompensas,
  EmpresaReglaPuntos,
  EmpresaUsuarios,
  EmpresaVentas,
  PESTANAS_CAJERO,
  PESTANAS_EMPRESA,
} from './paginas/empresa';

/** Misma navegación que Navegacion.kt: después del login cada tipo de cuenta va a su propio camino. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: LoginPagina, canActivate: [sinSesionGuard], title: 'Starly' },
  { path: 'activar', component: ActivarPagina, canActivate: [sinSesionGuard], title: 'Activa tu cuenta · Starly' },
  { path: 'empleado', component: EmpleadoPagina, canActivate: [sinSesionGuard], title: 'Ingresar como empleado · Starly' },
  {
    path: 'cliente',
    component: ContenedorRol,
    canActivate: [rolGuard('CLIENTE')],
    data: { items: PESTANAS_CLIENTE },
    children: [
      { path: '', component: ClienteInicio, title: 'Inicio · Starly' },
      { path: 'codigo', component: ClienteCodigo, title: 'Mi código · Starly' },
      { path: 'historial', component: ClienteHistorial, title: 'Historial · Starly' },
      { path: 'perfil', component: ClientePerfil, title: 'Perfil · Starly' },
      { path: 'negocio/:id', component: ClienteNegocio, title: 'Negocio · Starly' },
      { path: 'notificaciones', component: NotificacionesPagina, title: 'Notificaciones · Starly' },
    ],
  },
  {
    path: 'empresa',
    component: ContenedorRol,
    canActivate: [rolGuard('EMPRESA', 'CAJERO')],
    data: { items: PESTANAS_EMPRESA, itemsCajero: PESTANAS_CAJERO },
    children: [
      { path: '', component: EmpresaPanel, canActivate: [permisoGuard('ESTADISTICAS')], title: 'Panel · Starly' },
      { path: 'ventas', component: EmpresaVentas, title: 'Ventas · Starly' },
      { path: 'recompensas', component: EmpresaRecompensas, canActivate: [permisoGuard('RECOMPENSAS')], title: 'Recompensas · Starly' },
      { path: 'recompensas/nueva', component: EmpresaRecompensaForm, canActivate: [permisoGuard('RECOMPENSAS')], title: 'Nueva recompensa · Starly' },
      { path: 'recompensas/:id', component: EmpresaRecompensaForm, canActivate: [permisoGuard('RECOMPENSAS')], title: 'Editar recompensa · Starly' },
      { path: 'clientes', component: EmpresaClientes, title: 'Clientes · Starly' },
      { path: 'clientes/nuevo', component: EmpresaClienteNuevo, canActivate: [permisoGuard('CLIENTES_REGISTRAR')], title: 'Registrar cliente · Starly' },
      { path: 'clientes/:id', component: EmpresaClienteDetalle, title: 'Cliente · Starly' },
      { path: 'puntos', component: EmpresaReglaPuntos, canActivate: [permisoGuard('REGLA_PUNTOS')], title: 'Regla de puntos · Starly' },
      { path: 'corte', component: EmpresaCorte, title: 'Corte del día · Starly' },
      { path: 'usuarios', component: EmpresaUsuarios, canActivate: [permisoGuard('USUARIOS')], title: 'Usuarios · Starly' },
      { path: 'bitacora', component: EmpresaBitacora, canActivate: [permisoGuard('BITACORA')], title: 'Bitácora · Starly' },
      { path: 'perfil', component: EmpresaPerfil, title: 'Perfil · Starly' },
      { path: 'notificaciones', component: NotificacionesPagina, title: 'Notificaciones · Starly' },
    ],
  },
  {
    path: 'admin',
    component: ContenedorRol,
    canActivate: [rolGuard('ADMIN')],
    data: { items: PESTANAS_ADMIN },
    children: [
      { path: '', component: AdminPanel, title: 'Administración · Starly' },
      { path: 'empresas', component: AdminEmpresas, title: 'Empresas · Starly' },
      { path: 'empresas/nueva', component: AdminAlta, title: 'Alta de empresa · Starly' },
      { path: 'novedades', component: AdminNovedades, title: 'Novedades · Starly' },
      { path: 'empresas/:id', component: AdminEmpresa, title: 'Empresa · Starly' },
      { path: 'perfil', component: AdminPerfil, title: 'Perfil · Starly' },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
