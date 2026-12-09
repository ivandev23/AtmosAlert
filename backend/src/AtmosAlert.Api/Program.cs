using AtmosAlert.Application.UseCases;
using AtmosAlert.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<ConsultarAlertas>();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler();
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", app = "AtmosAlert" }));

// TODO: autenticación JWT, endpoints de perfiles, lugares, pronóstico y alertas.
// TODO: BackgroundService que consulte las alertas de los lugares favoritos.

app.Run();
