using System.Security.Cryptography;
using System.Text;

namespace AtmosAlert.Domain.Entities;

public class TokenRecuperacion
{
    public const int LongitudCodigo = 6;
    public const int MaxIntentosFallidos = 5;
    public static readonly TimeSpan DuracionCodigo = TimeSpan.FromMinutes(15);

    public Guid Id { get; set; }
    public Guid UsuarioId { get; set; }
    public required string TokenHash { get; set; }
    public DateTimeOffset CreadoEn { get; set; }
    public DateTimeOffset ExpiraEn { get; set; }
    public DateTimeOffset? UsadoEn { get; set; }
    public int IntentosFallidos { get; set; }

    public static string NormalizarCodigo(string? codigo) => (codigo ?? "").Trim();

    public static bool FormatoCodigoEsValido(string codigo) =>
        codigo.Length == LongitudCodigo && codigo.All(char.IsAsciiDigit);

    public static string HashCodigo(string codigoNormalizado)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(codigoNormalizado));
        return Convert.ToHexStringLower(bytes);
    }

    public bool CoincideConCodigo(string codigoNormalizado)
    {
        var esperado = Encoding.UTF8.GetBytes(TokenHash);
        var recibido = Encoding.UTF8.GetBytes(HashCodigo(codigoNormalizado));
        return CryptographicOperations.FixedTimeEquals(esperado, recibido);
    }

    public bool EstaActivo(DateTimeOffset ahora) =>
        UsadoEn is null && IntentosFallidos < MaxIntentosFallidos && ExpiraEn > ahora;

    public static TokenRecuperacion Crear(Guid usuarioId, string tokenHash, DateTimeOffset ahora) => new()
    {
        Id = Guid.CreateVersion7(),
        UsuarioId = usuarioId,
        TokenHash = tokenHash,
        CreadoEn = ahora,
        ExpiraEn = ahora.Add(DuracionCodigo),
    };

    public void RegistrarIntentoFallido(DateTimeOffset ahora)
    {
        IntentosFallidos += 1;
        if (IntentosFallidos >= MaxIntentosFallidos) UsadoEn ??= ahora;
    }

    public void MarcarUsado(DateTimeOffset ahora) => UsadoEn = ahora;
}
