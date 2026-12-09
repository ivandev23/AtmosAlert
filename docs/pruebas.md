# Pruebas y errores

| Fecha | Caso | Resultado | Error o nota |
|---|---|---|---|
| 2026-12-09 | Mapa: zoom, desplazamiento, radar y viento activados juntos (escritorio) | OK | |
| 2026-12-09 | Mapa: clic en el radar muestra intensidad, dBZ, hora de la imagen y fuente | OK | 32 dBZ "Moderada" en la costa del Golfo |
| 2026-12-09 | Mapa: viento de /api/mapa/viento contra Open-Meteo directo en 3 puntos | OK | (30,-100), (36,-100), (40,-80): misma velocidad y dirección |
| 2026-12-09 | Mapa: área fuera de EE. UU. (Europa) | OK | Muestra "Sin cobertura de radar aquí" y botón para volver |
| 2026-12-09 | Mapa: backend apagado con la capa de viento activa | OK | Mensaje de error claro con botón Reintentar |
| 2026-12-09 | Mapa: vista de celular (390 px) | OK | Barra de capas con desplazamiento horizontal y leyenda compacta |
| 2026-12-09 | Mapa: radar contra weather.gov en 2 puntos | Pendiente | Revisión manual del equipo |
| 2026-12-09 | Mapa: partículas de viento con radar activo (escritorio) | OK | 60 FPS estables, peor cuadro 17 ms; un solo canvas |
| 2026-12-09 | Mapa: tarjeta del punto con radar y viento | OK | Se corrigió un bucle de render al desplazar el mapa para encajar la tarjeta |
| 2026-12-09 | Mapa: modo compacto (mapa de ~230 px de ancho) | OK | Capas solo con íconos, leyendas mini y línea de tiempo en una fila |
| 2026-12-09 | Mapa: lluvia satelital en Colombia | OK | Cambio automático de fuente; píxel rojo (255,7,7) leído como 7,5 mm/h, igual a la paleta oficial |
| 2026-12-09 | Mapa: pantalla completa y salida con Escape | OK | En el navegador de pruebas cayó al modo CSS; el mapa se redimensiona |
| 2026-12-09 | Mapa: celular (390 px) con hoja inferior al tocar un punto | OK | El punto sube para no quedar bajo la hoja |
| 2026-12-09 | Mapa: tooltips con mouse, teclado (Tab/Escape) y pulsación larga | OK | Se voltean si no caben en el mapa |
