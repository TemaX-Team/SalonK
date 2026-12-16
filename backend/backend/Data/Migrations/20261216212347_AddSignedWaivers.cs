using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSignedWaivers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "AK_WaiverVersions_WaiverId_VersionNumber",
                table: "WaiverVersions",
                columns: new[] { "WaiverId", "VersionNumber" });

            migrationBuilder.CreateTable(
                name: "SignedWaivers",
                columns: table => new
                {
                    SignedWaiverId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ClientId = table.Column<long>(type: "bigint", nullable: false),
                    WaiverId = table.Column<long>(type: "bigint", nullable: false),
                    TemplateVersion = table.Column<int>(type: "integer", nullable: false),
                    Signature = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Language = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    SignedDate = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SignedWaivers", x => x.SignedWaiverId);
                    table.CheckConstraint("CK_SignedWaiver_Language", "\"Language\" IN ('fr', 'en')");
                    table.ForeignKey(
                        name: "FK_SignedWaivers_Clients_ClientId",
                        column: x => x.ClientId,
                        principalTable: "Clients",
                        principalColumn: "ClientId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SignedWaivers_WaiverVersions_WaiverId_TemplateVersion",
                        columns: x => new { x.WaiverId, x.TemplateVersion },
                        principalTable: "WaiverVersions",
                        principalColumns: new[] { "WaiverId", "VersionNumber" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SignedWaivers_ClientId_WaiverId_TemplateVersion",
                table: "SignedWaivers",
                columns: new[] { "ClientId", "WaiverId", "TemplateVersion" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SignedWaivers_WaiverId_TemplateVersion",
                table: "SignedWaivers",
                columns: new[] { "WaiverId", "TemplateVersion" });

            // Fill out waiver: a signed waiver stays on record exactly as it was signed.
            migrationBuilder.Sql("""
                CREATE FUNCTION signed_waivers_are_immutable() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'Signed waivers cannot be changed or deleted.';
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER "TR_SignedWaivers_Immutable"
                    BEFORE UPDATE OR DELETE ON "SignedWaivers"
                    FOR EACH ROW EXECUTE FUNCTION signed_waivers_are_immutable();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER "TR_SignedWaivers_Immutable" ON "SignedWaivers";
                DROP FUNCTION signed_waivers_are_immutable();
                """);

            migrationBuilder.DropTable(
                name: "SignedWaivers");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_WaiverVersions_WaiverId_VersionNumber",
                table: "WaiverVersions");
        }
    }
}
