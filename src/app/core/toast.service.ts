import { Injectable, signal } from '@angular/core';

/** Mensaje breve en la parte inferior (equivale al Snackbar de la app Kotlin). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly mensaje = signal<string | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  mostrar(texto: string) {
    clearTimeout(this.temporizador);
    this.mensaje.set(texto);
    this.temporizador = setTimeout(() => this.mensaje.set(null), 3500);
  }
}
