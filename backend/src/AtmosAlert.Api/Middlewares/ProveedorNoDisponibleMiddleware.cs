using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Middlewares;

public sealed class ProveedorNoDisponibleMiddleware(
    RequestDelegate next,
    ILogger<ProveedorNoDisponibleMiddleware> log)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException)
        {
            if (context.Response.HasStarted) throw;

            log.LogWarning(e, "Falló un proveedor de datos externo");
            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status502BadGateway;
            await context.Response.WriteAsJsonAsync(new ProblemDetails
            {
                Title = "Servicio externo no disponible",
                Detail = "No se pudo obtener la respuesta del servicio externo. Intenta de nuevo en unos minutos.",
                Status = StatusCodes.Status502BadGateway,
            });
        }
    }
}
