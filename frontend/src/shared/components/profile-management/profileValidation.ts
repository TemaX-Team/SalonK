export type ProfileField =
    | 'name'
    | 'email'
    | 'phoneNumber'
    | 'notes';

export function isValidField(
    field: ProfileField,
    value: string
): boolean {
    const trimmed = value.trim();

    switch (field) {
        case 'name':
            return (
                trimmed.length <= 150 &&
                /\p{L}/u.test(trimmed) &&
                /^[\p{L}\p{M} .'’·\p{Pd}]+$/u.test(trimmed)
            );

        case 'email':
            return (
                trimmed.length <= 254 &&
                /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
                    trimmed
                )
            );

        case 'phoneNumber':
            return trimmed === '' || /^[0-9]{10}$/.test(trimmed);

        case 'notes':
            return value.length <= 2000;
    }
}