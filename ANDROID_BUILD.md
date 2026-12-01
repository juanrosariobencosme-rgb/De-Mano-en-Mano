# Mano a Mano — Compilación Android (APK / AAB) y Publicación Web

El proyecto ya incluye tanto la compilación web optimizada (`dist/`) con soporte PWA/TWA como el proyecto nativo Android con Capacitor (`android/`, ID `com.manoamano.app`).

## 1. Generar el APK o Android App Bundle (.aab) para tu página oficial o Google Play

1. Para que pedidos, inventario compartido, reclamos y mensajes funcionen en un APK instalado, define el origen HTTPS público del backend antes de compilar:
   ```bash
   export VITE_API_BASE_URL="https://api.tu-dominio.do"
   ```
   Usa solo el origen, sin ruta, credenciales, query ni fragmento. El build Android ahora se detiene si falta una URL HTTPS válida; de lo contrario, la app intentaría llamar al origen local de Capacitor y no podría sincronizarse.
   El flujo actual no integra Gemini ni una revisión visual con IA; no configures una clave para esa función. Nunca pongas secretos en variables `VITE_*`, en el APK ni en GitHub.
2. Compila la aplicación web y sincroniza el proyecto Android:
   ```bash
   npm run build:android
   ```
   Esta compilación Android habilita cuentas temporales de demostración; cada dispositivo las guarda localmente y no son cuentas sincronizadas. La compilación web normal no incluye esos accesos.
3. Genera el APK o AAB desde la carpeta `android/`:
   - **APK instalable directo (para descarga desde tu página web):**
     ```bash
     cd android && ./gradlew assembleRelease
     ```
     Salida: `android/app/build/outputs/apk/release/app-release-unsigned.apk` (fírmalo con tu keystore y súbelo a tu sitio para el botón de descarga Android).
   - **APK de prueba rápido:**
     ```bash
     cd android && ./gradlew assembleDebug
     ```
   - **Google Play Store (.aab):**
     ```bash
     cd android && ./gradlew bundleRelease
     ```
   - También puedes abrir la carpeta `android/` directamente en **Android Studio** ejecutando `npm run android:open`.

En Windows PowerShell, configura `$env:VITE_API_BASE_URL="https://api.tu-dominio.do"`, ejecuta `npm run build:android` y después `.\gradlew.bat assembleDebug` dentro de `android\`. Sustituye el ejemplo por el dominio HTTPS real del backend.

## 2. Publicar o incrustar en tu página oficial

- Sube el contenido de `dist/` o ejecuta `npm run start` en tu servidor (el archivo `public/.well-known/assetlinks.json` ya está incluido para verificación Trusted Web Activity / App Links con el paquete `com.manoamano.app`).
- Reemplaza el fingerprint SHA-256 en `public/.well-known/assetlinks.json` por el de tu firma de producción cuando publiques el APK/AAB.
