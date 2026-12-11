# Traspaso: perfil y favoritos

Para que dos IA trabajen a la vez sin pisarse. Lee antes `AGENTS.md`, en la raíz. Este archivo es temporal:
se borra al integrar la rama `feature/perfil-favoritos`.

- Diseño aprobado: `docs/superpowers/specs/2026-12-10-perfil-favoritos-design.md`
- Plan con firmas, pruebas y textos exactos: `docs/superpowers/plans/2026-12-10-perfil-favoritos.md`

Si este archivo y el plan se contradicen, en qué construir manda el plan; en quién hace qué, este archivo.

## Reparto

| Tarea del plan | Quién | Estado | Necesita |
|---|---|---|---|
| 1. Regla de límites, actividades y unidad | Claude | Hecha | |
| 2. Esquema, migración y pruebas de integración | Claude | Hecha | |
| 3. API de perfil | Claude | Hecha | |
| 4. API de foto | Claude | **En curso** | |
| 5. API de favoritos | **Otra IA** | Libre para empezar | |
| 6. Mejor día de un favorito | **Otra IA** | Pendiente | 5 |
| 7. Base del frontend: sesión, unidades, avatar | Claude | Pendiente | |
| 8. Vista de perfil | Claude | Pendiente | 4 y 7 |
| 9. Vista de favoritos | Sin asignar | Pendiente | 5 y 7 |
| 10. Selector en "Mejor día" | Sin asignar | Pendiente | 6 y 9 |
| 11. Documentación y prueba final | Claude | Pendiente | Todas |

## Cómo no pisarse

Cada IA trabaja en su propia carpeta y rama. En la misma carpeta, el código a medias de una rompe la
compilación y las pruebas de la otra. La otra IA empieza así, desde la raíz del repositorio:

```bash
git worktree add ../AtmosAlert-favoritos -b feature/favoritos-api feature/perfil-favoritos
```

1. Toca solo los archivos de tu columna. Si necesitas uno de la otra, pídeselo al usuario.
2. Haz commits en tu rama. No hagas merge, rebase ni push: la integración la decide el usuario.
3. No crees migraciones. El esquema ya tiene todo lo necesario para las tareas 4, 5 y 6.
4. No detengas procesos ajenos. Para levantar la API usa otro puerto; el 5080 puede estar ocupado.
5. Al terminar, entrega lo que se pide en "Entrega".

| | Claude (tareas 4, 7 y 8) | Otra IA (tareas 5 y 6) |
|---|---|---|
| Domain | | `Services/ValidacionFavorito.cs`, `Entities/LugarFavorito.cs`, `Entities/LimiteFavorito.cs` |
| Application | `GestionarPerfil.cs`, `GestionarFoto.cs`, `IProcesadorImagen.cs`, `IFotoPerfilRepository.cs` | `GestionarFavoritos.cs`, `ILugarFavoritoRepository.cs` |
| Infrastructure | `Images/`, `FotoPerfilRepository.cs`, `DependencyInjection.cs`, `*.csproj` | `LugarFavoritoRepository.cs` |
| Api | `PerfilController.cs`, `PerfilContracts.cs` | `FavoritosController.cs`, `FavoritosContracts.cs`, `appsettings.json` |
| Pruebas | `ProcesadorImagenTests.cs`, `Integracion/FotoTests.cs` | `ValidacionFavoritoTests.cs`, `Integracion/FavoritosTests.cs`, `Integracion/MejorDiaFavoritoTests.cs` |
| Frontend | Todo, salvo `components/bestDay/` y `components/ui/Tooltip.tsx`, que tienen cambios de otra persona sin commit | Nada por ahora |

**Único archivo compartido:** `Program.cs`. Cada IA añade solo sus líneas `AddScoped`, junto a
`AddScoped<GestionarPerfil>()`. `ILugarFavoritoRepository` ya está registrado en `DependencyInjection.cs`.

`Integracion/ApiFixture.cs` lo usan las dos: se puede leer, pero no cambiar sin avisar.

## Qué ya existe y puedes usar

```csharp
Guid? User.UsuarioId()                                             // Api/Authentication; null => Unauthorized()
LimitesPorActividad.Para(Actividad) / TryParse(string?, out Actividad)
LimiteFavorito.De(Actividad, LimitesActividad)  /  limite.ALimites()
ConsultarMejorDia.EjecutarAsync(GeoPoint, Actividad, LimitesActividad, UnidadTemperatura, CancellationToken)
MejorDiaMapper.A(MejorDiaResultado)                                // misma respuesta que /api/mejor-dia
SolicitudClima.TryUnidad(string?, out UnidadTemperatura)  /  SolicitudClima.MensajeUnidad
ApiFixture: Anonimo(), UsuarioNuevoAsync(), ConBaseAsync(...)      // [Collection("api")]
```

El clima simulado de las pruebas da siete días iguales: 12–20 °C, 5 % de lluvia, viento de 20 km/h y UV 3.

## Qué falta en las tareas 5 y 6

El detalle y los nombres de las pruebas están en el plan. Lo que más fácilmente sale mal:

- **Favorito ajeno:** 404 en `GET`, `PUT`, `DELETE` y mejor día. Toda consulta filtra por `UsuarioId`.
- **Máximo de 10:** se comprueba dentro de una transacción que bloquea la fila del usuario con `FOR UPDATE`.
  Contar y luego insertar sin bloqueo falla con dos altas simultáneas.
- **`PUT`:** reemplaza el conjunto completo de actividades, incluidas las que se quitan.
- **Cuenta borrada con token válido:** 401, no un error 500 por la clave foránea.
- **Actividad que el favorito no tiene:** 400 en `actividad`.

## Punto exacto de la tarea 4

`cefed37` es el último commit de código. Claude está añadiendo SkiaSharp 4.159.0, el procesado de la imagen, el
repositorio y las rutas `/api/perfil/foto`. Nada de eso afecta a las tareas 5 y 6.

## Entrega

- `dotnet test backend/AtmosAlert.slnx` en verde, con el número de pruebas.
- Los commits de tu rama y cualquier cambio respecto al plan, con su motivo.
- Lo que no pudiste comprobar.
