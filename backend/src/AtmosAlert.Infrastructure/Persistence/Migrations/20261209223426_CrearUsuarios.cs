using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AtmosAlert.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CrearUsuarios : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Alertas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LugarFavoritoId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdExterno = table.Column<string>(type: "text", nullable: false),
                    Evento = table.Column<string>(type: "text", nullable: false),
                    Severidad = table.Column<string>(type: "text", nullable: false),
                    Expira = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Alertas", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Consultas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PerfilActividadId = table.Column<Guid>(type: "uuid", nullable: false),
                    LugarFavoritoId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreadaEn = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Consultas", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LugaresFavoritos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Nombre = table.Column<string>(type: "text", nullable: false),
                    Latitud = table.Column<double>(type: "double precision", nullable: false),
                    Longitud = table.Column<double>(type: "double precision", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LugaresFavoritos", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PerfilesActividad",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Nombre = table.Column<string>(type: "text", nullable: false),
                    LluviaMaximaPct = table.Column<double>(type: "double precision", nullable: false),
                    VientoMaximoKmh = table.Column<double>(type: "double precision", nullable: false),
                    TemperaturaMinimaC = table.Column<double>(type: "double precision", nullable: false),
                    TemperaturaMaximaC = table.Column<double>(type: "double precision", nullable: false),
                    UvMaximo = table.Column<double>(type: "double precision", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PerfilesActividad", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Usuarios",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                    PasswordHash = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    CreadoEn = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Usuarios", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Usuarios_Email",
                table: "Usuarios",
                column: "Email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Alertas");

            migrationBuilder.DropTable(
                name: "Consultas");

            migrationBuilder.DropTable(
                name: "LugaresFavoritos");

            migrationBuilder.DropTable(
                name: "PerfilesActividad");

            migrationBuilder.DropTable(
                name: "Usuarios");
        }
    }
}
