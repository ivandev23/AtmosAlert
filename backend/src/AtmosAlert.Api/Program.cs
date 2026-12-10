using AtmosAlert.Api.Middlewares;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<ConsultarAlertas>();
builder.Services.AddScoped<ConsultarPronostico>();
builder.Services.AddScoped<ConsultarMejorDia>();
builder.Services.AddScoped<ConsultarViento>();
builder.Services.AddScoped<ConsultarCiclones>();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler();
app.UseMiddleware<ProveedorNoDisponibleMiddleware>();
app.MapControllers();

app.Run();

public partial class Program;
