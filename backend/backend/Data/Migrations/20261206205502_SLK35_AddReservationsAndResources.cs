using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class SLK35_AddReservationsAndResources : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Resources",
                columns: table => new
                {
                    resourceId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    resourceType = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    availabilityStatus = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Resources", x => x.resourceId);
                });

            migrationBuilder.CreateTable(
                name: "Reservations",
                columns: table => new
                {
                    reservationId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    artistId = table.Column<long>(type: "bigint", nullable: false),
                    resourceId = table.Column<long>(type: "bigint", nullable: false),
                    reservationDateTime = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    endDateTime = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    note = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Reservations", x => x.reservationId);
                    table.ForeignKey(
                        name: "FK_Reservations_Artists_artistId",
                        column: x => x.artistId,
                        principalTable: "Artists",
                        principalColumn: "ArtistId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Reservations_Resources_resourceId",
                        column: x => x.resourceId,
                        principalTable: "Resources",
                        principalColumn: "resourceId",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Reservations_artistId",
                table: "Reservations",
                column: "artistId");

            migrationBuilder.CreateIndex(
                name: "IX_Reservations_endDateTime",
                table: "Reservations",
                column: "endDateTime");

            migrationBuilder.CreateIndex(
                name: "IX_Reservations_reservationDateTime",
                table: "Reservations",
                column: "reservationDateTime");

            migrationBuilder.CreateIndex(
                name: "IX_Reservations_resourceId",
                table: "Reservations",
                column: "resourceId");

            migrationBuilder.CreateIndex(
                name: "IX_Resources_availabilityStatus",
                table: "Resources",
                column: "availabilityStatus");

            migrationBuilder.CreateIndex(
                name: "IX_Resources_resourceType",
                table: "Resources",
                column: "resourceType");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Reservations");

            migrationBuilder.DropTable(
                name: "Resources");
        }
    }
}
