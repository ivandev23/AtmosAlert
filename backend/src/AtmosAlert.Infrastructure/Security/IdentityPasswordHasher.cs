using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.AspNetCore.Identity;

namespace AtmosAlert.Infrastructure.Security;

/// <summary>PBKDF2 con sal aleatoria por contraseña (PasswordHasher de ASP.NET Core).</summary>
public sealed class IdentityPasswordHasher : IPasswordHasher
{
    private readonly PasswordHasher<Usuario> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(null!, password);

    public bool Verificar(string hash, string password) =>
        _hasher.VerifyHashedPassword(null!, hash, password) != PasswordVerificationResult.Failed;
}
