namespace backend.Models.ClientManagement;

public static class ClientFlaggingPolicy
{
    public const int ReportThreshold = 3;

    public static bool IsFlagged(int reportCount)
    {
        return reportCount >= ReportThreshold;
    }
}