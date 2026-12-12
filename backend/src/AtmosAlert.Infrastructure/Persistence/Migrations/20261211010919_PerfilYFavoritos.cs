using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AtmosAlert.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PerfilYFavoritos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Nombre",
                table: "Usuarios",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "UnidadTemperatura",
                table: "Usuarios",
                type: "character varying(1)",
                maxLength: 1,
                nullable: false,
                defaultValue: "C");

            migrationBuilder.AlterColumn<string>(
                name: "Nombre",
                table: "LugaresFavoritos",
                type: "character varying(80)",
                maxLength: 80,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "CreadoEn",
                table: "LugaresFavoritos",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.CreateTable(
                name: "FotosPerfil",
                columns: table => new
                {
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Contenido = table.Column<byte[]>(type: "bytea", nullable: false),
                    ActualizadaEn = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FotosPerfil", x => x.UsuarioId);
                    table.ForeignKey(
                        name: "FK_FotosPerfil_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "LimitesFavorito",
                columns: table => new
                {
                    LugarFavoritoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Actividad = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    LluviaMaximaPct = table.Column<double>(type: "double precision", nullable: false),
                    VientoMaximoKmh = table.Column<double>(type: "double precision", nullable: false),
                    TemperaturaMinimaC = table.Column<double>(type: "double precision", nullable: false),
                    TemperaturaMaximaC = table.Column<double>(type: "double precision", nullable: false),
                    UvMaximo = table.Column<double>(type: "double precision", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LimitesFavorito", x => new { x.LugarFavoritoId, x.Actividad });
                    table.ForeignKey(
                        name: "FK_LimitesFavorito_LugaresFavoritos_LugarFavoritoId",
                        column: x => x.LugarFavoritoId,
                        principalTable: "LugaresFavoritos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LugaresFavoritos_UsuarioId",
                table: "LugaresFavoritos",
                column: "UsuarioId");

            migrationBuilder.AddForeignKey(
                name: "FK_LugaresFavoritos_Usuarios_UsuarioId",
                table: "LugaresFavoritos",
                column: "UsuarioId",
                principalTable: "Usuarios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LugaresFavoritos_Usuarios_UsuarioId",
                table: "LugaresFavoritos");

            migrationBuilder.DropTable(
                name: "FotosPerfil");

            migrationBuilder.DropTable(
                name: "LimitesFavorito");

            migrationBuilder.DropIndex(
                name: "IX_LugaresFavoritos_UsuarioId",
                table: "LugaresFavoritos");

            migrationBuilder.DropColumn(
                name: "Nombre",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "UnidadTemperatura",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "CreadoEn",
                table: "LugaresFavoritos");

            migrationBuilder.AlterColumn<string>(
                name: "Nombre",
                table: "LugaresFavoritos",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(80)",
                oldMaxLength: 80);
        }
    }
}
