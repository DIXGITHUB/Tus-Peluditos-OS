# Tus Peluditos OS

El sistema para manejar la tienda **Tus Peluditos**: ventas, pedidos, productos, clientes, finanzas, cupones y publicidad.
Funciona en el computador y en el celular, y los datos se guardan solos en la nube, así que siempre ves lo mismo en todos lados.

## Dónde se usa

| | Link |
|---|---|
| **Web y celular** | https://dixgithub.github.io/Tus-Peluditos-OS/ |
| **Programa para Windows** | https://github.com/DIXGITHUB/Tus-Peluditos-OS/releases/latest (baja el archivo que termina en `-setup.exe`) |
| **App para Android (APK)** | https://github.com/DIXGITHUB/Tus-Peluditos-OS/releases/latest (baja `TusPeluditosOS.apk`) |

## Crear tu cuenta (una sola vez)

1. Abre la [web](https://dixgithub.github.io/Tus-Peluditos-OS/).
2. Toca **Crear cuenta**, escribe tu correo y una contraseña de 6 letras o más.
3. Te llega un correo de confirmación: ábrelo y toca el link.
4. Vuelve a la app y entra con **Iniciar sesión**. La primera vez se cargan solos tus productos, comisiones, garantías, costos fijos y el cupón YOGUI10.

Con ese mismo correo y contraseña entras en el celular (app Android o web) y en el programa de Windows. Todos usan los mismos datos en la nube: lo que cambias en uno aparece solo en los otros.

## Instalar en el celular

- **Android (APK, recomendado):** en el celular abre [Releases](https://github.com/DIXGITHUB/Tus-Peluditos-OS/releases/latest), baja `TusPeluditosOS.apk` y ábrelo. Si Android pregunta, permite *instalar apps desconocidas* para tu navegador. Para actualizar, baja el APK nuevo e instálalo encima: no se borra nada.
- **Android (sin APK, desde Chrome):** abre la web → menú ⋮ → **Instalar app** (o *Agregar a pantalla principal*).
- **iPhone (Safari):** abre la web → botón Compartir → **Agregar a inicio**.

Queda con su ícono como una app más. Sin internet se abre igual y muestra lo último que se guardó.

## Instalar en Windows

1. Baja el archivo `-setup.exe` desde [Releases](https://github.com/DIXGITHUB/Tus-Peluditos-OS/releases/latest) y ábrelo.
2. Si sale el cartel azul **"Windows protegió su PC"**, es normal (el programa no está firmado): toca **Más información** → **Ejecutar de todas formas**.
3. Sigue el instalador y abre *Tus Peluditos OS*.

## Más ayuda

- [GUIA.md](GUIA.md): cómo se usa cada parte.
- [DECISIONES.md](DECISIONES.md): lo que se decidió al construirla.

## Para desarrollo

```bash
npm install
npm run dev        # app en http://localhost:5173/Tus-Peluditos-OS/
npm test           # pruebas de los cálculos de dinero (Vitest)
npm run typecheck && npm run lint && npm run build
```

- **Web:** cada push a `main` la publica en GitHub Pages (`.github/workflows/pages.yml`).
- **Windows:** al subir una etiqueta `vX.Y.Z` se compila el instalador con Tauri y se publica en Releases (`.github/workflows/windows.yml`). Antes hay que subir la versión en `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
- **Android:** la misma app envuelta con Capacitor (`android/`, `capacitor.config.ts`). Al subir una etiqueta `vX.Y.Z` se compila el APK y se publica en Releases (`.github/workflows/android.yml`); también se puede lanzar a mano desde Actions. Local: `CAPACITOR=1 npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`. Al cambiar de versión, sube también `versionCode`/`versionName` en `android/app/build.gradle`.
- **Base de datos:** Supabase (Postgres). El esquema está en `supabase/migrations/`; todas las tablas tienen RLS (`user_id = auth.uid()`).
- **Pruebas extra:** `scripts/rls-test.mjs` comprueba que un usuario no ve datos de otro; `e2e/flujo.mjs` recorre la app en un navegador.
- `reference/` guarda el logo y la app anterior, de donde salieron las fórmulas.
