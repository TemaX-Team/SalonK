using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.ValueGeneration;

namespace backend.Data;

public class TemporaryUIntIdGenerator<TId>(
    Func<uint, TId> createId) : ValueGenerator<TId>
{
    private long _current = (long)uint.MaxValue + 1;

    public override bool GeneratesTemporaryValues => true;

    public override TId Next(EntityEntry entry)
    {
        return createId(
            checked((uint)Interlocked.Decrement(ref _current)));
    }
}
