using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddWaivers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Waivers",
                columns: table => new
                {
                    WaiverId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Waivers", x => x.WaiverId);
                });

            migrationBuilder.CreateTable(
                name: "ServiceWaivers",
                columns: table => new
                {
                    ServiceId = table.Column<long>(type: "bigint", nullable: false),
                    WaiverId = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ServiceWaivers", x => new { x.ServiceId, x.WaiverId });
                    table.ForeignKey(
                        name: "FK_ServiceWaivers_Services_ServiceId",
                        column: x => x.ServiceId,
                        principalTable: "Services",
                        principalColumn: "ServiceId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ServiceWaivers_Waivers_WaiverId",
                        column: x => x.WaiverId,
                        principalTable: "Waivers",
                        principalColumn: "WaiverId",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "WaiverVersions",
                columns: table => new
                {
                    WaiverVersionId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    WaiverId = table.Column<long>(type: "bigint", nullable: false),
                    VersionNumber = table.Column<int>(type: "integer", nullable: false),
                    TitleFr = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    TitleEn = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    BodyFr = table.Column<string>(type: "character varying(20000)", maxLength: 20000, nullable: false),
                    BodyEn = table.Column<string>(type: "character varying(20000)", maxLength: 20000, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WaiverVersions", x => x.WaiverVersionId);
                    table.CheckConstraint("CK_WaiverVersion_VersionNumber", "\"VersionNumber\" >= 1");
                    table.ForeignKey(
                        name: "FK_WaiverVersions_Waivers_WaiverId",
                        column: x => x.WaiverId,
                        principalTable: "Waivers",
                        principalColumn: "WaiverId",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ServiceWaivers_WaiverId",
                table: "ServiceWaivers",
                column: "WaiverId");

            migrationBuilder.CreateIndex(
                name: "IX_WaiverVersions_WaiverId_VersionNumber",
                table: "WaiverVersions",
                columns: new[] { "WaiverId", "VersionNumber" },
                unique: true);

            // Waiver versions are immutable: what a client signed must stay on record.
            // Refuse any UPDATE or DELETE, even from SQL run outside the API.
            migrationBuilder.Sql("""
                CREATE FUNCTION waiver_versions_are_immutable() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'Waiver versions cannot be changed or deleted. Save a new version instead.';
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER "TR_WaiverVersions_Immutable"
                    BEFORE UPDATE OR DELETE ON "WaiverVersions"
                    FOR EACH ROW EXECUTE FUNCTION waiver_versions_are_immutable();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER "TR_WaiverVersions_Immutable" ON "WaiverVersions";
                DROP FUNCTION waiver_versions_are_immutable();
                """);

            migrationBuilder.DropTable(
                name: "ServiceWaivers");

            migrationBuilder.DropTable(
                name: "WaiverVersions");

            migrationBuilder.DropTable(
                name: "Waivers");
        }
    }
}
