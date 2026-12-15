using System.ComponentModel.DataAnnotations;
using backend.Models.ClientManagement;

namespace backend.DTOs.ClientManagement;

public class CreateClientReportDTO
{
    [Required]
    [EnumDataType(typeof(ClientReportReason))]
    public ClientReportReason? Reason { get; set; }

    [StringLength(2000)]
    public string? Notes { get; set; }
}