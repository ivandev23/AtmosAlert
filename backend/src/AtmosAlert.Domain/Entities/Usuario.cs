namespace AtmosAlert.Domain.Entities;

public class Usuario
{
    public Guid Id { get; set; }
    public required string Email { get; set; }
    public required string PasswordHash { get; set; }
}
