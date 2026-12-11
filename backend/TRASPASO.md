# Traspaso: perfil y favoritos

Para la IA que continúa este trabajo. Lee también `AGENTS.md`, en la raíz. Este archivo es temporal: se
borra al integrar la rama `feature/perfil-favoritos`.

- Diseño aprobado por el usuario: `docs/superpowers/specs/2026-12-10-perfil-favoritos-design.md`
- Plan con firmas, pruebas y textos exactos: `docs/superpowers/plans/2026-12-10-perfil-favoritos.md`

## Estado

Claude dejó de programar aquí: ninguna tarea está en curso y no queda código suyo sin commit. En la última
comprobación pasaban 165 pruebas de backend, 18 de frontend, el lint y el build. Nada se ha probado en el navegador.

| Tarea del plan | Estado | Necesita |
|---|---|---|
| 1. Regla de límites, actividades y unidad | Hecha (`1ad4047`) | |
| 2. Esquema, migración y pruebas de integración | Hecha (`dea64c2`) | |
| 3. API de perfil (`GET/PUT /api/perfil`) | Hecha (`cefed37`) | |
| 4. API de foto | **Pendiente** | |
| 5. API de favoritos | **Pendiente** | |
| 6. Mejor día de un favorito | **Pendiente** | 5 |
| 7. Base del frontend: sesión, unidades, avatar | **Pendiente** | |
| 8. Vista de perfil | **Pendiente** | 4 y 7 |
| 9. Vista de favoritos | **Pendiente** | 5 y 7 |
| 10. Selector en "Mejor día" | **Pendiente** | 6 y 9 |
| 11. Documentación y prueba final | **Pendiente** | Todas |

Orden recomendado: 5, 6, 4, 7, 8, 9, 10 y 11. Favoritos es lo que más valor aporta.

## Antes de empezar

1. **Aplica la migración `PerfilYFavoritos`** a tu base de desarrollo (comando en `README.md`). Sin ella
   fallan el registro y el inicio de sesión, porque la tabla `Usuarios` tiene columnas nuevas.
2. Docker debe estar encendido para `dotnet test`.
3. Hay cambios **sin commit de otra persona** en `frontend/src/components/bestDay/` (`DiaCard.tsx`,
   `DiaCard.test.tsx`, `ilustraciones.css`) y en `components/ui/Tooltip.tsx`. No los incluyas en tus commits
   ni los descartes. Las tareas 7 y 10 tocan esa zona: pregunta antes al usuario.

Si dos IA trabajan a la vez, cada una en su carpeta y rama, porque el código a medias rompe las pruebas de la otra:

```bash
git worktree add ../AtmosAlert-otra -b feature/nombre-de-la-tarea feature/perfil-favoritos
```

Reparto que no se pisa: una hace 5 y 6; la otra, 4 y 7. Solo comparten `Program.cs`, donde cada una añade
sus líneas `AddScoped`. Marca en la tabla la tarea que tomas.

## Qué ya existe y puedes usar

```csharp
Guid? User.UsuarioId()                                             // Api/Authentication; null => Unauthorized()
LimitesPorActividad.Para(Actividad) / TryParse(string?, out Actividad)
LimiteFavorito.De(Actividad, LimitesActividad)  /  limite.ALimites()
ConsultarMejorDia.EjecutarAsync(GeoPoint, Actividad, LimitesActividad, UnidadTemperatura, CancellationToken)
MejorDiaMapper.A(MejorDiaResultado)                                // misma respuesta que /api/mejor-dia
SolicitudClima.TryUnidad(string?, out UnidadTemperatura)  /  SolicitudClima.MensajeUnidad
GestionarPerfil, Perfil, EstadoPerfil, ResultadoPerfil             // FotoVersion es null hasta la tarea 4
AtmosAlertDbContext: LugaresFavoritos, LimitesFavorito, FotosPerfil
ApiFixture: Anonimo(), UsuarioNuevoAsync(), ConBaseAsync(...)      // pruebas, [Collection("api")]
```

`GET /api/actividades` ya devuelve las siete actividades con sus valores por defecto. El clima simulado de las
pruebas da siete días iguales: 12–20 °C, 5 % de lluvia, viento de 20 km/h y UV 3. El esquema está completo:
no hacen falta más migraciones.

## Lo que más fácilmente sale mal

**Favoritos (5 y 6)**
- Un favorito ajeno da 404 en `GET`, `PUT`, `DELETE` y mejor día. Toda consulta filtra por `UsuarioId`.
- El máximo de 10 se comprueba en una transacción que bloquea la fila del usuario con `FOR UPDATE`. Contar y
  luego insertar sin bloqueo falla con dos altas simultáneas.
- `PUT` reemplaza el conjunto completo de actividades, incluidas las que se quitan.
- Cuenta borrada con token válido: 401, no un 500 por la clave foránea.

**Foto (4)**
- Usa `SkiaSharp` y `SkiaSharp.NativeAssets.Linux.NoDependencies`, ambos 4.159.0. Ya están en la caché de
  NuGet de este equipo. En otro, la descarga puede tardar: no la cortes con un límite de tiempo corto.
- Reconoce JPG, PNG y WebP por sus primeros bytes, no por la extensión ni por el tipo que envía el cliente.
- Lee las dimensiones con `SKCodec` y rechaza más de 25 megapíxeles **antes** de decodificar.
- Exige `SKCodecResult.Success` al decodificar, para no aceptar imágenes truncadas.
- Aplica la orientación EXIF. Como el recorte es cuadrado, se puede girar después de recortar.
- Guarda con `INSERT ... ON CONFLICT`, para que dos subidas a la vez no choquen.
- `[RequestSizeLimit]` no actúa en `WebApplicationFactory`: comprueba con la API real qué ve el usuario al pasarse.

**Frontend (7 a 10)**
- Un 401 cierra la sesión. La contraseña actual incorrecta llega como 400 en `passwordActual`.
- La foto necesita el token: se descarga con `fetch` y se muestra como URL de objeto.
- En °F, convierte a °C solo los campos que la persona modifica; si no, los límites cambian al guardar sin tocar nada.
- `npm test` no revisa tipos: ejecuta también `npm run build`.

## Reglas decididas con el usuario

- Un día que supera cualquier límite llega como máximo a "Con precaución", también con límites genéricos. Ya está
  activo en la página pública, así que "Conviene" sale menos que antes.
- Límites propios de cada favorito y todo en PostgreSQL, foto incluida.
- Push, PR y merge solo si el usuario lo pide.

## Cuándo está terminado

Cada tarea: prueba que falla, código, suite completa en verde y un commit propio. Al final, recorrer los criterios
de aceptación en el navegador con dos cuentas de prueba, en escritorio y móvil, y decir qué no se pudo comprobar.
