# Perfil y lugares favoritos: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cada usuario gestione su perfil, su foto y sus favoritos, y que "Mejor día" use los límites de cada favorito.

**Architecture:** Se sigue la arquitectura hexagonal actual: reglas en Domain, casos de uso y puertos en Application, EF Core y SkiaSharp en Infrastructure, controladores delgados en Api. El frontend añade dos vistas a `AppShell` y lee la unidad y la foto desde el contexto de sesión.

**Tech Stack:** .NET 10, EF Core 10 + Npgsql, SkiaSharp, xUnit, Testcontainers; React 19, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-perfil-favoritos-design.md`

## Global Constraints

- Un día que supera cualquier límite llega como máximo a `ConPrecaucion`, también con límites genéricos.
- Temperaturas guardadas y enviadas siempre en °C; solo se convierten al mostrar y al editar.
- El usuario sale del `sub` del token. Un favorito ajeno responde 404, igual que uno inexistente.
- Un 401 solo significa sesión inválida: el frontend cierra la sesión al recibirlo.
- Máximo de favoritos: `Favoritos:MaximoPorUsuario`, por defecto 10.
- Nombre de perfil hasta 60 caracteres; nombre de favorito de 1 a 80.
- Lluvia 0–100 %, viento 0–150 km/h, temperatura −40–55 °C con mínima < máxima, UV 0–15.
- Foto: JPG, PNG o WebP, 2 MB (2 097 152 bytes), 25 megapíxeles; se guarda WebP de 256×256.
- Textos de la interfaz y errores en español, con `ValidationProblemDetails` por campo.
- Dependencias nuevas permitidas: SkiaSharp (con sus binarios de Linux), `Microsoft.AspNetCore.Mvc.Testing` y `Testcontainers.PostgreSql`. Ninguna en el frontend.

## Review Focus

1. Abrir y guardar un favorito en °F sin tocar nada: los límites en °C no deben variar (Tarea 9).
2. Doble clic en "Guardar" al crear un favorito: debe crearse uno solo (Tarea 9).
3. Favorito borrado en otra pestaña: mensaje claro y lista actualizada, sin pantalla rota (Tareas 9 y 10).
4. Guardar el mismo correo con mayúsculas o espacios: no es un cambio y no pide contraseña (Tareas 3 y 8).
5. Foto vertical de móvil con orientación EXIF enviada directa a la API: no debe quedar girada (Tarea 4).

## Mapa de archivos

Rutas de backend relativas a `backend/src/AtmosAlert.*`.

| Archivo | Responsabilidad |
|---|---|
| `Domain/ValueObjects/UnidadTemperatura.cs` | Enum `C`, `F` y conversión |
| `Domain/Entities/LimiteFavorito.cs`, `FotoPerfil.cs` | Entidades nuevas |
| `Domain/Services/ValidacionFavorito.cs` | Reglas de nombre, coordenadas y umbrales |
| `Application/Ports/IFotoPerfilRepository.cs`, `IProcesadorImagen.cs` | Puertos nuevos |
| `Application/UseCases/GestionarPerfil.cs`, `GestionarFoto.cs`, `GestionarFavoritos.cs` | Casos de uso |
| `Infrastructure/Persistence/FotoPerfilRepository.cs`, `Infrastructure/Images/ProcesadorImagenSkia.cs` | Adaptadores |
| `Api/Controllers/PerfilController.cs`, `FavoritosController.cs`, `ActividadesController.cs` | HTTP |
| `Api/Mapping/MejorDiaMapper.cs` | Respuesta común de ambos "mejor día" |
| `frontend/src/lib/temperatura.ts`, `iniciales.ts`, `recorte.ts` | Funciones puras |
| `frontend/src/services/perfilService.ts`, `favoritosService.ts` | Llamadas a la API |
| `frontend/src/components/ui/Avatar.tsx`, `Dialogo.tsx` | Componentes comunes |
| `frontend/src/components/perfil/`, `frontend/src/components/favoritos/` | Vistas nuevas y sus estilos |

---

### Tarea 0: Punto de partida

- [ ] **Paso 1:** Con el visto bueno del usuario, cerrar en un commit los cambios pendientes de `feature/badges-ilustraciones`. Si otra sesión los sigue editando, esperar a que termine.
- [ ] **Paso 2:** `dotnet test backend/AtmosAlert.slnx` y, en `frontend/`, `npm run lint && npm test && npm run build`. Todo debe pasar; si algo falla, avisar antes de seguir.
- [ ] **Paso 3:** Crear `feature/perfil-favoritos` desde ahí y hacer commit del diseño y de este plan.

### Tarea 1: Regla de límites, actividades y unidad

**Files:** Modify `Domain/Services/MotorPuntaje.cs`, `Domain/ValueObjects/Actividad.cs`, `Application/UseCases/ConsultarMejorDia.cs`, `Api/Controllers/MejorDiaController.cs`, `Api/Validation/SolicitudClima.cs`. Create `UnidadTemperatura.cs`, `MejorDiaMapper.cs`, `ActividadesController.cs`. Test `MotorPuntajeTests.cs`, `MejorDiaTests.cs`.

**Produces:**

```csharp
public enum UnidadTemperatura { C, F }
public static class ConversionTemperatura { public static double Desde(double celsius, UnidadTemperatura u); }

