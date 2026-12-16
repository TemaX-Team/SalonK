using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddWaiverSignatures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "WaiverSignatures",
                columns: table => new
                {
                    WaiverSignatureId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ClientId = table.Column<long>(type: "bigint", nullable: false),
                    WaiverVersionId = table.Column<long>(type: "bigint", nullable: false),
                    SignedName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Language = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    SignedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WaiverSignatures", x => x.WaiverSignatureId);
                    table.CheckConstraint("CK_WaiverSignature_Language", "\"Language\" IN ('fr', 'en')");
                    table.ForeignKey(
                        name: "FK_WaiverSignatures_Clients_ClientId",
                        column: x => x.ClientId,
                        principalTable: "Clients",
                        principalColumn: "ClientId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WaiverSignatures_WaiverVersions_WaiverVersionId",
                        column: x => x.WaiverVersionId,
                        principalTable: "WaiverVersions",
                        principalColumn: "WaiverVersionId",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_WaiverSignatures_ClientId_WaiverVersionId",
                table: "WaiverSignatures",
                columns: new[] { "ClientId", "WaiverVersionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WaiverSignatures_WaiverVersionId",
                table: "WaiverSignatures",
                column: "WaiverVersionId");

            // A signature is a record of what the client agreed to: refuse any
            // UPDATE or DELETE, even from SQL run outside the API.
            migrationBuilder.Sql("""
                CREATE FUNCTION waiver_signatures_are_immutable() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'Waiver signatures cannot be changed or deleted.';
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER "TR_WaiverSignatures_Immutable"
                    BEFORE UPDATE OR DELETE ON "WaiverSignatures"
                    FOR EACH ROW EXECUTE FUNCTION waiver_signatures_are_immutable();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER "TR_WaiverSignatures_Immutable" ON "WaiverSignatures";
                DROP FUNCTION waiver_signatures_are_immutable();
                """);

            migrationBuilder.DropTable(
                name: "WaiverSignatures");
        }
    }
}
