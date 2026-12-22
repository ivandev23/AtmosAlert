using System.Globalization;
using System.Security.Claims;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace AtmosAlert.Infrastructure.Security;

public sealed class JwtTokenService(IOptions<JwtOptions> opciones, TimeProvider reloj) : ITokenService
{
    private readonly JsonWebTokenHandler _handler = new();

    public TokenEmitido Generar(Usuario usuario)
    {
        var o = opciones.Value;
        var ahora = reloj.GetUtcNow();
        var expira = ahora.AddMinutes(o.ExpiraMinutos);

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity([
                new Claim(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, usuario.Email),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new Claim("ver", usuario.VersionSesion.ToString(CultureInfo.InvariantCulture)),
            ]),
            Issuer = o.Issuer,
            Audience = o.Audience,
            IssuedAt = ahora.UtcDateTime,
            NotBefore = ahora.UtcDateTime,
            Expires = expira.UtcDateTime,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(o.Key)), SecurityAlgorithms.HmacSha256),
        };

        return new TokenEmitido(_handler.CreateToken(descriptor), expira);
    }
}