// ResultadoPuntaje añade al final: bool CumpleLimites
ResultadoPuntaje MotorPuntaje.Calcular(DatosDia dia, LimitesActividad l, UnidadTemperatura unidad = UnidadTemperatura.C);
Recomendacion MotorPuntaje.Clasificar(int puntaje, bool hayAlertaVigente, bool cumpleLimites);

// ConsultarMejorDia: la firma actual se conserva y delega en esta
Task<MejorDiaResultado> EjecutarAsync(GeoPoint punto, Actividad actividad, LimitesActividad limites,
    UnidadTemperatura unidad, CancellationToken ct);

object MejorDiaMapper.A(MejorDiaResultado r);
bool SolicitudClima.TryUnidad(string? texto, out UnidadTemperatura unidad); // null => C; acepta c y f
```

`GET /api/actividades` → `[{ actividad, lluviaMaximaPct, vientoMaximoKmh, temperaturaMinimaC, temperaturaMaximaC, uvMaximo }]`.

- [ ] **Paso 1: Pruebas que fallan.** Reemplazar la teoría de `Clasificar` por:

```csharp
[InlineData(100, false, true, Recomendacion.Conviene)]
[InlineData(95, false, false, Recomendacion.ConPrecaucion)]
[InlineData(100, false, false, Recomendacion.ConPrecaucion)] // exceso mínimo que se redondea a 100
[InlineData(50, false, false, Recomendacion.ConPrecaucion)]
[InlineData(49, false, false, Recomendacion.NoConviene)]
[InlineData(100, true, true, Recomendacion.NoConviene)]
```

Y añadir:
  - `Superar_un_solo_limite_no_cumple`: con `Limites` (30, 25, 8, 24, 6), los días `(31,12,20,10,3)`, `(10,7,20,10,3)`, `(10,12,25,10,3)`, `(10,12,20,26,3)` y `(10,12,20,10,7)` dan `CumpleLimites == false`; `(30,8,24,25,6)` da `true`.
  - `Motivo_en_fahrenheit`: máxima 29 °C con límite 24 °C contiene `"84.2 °F"` y `"75.2 °F"`.
  - `Actividades_nuevas_tienen_valores_por_defecto`: Ciclismo `(25,25,8,28,7)`, Playa `(15,25,22,34,9)`, Senderismo `(25,30,5,26,7)`.
  - En `MejorDiaTests`, `Mejor_fecha_prefiere_el_dia_que_cumple_todo`: el primer día tiene viento 25.01 con límite 25 (puntaje 100) y el segundo cumple; `MejorFecha` es el segundo. `FakeWeather` pasa a aceptar la lista de días.
- [ ] **Paso 2:** `dotnet test backend/AtmosAlert.slnx --filter "MotorPuntaje|MejorDia"` falla al compilar.
- [ ] **Paso 3: Implementar.** `CumpleLimites` compara los valores con los límites directamente, no el puntaje. Orden de `MejorFecha`: `CumpleLimites` descendente, `Puntaje` descendente, `Fecha`. El mensaje de actividad inválida enumera las siete. `/api/mejor-dia` acepta `unidad`; un valor desconocido da 400.
- [ ] **Paso 4:** La misma orden pasa. Commit: `feat(mejor-dia): un límite superado impide recomendar el día`.

### Tarea 2: Esquema, migración y base de pruebas de integración

**Files:** Modify `Usuario.cs`, `LugarFavorito.cs`, `AtmosAlertDbContext.cs`, `AtmosAlert.Tests.csproj`. Create `LimiteFavorito.cs`, `FotoPerfil.cs`, una configuración EF por entidad, la migración `PerfilYFavoritos` y `backend/tests/AtmosAlert.Tests/Integracion/{ApiFixture,EsquemaTests}.cs`.

**Produces:**

```csharp
// Usuario:       string? Nombre; UnidadTemperatura UnidadTemperatura (por defecto C); const int NombreMaximo = 60
// LugarFavorito: DateTimeOffset CreadoEn; List<LimiteFavorito> Limites; const int NombreMaximo = 80
public class LimiteFavorito
{
    public Guid LugarFavoritoId { get; set; }
    public Actividad Actividad { get; set; }
    // double LluviaMaximaPct, VientoMaximoKmh, TemperaturaMinimaC, TemperaturaMaximaC, UvMaximo
    public LimitesActividad ALimites();
}
public class FotoPerfil { public Guid UsuarioId; public required byte[] Contenido; public DateTimeOffset ActualizadaEn; } // propiedades

