# Starly — app (Angular + Capacitor)

App de lealtad de Starly: los clientes juntan puntos en los negocios y los canjean por recompensas. Una sola app
para los cuatro tipos de cuenta: **cliente**, **dueño del negocio**, **empleado** (entra con un código de 8 dígitos)
y **administrador** de Starly. El backend es `starly-backend` (Laravel); su README es la bitácora del proyecto
(qué se hizo cada día, servidor, pendientes).

> Etapa actual: demos y pruebas internas (todavía no se ofrece a negocios).

## Correrla en la computadora

Todo se levanta desde `C:\proyectos_android` con el `docker-compose.yml` de la raíz:

| Servicio   | Qué es                                      | URL                   |
|------------|---------------------------------------------|-----------------------|
| `frontend` | Esta app (`ng serve`)                       | http://localhost:4200 |
| `backend`  | Laravel (`../../starly-backend`)            | http://localhost:8000 |

```sh
cd C:\proyectos_android
docker compose up -d --build     # la 1ª vez tarda: instala dependencias
docker compose logs -f frontend  # ver si compiló
docker compose down              # apagar
```

Los cambios en el código se ven al instante. **Si se agrega un paquete de npm** (por ejemplo un plugin de Capacitor),
también hay que instalarlo dentro del contenedor, o el servidor de desarrollo se queda con la versión vieja:
`docker compose exec frontend npm install` y `docker compose restart frontend`.

Cuentas de prueba (contraseña `1234`): `demo@starly.com` (cliente), `cafe@starly.com` (dueño), `admin@starly.com`.
Empleados: botón «Ingresar como empleado» con su código de 8 dígitos (el dueño lo ve en **Usuarios**).

## Cómo está organizada

| Dónde | Qué |
|---|---|
| `src/app/paginas/` | Pantallas por tipo de cuenta: `cliente.ts`, `empresa.ts` (dueño y empleados), `admin.ts`, `comun.ts` (login, perfil, notificaciones) |
| `src/app/ui/` | Componentes compartidos (`componentes.ts`) y la franja de actualización (`aviso-actualizacion.ts`) |
| `src/app/core/api.service.ts` | Todas las llamadas al backend |
| `src/app/core/auth.ts` | Token de Sanctum en cada petición; si el backend dice que la sesión ya no sirve, regresa al login |
| `src/app/core/inactividad.service.ts` | Cierra la sesión del negocio y del admin a los 15 min sin tocar la app (los clientes no) |
| `src/app/core/atras.service.ts` | Botón/gesto de atrás de Android y la flecha «volver» |
| `src/app/core/actualizacion.service.ts` | Actualizaciones a distancia (ver abajo) |
| `src/environments/` | `environment.ts` (navegador) y `environment.android.ts` (APK): URL del backend, minutos de inactividad, URL de actualizaciones |
| `scripts/publicar-web.sh` | Publica una versión nueva de las pantallas |
| `servidor/nginx-web.conf` | Configuración del nginx que sirve las actualizaciones en Contabo |

**Permisos de empleados:** el dueño los elige en **Usuarios** (perfiles rápidos: Caja completa, Solo cobra, Mesero,
Solo registra clientes, Encargado). Pestañas y botones se muestran según `usuario.permisos`. La lista y las reglas
están en el README de `starly-backend` («Empleados y permisos»).

**Diseño:** réplica del proyecto Kotlin (`TarjetaLealtad`): colores, formas y tipografía en `src/styles.scss`.
Respeta el modo oscuro del sistema.

## App de Android (APK)

La APK apunta al servidor de pruebas de Contabo: `http://77.216.139.110:8000/api`
(`src/environments/environment.android.ts`). Para el backend local usa la IP de tu PC (`http://192.168.1.75:8000/api`).

Armarla e instalarla en un celular conectado por USB (Git Bash, desde esta carpeta):

```sh
export JAVA_HOME="$HOME/.jdks/jbr-21.0.11"     # el Java de Android Studio (25) ya no sirve con Gradle 8.14
bash scripts/publicar-web.sh --apk             # pone la versión y compila
npx cap sync android
(cd android && ./gradlew assembleDebug)
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" install -r android/app/build/outputs/apk/debug/app-debug.apk
git checkout src/app/core/version.ts           # regresa el archivo de versión a como está en git
```

Antes de armar una APK nueva, sube `versionCode` en `android/app/build.gradle`: así el celular borra las
actualizaciones descargadas y arranca con lo que trae la APK.

## Actualizaciones a distancia (sin Google Play)

Las pantallas se actualizan solas en los celulares, sin cable ni tienda, con `@capgo/capacitor-updater` en modo
manual (sin la nube de Capgo ni sus estadísticas).

1. La app lee `http://77.216.139.110:8080/app/version.json` al abrir y al volver a ella.
2. Si hay una versión más nueva, descarga el `.zip` en silencio.
3. **Nunca se cambia a media sesión** (alguien podría estar registrando una venta): aparece una franja arriba de
   todo, también en el login, con el botón **«Actualizar ahora»** (1–2 s, la sesión se conserva). Si nadie la toca,
   se aplica sola la próxima vez que se abra la app desde cero.
4. **Programada:** antes de la hora elegida la franja solo avisa («Actualización programada: miércoles 3 dic,
   11:00 p.m.»); no se puede instalar antes.
5. Si una versión nueva truena al arrancar, la app regresa sola a la anterior.

La versión que tiene cada celular sale en **Perfil → Datos de la cuenta → Versión de la app**.

**Publicar** (Git Bash, desde esta carpeta):

```sh
bash scripts/publicar-web.sh --notas "Qué trae esta versión"
bash scripts/publicar-web.sh --programar "2026-12-03 23:00" --notas "Nuevo reporte de ventas"
bash scripts/publicar-web.sh --local      # al nginx de la PC, para probar
git checkout src/app/core/version.ts
```

Desde PowerShell: `& "C:\Program Files\Git\bin\bash.exe" scripts/publicar-web.sh --notas "..."`.

**Siguen necesitando APK nueva** los cambios nativos: plugins, permisos, ícono. En ese caso sube también
`APK_MINIMA` en `scripts/publicar-web.sh` al `versionCode` nuevo, para que las APK viejas no descarguen pantallas
que no pueden usar.

**Regresar a una versión anterior:** volver a publicar desde ese commit (los celulares nunca bajan a una versión
más vieja que la que tienen, así que la publicación nueva siempre lleva fecha de ahora).

## Pruebas

```sh
npx ng test --watch=false     # pruebas unitarias (la del color del degradado falla desde antes)
npx ng build --configuration android
```

Pruebas en el navegador con la skill **playwright-cli** (`C:\proyectos_android\.claude\skills\playwright-cli`):
recorre las pantallas con las cuatro cuentas y revisa errores de JavaScript y llamadas fallidas a la API.

## Pendientes para producción

Dominio + HTTPS (hoy `httpsOnly: false` en `capacitor.config.ts` y la API en HTTP), quitar el HTTP sin cifrar de
`capacitor.config.ts`, llave de firma propia de Starly, notificaciones push (Firebase) y `cuentasPrueba: false`.
