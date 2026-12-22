using AtmosAlert.Api.Authentication;
using AtmosAlert.Api.Middlewares;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Infrastructure;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<ConsultarAlertas>();
builder.Services.AddScoped<ConsultarNoticias>();
if (!builder.Environment.IsEnvironment("Testing"))
    builder.Services.AddHostedService<AtmosAlert.Noticias.ActualizacionNoticias>();
builder.Services.AddScoped<ConsultarPronostico>();
builder.Services.AddScoped<ConsultarLluvia>();
builder.Services.AddScoped<ConsultarMejorDia>();
builder.Services.AddScoped<ConsultarViento>();
builder.Services.AddScoped<ConsultarLluviaMapa>();
builder.Services.AddScoped<ConsultarCiclones>();
builder.Services.AddScoped<BuscarLugares>();
builder.Services.AddScoped<ObtenerLugarPorCoordenadas>();
builder.Services.AddScoped<RegistrarUsuario>();
builder.Services.AddScoped<IniciarSesion>();
builder.Services.AddScoped<ObtenerUsuarioActual>();
builder.Services.AddScoped<SolicitarRecuperacionContrasena>();
builder.Services.AddScoped<RestablecerContrasena>();
builder.Services.AddScoped<GestionarPerfil>();
builder.Services.AddScoped<GestionarFoto>();
builder.Services.AddSingleton(new ConfiguracionFavoritos(
    builder.Configuration.GetValue("Favoritos:MaximoPorUsuario", 10)));
builder.Services.AddScoped<GestionarFavoritos>();
builder.Services.AddJwtAuthentication();

var origenesCors = builder.Configuration.GetSection("Cors:OrigenesPermitidos").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (origenesCors.Length > 0) p.WithOrigins(origenesCors).AllowAnyHeader().AllowAnyMethod();
}));

builder.Services.AddControllers();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
});
app.UseExceptionHandler();
app.UseStatusCodePages(); // 401/404 sin cuerpo salen como ProblemDetails
app.UseMiddleware<ProveedorNoDisponibleMiddleware>();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

public partial class Program;