public sealed class ApiFixture : IAsyncLifetime // compartido con [Collection("api")]
{
    public HttpClient Anonimo();
    public Task<HttpClient> UsuarioNuevoAsync(); // registra, inicia sesión y pone el Bearer
    public IServiceProvider Servicios { get; }
}
```

- [ ] **Paso 1:** `ApiFixture` arranca `postgres:17` con Testcontainers, configura `ConnectionStrings:Default` y una `Jwt:Key` generada al azar, aplica `MigrateAsync` y sustituye `IWeatherProvider`, `IAlertProvider` e `IObservationProvider` por versiones falsas. Ninguna prueba sale a internet.
- [ ] **Paso 2: Pruebas que fallan** en `EsquemaTests`: `Borrar_usuario_elimina_foto_favoritos_y_limites`, `La_base_rechaza_dos_limites_de_la_misma_actividad`, `Usuario_nuevo_usa_celsius`.
- [ ] **Paso 3:** Implementar entidades y configuraciones. Enums como texto; cascadas usuario → foto, usuario → favoritos, favorito → límites; índice en `LugaresFavoritos.UsuarioId`; clave (`LugarFavoritoId`, `Actividad`).
- [ ] **Paso 4:** Desde `backend/`: `dotnet ef migrations add PerfilYFavoritos -p src/AtmosAlert.Infrastructure -s src/AtmosAlert.Api -o Persistence/Migrations`. Revisar que no toca `PerfilesActividad` ni `Consultas` y que las filas existentes de `Usuarios` reciben `C`.
- [ ] **Paso 5:** `dotnet test backend/AtmosAlert.slnx` pasa con Docker encendido. Commit: `feat(datos): esquema de perfil, fotos y límites por favorito`.

### Tarea 3: API de perfil

**Files:** Create `GestionarPerfil.cs`, `PerfilController.cs`, `Api/Contracts/PerfilContracts.cs`, `Api/Authentication/UsuarioClaims.cs`. Modify `IUsuarioRepository.cs`, `UsuarioRepository.cs`, `AuthController.cs`, `Program.cs`. Test `Integracion/PerfilTests.cs`.

**Produces:**

```csharp
public static Guid? UsuarioId(this ClaimsPrincipal user); // también lo usa AuthController.Yo
Task<bool> IUsuarioRepository.ActualizarAsync(Usuario usuario, CancellationToken ct); // false: correo en uso
public sealed record Perfil(Guid Id, string Email, DateTimeOffset CreadoEn, string? Nombre, string UnidadTemperatura, string? FotoVersion);
public sealed record ActualizarPerfilRequest(string? Nombre, string? Email, string? UnidadTemperatura, string? PasswordActual); // ToString sin datos
```

`UnidadTemperatura` viaja como `"C"` o `"F"`. `FotoVersion` es nula hasta la Tarea 4.

- [ ] **Paso 1: Pruebas que fallan:**
  - `Sin_token_responde_401` (`GET` y `PUT`).
  - `Guardar_nombre_y_unidad_persiste`: el `GET` posterior devuelve `"Ana"` y `"F"`.
  - `Nombre_vacio_se_guarda_como_nulo`; `Nombre_de_61_caracteres_da_400_en_nombre`; `Unidad_desconocida_da_400`.
  - `Cambiar_correo_sin_password_da_400_en_passwordActual`; igual con una incorrecta, y nunca 401.
  - `Cambiar_correo_permite_entrar_con_el_nuevo_y_no_con_el_anterior`, y el token anterior sigue valiendo.
  - `Correo_de_otra_cuenta_da_409`.
  - `Mismo_correo_en_mayusculas_y_con_espacios_no_pide_password`.
- [ ] **Paso 2:** Comprobar que fallan, implementar y comprobar que pasan. La comparación de correos usa `Usuario.NormalizarEmail`. Cuenta borrada con token válido: 401.
- [ ] **Paso 3:** Commit: `feat(perfil): consulta y edición de datos`.

### Tarea 4: API de foto

**Files:** Create `IProcesadorImagen.cs`, `ProcesadorImagenSkia.cs`, `IFotoPerfilRepository.cs`, `FotoPerfilRepository.cs`, `GestionarFoto.cs`. Modify `PerfilController.cs`, `GestionarPerfil.cs`, `DependencyInjection.cs`, `AtmosAlert.Infrastructure.csproj`. Test `ProcesadorImagenTests.cs`, `Integracion/FotoTests.cs`.

**Produces:**

```csharp
public enum EstadoImagen { Ok, FormatoNoPermitido, DemasiadosPixeles, Ilegible }
public sealed record ResultadoImagen(EstadoImagen Estado, byte[]? WebP = null);
public interface IProcesadorImagen { ResultadoImagen Procesar(byte[] datos); }

