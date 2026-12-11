# Uso de IA

| Fecha | Qué se pidió | Qué se cambió |
|---|---|---|
| 2026-12-08 | Cascarón inicial del proyecto (pedido a Claude) | Pendiente de revisión del equipo |
| 2026-12-09 | Registro e inicio de sesión con JWT (issue de auth): backend, pruebas y frontend (pedido a Claude) | Compilado y verificado: `dotnet test` (43/43), `npm run lint`, `npm run build`, migración `CrearUsuarios` generada y aplicada en Neon, endpoints auth probados por HTTP; docs actualizados |
| 2026-12-09 | Mapa con radar y viento, issue #2 (pedido a Claude) | Endpoint /api/mapa/viento (puerto, caso de uso, cliente Open-Meteo, caché), prueba de la cuadrícula y vista del mapa con React Leaflet. Pendiente de revisión del equipo |
| 2026-12-09 | Rediseño UX/UI del mapa, viento como partículas y tarjetas con el estilo de la app (pedido a Claude) | Paneles flotantes, línea de tiempo del radar, leyendas en degradado, motor de partículas en canvas y tarjeta del punto. Pendiente de revisión del equipo |
| 2026-12-09 | Lluvia mundial por satélite, pantalla completa, responsive en celular y tooltips (pedido a Claude) | Fuente NASA GPM IMERG, BotonTip, hoja inferior en celular y vista del mapa sin barra superior. Pendiente de revisión del equipo |
| 2026-12-09 | Suavizado del radar, mapa que da la vuelta al mundo, detector de ciclones y revisión de la issue (pedido a Claude) | Endpoint /api/mapa/ciclones (GDACS) con pruebas, viento con longitudes fuera de ±180 y capa de ciclones. Pendiente de revisión del equipo |
| 2026-12-11 | Mejor día: estado óptimo, tooltips con foto WebP diagonal, grados °C y recomendaciones por categoría (pedido a Claude y Antigravity) | `ConsultarMejorDia`/`MejorDiaController` (expone `temperaturaMin`, `temperaturaMax`, `limiteTemperaturaMin`, `limiteTemperaturaMax` y `°C`), `estadoDia.ts`, `DiaCard.tsx`, `Tooltip.tsx` sin bucle infinito y responsive celular/TV; `vitest` (21/21), `oxlint` (0), `build` y `dotnet test` (141/141) verificados |
