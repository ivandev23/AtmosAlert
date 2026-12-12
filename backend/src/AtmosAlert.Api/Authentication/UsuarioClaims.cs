using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace AtmosAlert.Api.Authentication;

public static class UsuarioClaims
{
    /// <summary>Id del usuario según el token ("sub"), o null si no es válido.</summary>
    public static Guid? UsuarioId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id) ? id : null;
}
