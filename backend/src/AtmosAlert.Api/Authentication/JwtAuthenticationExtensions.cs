using System.Globalization;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace AtmosAlert.Api.Authentication;

public static class JwtAuthenticationExtensions
{
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();

        // Se configura de forma diferida (cuando llega la primera petición) para que herramientas
        // como `dotnet ef` puedan construir la app sin tener la clave JWT en el entorno.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>, TimeProvider>((o, jwt, reloj) =>
            {
                var j = jwt.Value;
                o.TimeProvider = reloj;
                o.MapInboundClaims = false; // "sub" se queda como "sub"
                o.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = j.Issuer,
                    ValidateAudience = true,
                    ValidAudience = j.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(j.Key)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero,
                };
                o.Events = new JwtBearerEvents
                {
                    // Cierra sesiones previas tras un restablecimiento de contraseña validando la versión en BD.
                    OnTokenValidated = async ctx =>
                    {
                        var sub = ctx.Principal?.FindFirst("sub")?.Value;
                        var verRaw = ctx.Principal?.FindFirst("ver")?.Value;
                        if (!Guid.TryParse(sub, out var usuarioId)
                            || !int.TryParse(verRaw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var verToken))
                        {
                            ctx.Fail("Sesión inválida.");
                            return;
                        }

                        var usuarios = ctx.HttpContext.RequestServices.GetRequiredService<IUsuarioRepository>();
                        var verActual = await usuarios.ObtenerVersionSesionAsync(usuarioId, ctx.HttpContext.RequestAborted);
                        if (verActual is null || verActual.Value != verToken)
                            ctx.Fail("Sesión revocada.");
                    },
                };
            });

        services.AddAuthorization();
        return services;
    }
}
