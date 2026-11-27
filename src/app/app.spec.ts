import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { formatearFecha, formatearPuntos, gradienteEmpresa } from './core/formato';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});

describe('formato', () => {
  it('formatea puntos con separador de miles', () => {
    expect(formatearPuntos(1370)).toBe('1,370');
    expect(formatearPuntos(-250)).toBe('-250');
  });

  it('formatea fechas de la API como dd/MM/yyyy', () => {
    expect(formatearFecha('2026-11-27')).toBe('27/11/2026');
  });

  it('oscurece el color de marca para el degradado', () => {
    expect(gradienteEmpresa('#FFFFFF')).toContain('rgb(166 166 166)');
  });
});
