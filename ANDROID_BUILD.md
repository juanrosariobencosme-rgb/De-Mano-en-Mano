# Mano a Mano — Compilación Android (APK / AAB) y Publicación Web

El proyecto ya incluye tanto la compilación web optimizada (`dist/`) con soporte PWA/TWA como el proyecto nativo Android con Capacitor (`android/`, ID `com.manoamano.app`).

## 1. Generar el APK o Android App Bundle (.aab) para tu página oficial o Google Play

1. Para que pedidos, inventario compartido y el escáner de calidad funcionen en un APK instalado, define la URL HTTPS pública del backend antes de compilar:
   ```bash
   export VITE_API_BASE_URL="https://tu-dominio.com"
   ```
   Sin esta URL, las llamadas API del APK intentarán usar el origen local de Capacitor y no podrán sincronizarse con otros usuarios.
   Configura `GEMINI_API_KEY` únicamente como secreto del servidor para habilitar la revisión visual. No la pongas en una variable `VITE_*`, en el APK ni en GitHub. La app envía la foto del producto a Gemini solo al pulsar el botón de escaneo.
2. Compila la aplicación web y sincroniza el proyecto Android:
   ```bash
   npm run build:android
   ```
   Esta compilación Android habilita los accesos temporales de prueba; cada dispositivo guarda sus cuentas localmente. La compilación web normal no incluye esos accesos.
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

En Windows PowerShell, usa `$env:VITE_API_BASE_URL="https://tu-dominio.com"`, ejecuta `npm run build:android` y después `.\gradlew.bat assembleDebug` dentro de `android\`.

## 2. Publicar o incrustar en tu página oficial

- Sube el contenido de `dist/` o ejecuta `npm run start` en tu servidor (el archivo `public/.well-known/assetlinks.json` ya está incluido para verificación Trusted Web Activity / App Links con el paquete `com.manoamano.app`).
- Reemplaza el fingerprint SHA-256 en `public/.well-known/assetlinks.json` por el de tu firma de producción cuando publiques el APK/AAB.
