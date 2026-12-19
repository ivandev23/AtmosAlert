# Noticias del clima

La API hospeda el proceso de fondo de `AtmosAlert.Noticias`. Al arrancar y después cada hora
consulta los RSS en español. No hace falta iniciar otro servicio ni configurar una clave para RSS.
Si el medio no ofrece un resumen ni en el RSS ni en los metadatos del artículo, se omite la nota.
La caché reside en memoria por instancia. Durante el primer arranque puede estar vacía.
Si todas las fuentes fallan, se conserva el catálogo anterior sin mostrar noticias vencidas.

`GET /api/noticias?tema=eventos_extremos&limite=3` lee la caché. El Home también usa
`tema=el_nino` y omite el tema para mostrar las tres noticias más recientes. Se mantiene
el contrato de la página de noticias con `enlace`, `publicadaEn`, filtros y paginación.

## Configuración

Edita la sección `Noticias` en `backend/src/AtmosAlert.Api/appsettings.json` y reinicia la API.

- `Fuentes` contiene el identificador, el nombre y la URL de cada RSS. Usa fuentes en español.
- `Dominios` permite completar los metadatos de artículos HTTPS en esos hosts exactos. Incluye
  solo medios de confianza. Se descartan las redirecciones y las imágenes que no usan HTTPS.
- `ElNino` y `Eventos` contienen palabras o frases completas. `Lugar` restringe los resultados
  a una ubicación cuando tiene valor.
- `IntervaloMinutos` admite de 30 a 60 minutos. `Dias` determina la vigencia, por defecto 14.
- Para añadir GNews, configura `Noticias__UsarGNews=true` y proporciona `Noticias__GNewsKey`
  por entorno o `Noticias:GNewsKey` mediante user-secrets de la API. `Consulta` define la búsqueda.
  Revisa el plan contratado antes de habilitarlo. Cada instancia realiza una petición por ciclo.

El entorno `Testing` desactiva el proceso de fondo. Las pruebas usan fuentes simuladas.
