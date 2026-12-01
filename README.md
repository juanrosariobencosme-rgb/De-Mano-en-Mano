# De Mano en Mano

Mercado digital para que compradores y productores agrícolas y de mariscos de la
República Dominicana publiquen productos, coordinen entregas y administren pedidos.
Incluye interfaz web adaptable y empaquetado Android con Capacitor.

## Desarrollo local

**Requisitos:** Node.js 22.12 o posterior y npm.

```powershell
npm install
npm run dev
```

La aplicación local se sirve en `http://localhost:3000`. El servidor guarda su
estado de demostración en `.data/realtime_state.json`; `DATA_DIR` permite indicar
un directorio de datos alternativo para pruebas o un volumen persistente.

## Validación

```powershell
npm run lint
npm run build
```

Para compilar Android, primero configura `VITE_API_BASE_URL` con el origen HTTPS
real de una API desplegada y sigue [ANDROID_BUILD.md](ANDROID_BUILD.md). El build
Android falla intencionalmente si falta esa configuración para evitar generar un
APK que no pueda sincronizar pedidos ni mensajes.

## Alcance actual y preparación para producción

- Los pagos se coordinan entre comprador y productor; no hay pasarela, cobro con
  tarjeta ni verificación automática de transferencias.
- El backend persiste el estado en un archivo JSON local. No hay una base de datos
  de producción ni almacenamiento compartido entre varias instancias.
- El inicio de sesión de Google guarda perfiles en Firestore, pero la API REST y
  WebSocket del backend todavía no verifican los tokens de Firebase ni autorizan
  cada operación por usuario. No expongas el backend a usuarios reales hasta
  implementar esa autorización.
- Las cuentas temporales Android son solo para demostración y se guardan por
  dispositivo. No equivalen a registro/autenticación de usuarios en un servicio.
- No hay integración activa con Gemini ni pruebas automatizadas de los flujos
  completos; la validación disponible es de tipos y compilación.

Para una puesta en producción se necesita desplegar la API con HTTPS, persistencia
durable, autorización de cada endpoint y una política de privacidad/condiciones de
uso acordes al servicio.
