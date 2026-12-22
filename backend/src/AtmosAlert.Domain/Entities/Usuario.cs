using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Entities;

public class Usuario
{
    public const int EmailMaximo = 254;
    public const int PasswordMinimo = 8;
    public const int PasswordMaximo = 100;
    public const int NombreMaximo = 60;

    public Guid Id { get; set; }
    public required string Email { get; set; }
    public required string PasswordHash { get; set; }
    public DateTimeOffset CreadoEn { get; set; }

    /// <summary>Nombre visible; null si la persona no ha puesto ninguno.</summary>
    public string? Nombre { get; set; }
    public UnidadTemperatura UnidadTemperatura { get; set; }

    /// <summary>Se incrementa al restablecer la contraseña para invalidar JWT emitidos previamente.</summary>
    public int VersionSesion { get; set; }

    /// <summary>El email se guarda siempre sin espacios y en minúsculas.</summary>
    public static string NormalizarEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();

    public static bool EmailEsValido(string email)
    {
        if (email.Length == 0 || email.Length > EmailMaximo || email.Any(char.IsWhiteSpace)) return false;
        var arroba = email.IndexOf('@');
        if (arroba <= 0 || arroba != email.LastIndexOf('@') || arroba == email.Length - 1) return false;
        var dominio = email[(arroba + 1)..];
        return dominio.Contains('.') && !dominio.StartsWith('.') && !dominio.EndsWith('.') && !dominio.Contains("..");
    }

    /// <summary>Regla compartida de contraseña para registro y restablecimiento.</summary>
    public static string? ErrorPassword(string? password)
    {
        if (string.IsNullOrEmpty(password) || password.Length < PasswordMinimo)
            return $"La contraseña debe tener mínimo {PasswordMinimo} caracteres.";
        if (password.Length > PasswordMaximo)
            return $"La contraseña no puede superar {PasswordMaximo} caracteres.";
        return null;
    }

    /// <summary>Reglas del registro. Devuelve un diccionario campo -> mensajes (vacío si todo es válido).</summary>
    public static Dictionary<string, string[]> Validar(string? email, string? password)
    {
        var errores = new Dictionary<string, string[]>();

        if (!EmailEsValido(NormalizarEmail(email)))
            errores["email"] = ["Escribe un correo electrónico válido."];

        if (ErrorPassword(password) is { } errorPassword)
            errores["password"] = [errorPassword];

        return errores;
    }

    public static Usuario Crear(string emailNormalizado, string passwordHash, DateTimeOffset ahora) => new()
    {
        Id = Guid.CreateVersion7(),
        Email = emailNormalizado,
        PasswordHash = passwordHash,
        CreadoEn = ahora,
    };
}
