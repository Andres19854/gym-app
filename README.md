# Gym · Mi entreno

App personal de gimnasio: rutinas, registro de series (peso, reps, RPE, tipos de serie, superseries), temporizador de descanso, sugerencia de progresión, récords, calculadora de discos y copias de seguridad. Funciona sin conexión y guarda los datos solo en el móvil.

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm test           # tests unitarios y de componentes
npm run e2e        # prueba de humo en navegador (viewport de móvil)
npm run build      # compila en dist/
```

## Publicar

1. Sube el repositorio a GitHub.
2. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada push a `main` compila, pasa los tests y publica en `https://<usuario>.github.io/<repositorio>/`.

## Instalar en el móvil

- **iPhone:** abre el enlace en Safari → botón Compartir → **Añadir a pantalla de inicio**.
- **Android:** abre el enlace en Chrome → menú ⋮ → **Instalar app**.

## Tus datos

Se guardan en el propio móvil (IndexedDB). Exporta una copia desde **Más → Copia de seguridad** de vez en cuando; la app te lo recuerda si pasan más de 30 días.