public interface IFotoPerfilRepository
{
    Task<FotoPerfil?> ObtenerAsync(Guid usuarioId, CancellationToken ct);
    Task<DateTimeOffset?> ObtenerVersionAsync(Guid usuarioId, CancellationToken ct); // sin cargar la imagen
    Task GuardarAsync(FotoPerfil foto, CancellationToken ct);                        // INSERT ... ON CONFLICT
    Task EliminarAsync(Guid usuarioId, CancellationToken ct);
}
```

`FotoVersion` es `ActualizadaEn` en milisegundos Unix. `POST` devuelve 200 con el `Perfil`.

- [ ] **Paso 1: Pruebas unitarias que fallan**, con imágenes generadas en la propia prueba: JPG, PNG y WebP de 400×200 dan WebP de 256×256 recortado al centro; PNG con nombre `.jpg` se acepta; GIF y texto dan `FormatoNoPermitido`; cabecera PNG truncada da `Ilegible`; 6000×5000 da `DemasiadosPixeles`; un JPG con orientación EXIF 6 sale derecho; la salida no contiene EXIF.
- [ ] **Paso 2: Pruebas de integración que fallan:** subir, ver (`image/webp`), reemplazar (cambia `fotoVersion`) y eliminar (`GET` da 404); `DELETE` sin foto da 204; 2 097 153 bytes da 400 en `foto` con `"La foto no puede superar 2 MB."`; formato inválido da 400 con `"Usa una imagen JPG, PNG o WebP."`; petición sin archivo da 400; sin token, 401.
- [ ] **Paso 3: Implementar.** `SKCodec` lee formato, dimensiones y orientación antes de decodificar. La acción lleva `[RequestSizeLimit(3 * 1024 * 1024)]` y comprueba los 2 MB exactos sobre el archivo. El `GET` responde con `Cache-Control: private, no-store`.
- [ ] **Paso 4:** Todo pasa. Commit: `feat(perfil): foto con recorte y validación`.

### Tarea 5: API de favoritos

**Files:** Create `ValidacionFavorito.cs`, `GestionarFavoritos.cs`, `FavoritosController.cs`, `Api/Contracts/FavoritosContracts.cs`. Modify `ILugarFavoritoRepository.cs`, `LugarFavoritoRepository.cs`, `appsettings.json`, `Program.cs`. Test `ValidacionFavoritoTests.cs`, `Integracion/FavoritosTests.cs`.

**Produces:**

```csharp
public enum ResultadoAlta { Creado, MaximoAlcanzado, UsuarioInexistente }
public interface ILugarFavoritoRepository
{
    Task<IReadOnlyList<LugarFavorito>> ListarAsync(Guid usuarioId, CancellationToken ct); // con límites, por CreadoEn
    Task<LugarFavorito?> ObtenerAsync(Guid usuarioId, Guid id, CancellationToken ct);
    Task<ResultadoAlta> AgregarAsync(LugarFavorito lugar, int maximo, CancellationToken ct);
    Task<bool> ActualizarAsync(LugarFavorito lugar, CancellationToken ct); // filtra por UsuarioId; false si no existe
    Task<bool> EliminarAsync(Guid usuarioId, Guid id, CancellationToken ct);
}
public sealed record LimiteRequest(string? Actividad, double? LluviaMaximaPct, double? VientoMaximoKmh,
    double? TemperaturaMinimaC, double? TemperaturaMaximaC, double? UvMaximo);
