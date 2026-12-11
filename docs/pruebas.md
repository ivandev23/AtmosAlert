# Pruebas y errores

| Fecha | Caso | Resultado | Error o nota |
|---|---|---|---|
| 2026-12-09 | Registro exitoso, email duplicado, registro inválido, login correcto, login incorrecto, hash distinto de la contraseña, JWT válido, usuario actual (xUnit, `AuthTests`) | Superado (43/43) | `dotnet test AtmosAlert.slnx`: 43 superadas, 0 errores, 0 omitidas |
| 2026-12-09 | Lint y compilación del frontend (`oxlint`, `tsc -b`, `vite build`) | Superado | 0 advertencias y 0 errores en `npm run lint` y `npm run build` |
| 2026-12-09 | Migración `CrearUsuarios` y endpoints `/api/auth/registro`, `/login`, `/yo` contra Neon | Superado (HTTP) | Migración aplicada en Neon; 201, 409, 401 (clave mala/email inexistente), 200 con JWT y hash verificado |
| 2026-12-09 | Mapa: zoom, desplazamiento, radar y viento activados juntos (escritorio) | OK | |
| 2026-12-09 | Mapa: clic en el radar muestra intensidad, dBZ, hora de la imagen y fuente | OK | 32 dBZ "Moderada" en la costa del Golfo |
| 2026-12-09 | Mapa: viento de /api/mapa/viento contra Open-Meteo directo en 3 puntos | OK | (30,-100), (36,-100), (40,-80): misma velocidad y dirección |
| 2026-12-09 | Mapa: área fuera de EE. UU. (Europa) | OK | Muestra "Sin cobertura de radar aquí" y botón para volver |
| 2026-12-09 | Mapa: backend apagado con la capa de viento activa | OK | Mensaje de error claro con botón Reintentar |
| 2026-12-09 | Mapa: vista de celular (390 px) | OK | Barra de capas con desplazamiento horizontal y leyenda compacta |
| 2026-12-09 | Mapa: radar contra weather.gov en 2 puntos | OK | Mismo punto en nowCOAST y en opengeo.ncep.noaa.gov (servidor de radar.weather.gov): (34.6,-84.6) 27 dBZ vs. verde 25-30 dBZ; (30.0,-86.8) 29 dBZ vs. verde oscuro ~30 dBZ |
| 2026-12-09 | Mapa: partículas de viento con radar activo (escritorio) | OK | 60 FPS estables, peor cuadro 17 ms; un solo canvas |
| 2026-12-09 | Mapa: tarjeta del punto con radar y viento | OK | Se corrigió un bucle de render al desplazar el mapa para encajar la tarjeta |
| 2026-12-09 | Mapa: modo compacto (mapa de ~230 px de ancho) | OK | Capas solo con íconos, leyendas mini y línea de tiempo en una fila |
| 2026-12-09 | Mapa: lluvia satelital en Colombia | OK | Cambio automático de fuente; píxel rojo (255,7,7) leído como 7,5 mm/h, igual a la paleta oficial |
| 2026-12-09 | Mapa: pantalla completa y salida con Escape | OK | En el navegador de pruebas cayó al modo CSS; el mapa se redimensiona |
| 2026-12-09 | Mapa: celular (390 px) con hoja inferior al tocar un punto | OK | El punto sube para no quedar bajo la hoja |
| 2026-12-09 | Mapa: tooltips con mouse, teclado (Tab/Escape) y pulsación larga | OK | Se voltean si no caben en el mapa |
| 2026-12-09 | Mapa: vuelta al mundo (Asia al oeste de EE. UU.) con viento | OK | El viento cruza el antimeridiano (lon > 180) sin cortes |
| 2026-12-09 | Mapa: suavizado de lluvia según el zoom | OK | Radar a zoom 7 y satélite sin cuadros visibles |
| 2026-12-09 | Mapa: detector de ciclones con fecha simulada 2026-10-20 | OK | Champi, tifón cat. 5 (287 km/h, JTWC): aviso, trayectoria, pronóstico y tarjeta |
| 2026-12-09 | Mapa: ciclones hoy | OK | GDACS sin ciclones activos: se muestra "Sin ciclones tropicales activos" |
| 2026-12-09 | Mapa: lluvia satelital en Colombia/Ecuador a zoom 2, 5, 8 y 11 | OK | Misma paleta que el radar, bordes nítidos, sin cuadros ni uniones entre mosaicos; zoom 11 dibuja en ~0,8 s |
| 2026-12-11 | Mejor día: indicador óptimo, estados (`lluvia`, `calor`, `frio`, `soleado`), tooltip anclado por categoría y límite `Top`/`Bottom` sin bucle (`DiaCard`, `estadoDia`) | Superado (21/21 Vitest, 141/141 xUnit) | `npm run lint` (0 errores/advertencias), `npm test` (21/21), `npm run build` y `dotnet test` (141/141) superados; probado en vivo contra API y frontend |
| 2026-12-11 | Perfil, foto, favoritos y selector en Mejor día (backend xUnit + integración Testcontainers) | Superado (217/217) | `dotnet test backend/AtmosAlert.slnx`: 217 superadas, 0 errores, 0 omitidas (incluye `ValidacionFavoritoTests`, `FavoritosTests`, `MejorDiaFavoritoTests`, `ProcesadorImagenTests`, `FotoTests`, `PerfilTests` y `EsquemaTests`) |
| 2026-12-11 | Perfil, foto, favoritos y selector en Mejor día (frontend `oxlint`, Vitest, `tsc -b` + `vite build`) | Superado (55/55) | `npm run lint` (0 errores/advertencias), `npm test` (55/55 en 18 archivos) y `npm run build` superados |
