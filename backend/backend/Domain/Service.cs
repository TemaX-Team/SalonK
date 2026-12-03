namespace backend.Domain;

/// <summary>
/// Service aggregate root (Figure 5-11, Table 5-2): a beauty service offered
/// directly by SalonK. Only the attributes needed to browse the catalogue are
/// exposed here; updateService() and deactivate() belong to the owner stories
/// (US-12.3, US-12.4, US-12.6).
/// </summary>
public sealed class Service
{
    public Service(
        ServiceId serviceId,
        string name,
        string description,
        ServiceDuration duration,
        ServicePrice price,
        bool active)
    {
        ServiceId = serviceId;
        Name = name;
        Description = description;
        Duration = duration;
        Price = price;
        Active = active;
    }

    // Required by Entity Framework Core.
    private Service()
    {
        Name = string.Empty;
        Description = string.Empty;
    }

    public ServiceId ServiceId { get; private set; }

    public string Name { get; private set; }

    public string Description { get; private set; }

    public ServiceDuration Duration { get; private set; }

    public ServicePrice Price { get; private set; }

    public bool Active { get; private set; }
}

/// <summary>Uniquely identifies a salon service (Figure 5-11: value uint).</summary>
public readonly record struct ServiceId(uint Value);

/// <summary>Duration of a service in minutes (Figure 5-11: duration Integer; decision D7).</summary>
public readonly record struct ServiceDuration(int Minutes);

/// <summary>Listed service price (Figure 5-11: amount Decimal).</summary>
public readonly record struct ServicePrice(decimal Amount);
