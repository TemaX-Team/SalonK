using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBlockedPeriods : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "BlockedPeriods",
                columns: table => new
                {
                    BlockedPeriodId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BlockedPeriods", x => x.BlockedPeriodId);
                    table.CheckConstraint("CK_BlockedPeriod_DateRange", "\"EndDate\" >= \"StartDate\"");
                });

            migrationBuilder.CreateIndex(
                name: "IX_BlockedPeriods_EndDate",
                table: "BlockedPeriods",
                column: "EndDate");

            migrationBuilder.CreateIndex(
                name: "IX_BlockedPeriods_StartDate",
                table: "BlockedPeriods",
                column: "StartDate");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BlockedPeriods");
        }
    }
}