public sealed record FavoritoRequest(string? Nombre, double? Latitud, double? Longitud, List<LimiteRequest>? Actividades);
```

Favorito en JSON: `{ id, nombre, latitud, longitud, actividades: [LimiteRequest] }`. Lista: `{ maximo, favoritos }`.
Claves de error: `nombre`, `latitud`, `longitud`, `actividades` y `actividades[0].temperaturaMinimaC`.

- [ ] **Paso 1: Pruebas unitarias que fallan** para cada rango de Global Constraints en sus dos extremos válidos y justo fuera, mínima igual a máxima, sin actividades, actividad repetida, actividad desconocida y umbral ausente.
- [ ] **Paso 2: Pruebas de integración que fallan:**
  - `Crear_ver_editar_y_borrar`: el `PUT` quita una actividad, añade otra y el `GET` refleja el conjunto exacto.
  - `Favorito_ajeno_da_404_en_get_put_y_delete`, y sigue intacto para su dueño.
  - `La_lista_solo_trae_los_propios`.
  - `El_undecimo_da_409` con `"Llegaste al máximo de 10 lugares favoritos."`; tras borrar uno se puede crear otro.
  - `Altas_simultaneas_no_superan_el_maximo`: con 9 guardados, 5 `POST` en paralelo dan un 201 y cuatro 409.
  - `Sin_token_responde_401` en las cinco operaciones.
- [ ] **Paso 3: Implementar.** `AgregarAsync` abre una transacción y bloquea la fila del usuario antes de contar:

```sql
SELECT * FROM "Usuarios" WHERE "Id" = {usuarioId} FOR UPDATE
```

- [ ] **Paso 4:** Todo pasa. Commit: `feat(favoritos): CRUD con límites por actividad`.

### Tarea 6: Mejor día de un favorito

**Files:** Modify `FavoritosController.cs`, `GestionarFavoritos.cs`. Test `Integracion/MejorDiaFavoritoTests.cs`.

**Consumes:** `ConsultarMejorDia.EjecutarAsync` con límites, `MejorDiaMapper.A`, `SolicitudClima.TryUnidad`, `ObtenerAsync`.

- [ ] **Paso 1: Pruebas que fallan** para `GET /api/favoritos/{id}/mejor-dia?actividad=correr&unidad=c`:
  - `Usa_los_limites_guardados`: clima simulado con viento 20; con viento máximo 10 todos los días son `con_precaucion`, y tras un `PUT` a 30 son `conviene`.
  - Favorito ajeno, 404. Actividad que el favorito no tiene, 400 en `actividad`. Sin token, 401. `unidad=f` devuelve el motivo en °F.
- [ ] **Paso 2:** Implementar, comprobar que pasan y commit: `feat(favoritos): mejor día con límites propios`.

### Tarea 7: Base del frontend: sesión, unidades y avatar

**Files:** Create `lib/temperatura.ts`, `lib/iniciales.ts`, `services/perfilService.ts`, `hooks/useUnidad.ts`, `hooks/useFotoPerfil.ts`, `components/ui/Avatar.tsx`. Modify `types/index.ts`, `services/{http,api,sesion}.ts`, `context/{AuthProvider.tsx,authContext.ts}`, `hooks/useDatos.ts`, `lib/cities.ts`, `Hero.tsx`, `TemperatureChart.tsx`, `AppShell.tsx`, `Home.tsx`, y `DiaCard.tsx` si ya muestra temperaturas. Test: un `*.test.ts(x)` junto a cada pieza nueva.

**Produces:**

```ts
type Unidad = 'C' | 'F'
interface Usuario { id: string; email: string; creadoEn: string; nombre?: string | null; unidadTemperatura?: Unidad; fotoVersion?: string | null }
aUnidad(celsius: number, u: Unidad): number
aCelsius(valor: number, u: Unidad): number
iniciales(nombre: string | null | undefined, email: string): string
useUnidad(): Unidad                            // 'C' sin sesión
useFotoPerfil(version?: string | null): string | null   // URL de objeto; la revoca al cambiar o desmontar
<Avatar usuario={Usuario} tamano={number} />
AuthContextValue.actualizarUsuario(u: Usuario): void    // contexto y copia guardada
ApiError.campos: Record<string, string[]>               // vacío si no hay
request(): acepta FormData como body; requestBlob(path: string, signal?: AbortSignal): Promise<Blob>
useMejorDia(u: Ubicacion, actividad: ActividadId, opciones: { unidad: Unidad; favoritoId?: string })
perfilService: obtenerPerfil(signal?), guardarPerfil(datos), subirFoto(blob: Blob), eliminarFoto()
```

- [ ] **Paso 1: Pruebas que fallan:** `iniciales('Ana María Ruiz', …) === 'AR'`, `iniciales('ana', …) === 'A'`, `iniciales(null, 'pepe@x.co') === 'P'`, `iniciales('  ', 'pepe@x.co') === 'P'`; `aUnidad(0,'F') === 32`; `aCelsius(aUnidad(23.5,'F'),'F')` cercano a 23.5; `Avatar` muestra iniciales sin foto y si la descarga falla; `actualizarUsuario` conserva el almacén original (local o de sesión); `request` con `FormData` no fija `Content-Type`.
- [ ] **Paso 2: Implementar.** `AuthProvider` llama a `obtenerPerfil` cada vez que cambia el token, en lugar de `yo`. `ActividadId` y `ACTIVIDADES` pasan a siete. La unidad forma parte de la clave de `useMejorDia`.
- [ ] **Paso 3:** `npm run lint && npm test && npm run build` pasa. Commit: `feat(frontend): unidades, avatar y datos de perfil en la sesión`.

### Tarea 8: Vista de perfil

**Files:** Create `components/perfil/{VistaPerfil,FormularioPerfil,GestorFoto}.tsx`, `perfil.css`, `lib/recorte.ts`. Modify `AppShell.tsx`. Test `FormularioPerfil.test.tsx`, `GestorFoto.test.tsx`, `recorte.test.ts`.

**Produces:**

```ts
validarArchivo(f: File): string | null   // mensaje de error o null
recorteInicial(ancho: number, alto: number): { x: number; y: number; lado: number }
recortarA256(imagen: ImageBitmap, r: { x: number; y: number; lado: number }): Promise<Blob>
```

- [ ] **Paso 1: Pruebas que fallan:**
  - Archivo GIF y archivo de más de 2 MB: muestran los mensajes de la Tarea 4 y no llaman a la API.
  - `recorteInicial(400, 200)` es `{ x: 100, y: 0, lado: 200 }`.
  - La contraseña actual solo aparece si el correo cambia; `' ANA@correo.com '` frente a `ana@correo.com` no cuenta como cambio.
  - Guardar con éxito muestra `"Cambios guardados."` con `role="status"` y llama a `actualizarUsuario`.
  - Los errores de `campos` y el 409 del correo aparecen junto a su campo, sin borrar lo escrito.
  - "Eliminar foto" solo existe cuando hay foto.
- [ ] **Paso 2: Implementar.** El encuadre se hace arrastrando y con un control de zoom, también con teclado. El botón Perfil de la barra lateral abre la vista con `aria-current`. Se reutilizan las clases `field`, `btn` y `card`.
- [ ] **Paso 3:** Lint, pruebas y build pasan. Commit: `feat(frontend): vista de perfil con foto`.

### Tarea 9: Vista de favoritos

**Files:** Create `services/favoritosService.ts`, `components/ui/Dialogo.tsx`, `components/favoritos/{VistaFavoritos,TarjetaFavorito,FormularioFavorito,EditorLimites}.tsx`, `favoritos.css`. Modify `AppShell.tsx`, `types/index.ts`. Test uno por componente.

**Produces:**

```ts
interface LimiteActividad { actividad: ActividadId; lluviaMaximaPct: number; vientoMaximoKmh: number; temperaturaMinimaC: number; temperaturaMaximaC: number; uvMaximo: number }
interface Favorito { id: string; nombre: string; latitud: number; longitud: number; actividades: LimiteActividad[] }
favoritosService: listarFavoritos(signal?): Promise<{ maximo: number; favoritos: Favorito[] }>, crearFavorito(datos), editarFavorito(id, datos), borrarFavorito(id), getActividades(signal?)
<VistaFavoritos onVerMejorDia={(f: Favorito) => void} />
<EditorLimites valor={LimiteActividad[]} porDefecto={LimiteActividad[]} unidad={Unidad} errores={Record<string, string[]>} onCambio={(v: LimiteActividad[]) => void} />
```

- [ ] **Paso 1: Pruebas que fallan:**
  - Lista vacía con invitación a agregar; contador `"3 de 10"`; con 10, "Agregar" desactivado y el motivo visible.
  - Si falla el clima de una tarjeta, las demás muestran el suyo.
  - Marcar una actividad carga sus valores por defecto; "Restablecer valores" los recupera.
  - Abrir y guardar en °F sin cambios envía los mismos °C exactos.
  - Dos clics seguidos en "Guardar" hacen una sola petición.
  - El diálogo de borrado nombra el lugar, enfoca "Cancelar", se cierra con Escape y solo borra al confirmar.
  - Un 404 al editar o borrar muestra `"Este lugar ya no existe."` y recarga la lista.
- [ ] **Paso 2: Implementar.** `EditorLimites` solo convierte a °C los campos que el usuario modifica. `Dialogo` usa el elemento `<dialog>`; en las pruebas se simulan `showModal` y `close`, que jsdom puede no incluir. El alta reutiliza `BuscadorLugares` y `useGeolocalizacion`.
- [ ] **Paso 3:** Lint, pruebas y build pasan. Commit: `feat(frontend): gestión de lugares favoritos`.

### Tarea 10: Selector en "Mejor día"

**Files:** Create `components/bestDay/SelectorLugar.tsx`. Modify `BestDay.tsx`, `AppShell.tsx`. Test `SelectorLugar.test.tsx`, `BestDay.test.tsx`.

**Consumes:** `useMejorDia` con `favoritoId`, `listarFavoritos`, `onVerMejorDia`.
**Produces:** `BestDay` acepta `actividades?: ActividadId[]` (por defecto, las siete).

- [ ] **Paso 1: Pruebas que fallan:** "Lugar actual" es la opción inicial; al elegir un favorito solo se ven sus actividades y se pide su ruta; si la actividad activa no existe en él se elige la primera; "Ver mejor día" abre la vista con ese favorito; si fue borrado, se avisa y se vuelve a "Lugar actual"; la página pública no muestra selector.
- [ ] **Paso 2:** Implementar, comprobar lint, pruebas y build. Commit: `feat(mejor-dia): elegir un lugar favorito`.

### Tarea 11: Documentación y comprobación final

**Files:** Modify `README.md`, `docs/decisiones.md`, `docs/pruebas.md`.

- [ ] **Paso 1:** Documentar los endpoints, la migración, que `dotnet test` necesita Docker, la regla nueva de "Conviene" y por qué se eligió SkiaSharp. Quitar de "Pendiente" lo ya hecho.
- [ ] **Paso 2:** Ejecutar `dotnet test backend/AtmosAlert.slnx` y, en `frontend/`, `npm run lint && npm test && npm run build`.
- [ ] **Paso 3:** Levantar una base de prueba propia, la API y el frontend, y recorrer en el navegador cada criterio de aceptación con dos cuentas de prueba, en escritorio y en móvil.
- [ ] **Paso 4:** Commit: `docs: perfil y favoritos`. Push y PR solo si el usuario lo pide.
