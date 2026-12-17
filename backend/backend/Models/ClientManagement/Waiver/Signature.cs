namespace backend.Models.ClientManagement.Waivers;

/// <summary>
/// The client's electronic signature on a signed waiver: the full name they typed.
/// A blank signature is not a signature.
/// </summary>
public readonly record struct Signature
{
    public const int MaxLength = 150;

    public string SignatureData { get; }

    public Signature(string signatureData)
    {
        if (string.IsNullOrWhiteSpace(signatureData))
        {
            throw new ArgumentException("A signature cannot be blank.", nameof(signatureData));
        }

        if (signatureData.Length > MaxLength)
        {
            throw new ArgumentOutOfRangeException(
                nameof(signatureData),
                $"A signature is at most {MaxLength} characters.");
        }

        SignatureData = signatureData;
    }
}
