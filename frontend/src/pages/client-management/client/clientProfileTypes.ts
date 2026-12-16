export interface ClientProfile {
    clientId: string;
    fullName: string;
    email: string | null;
    phoneNumber: string;
    status: string;
    canBookRecurring: boolean;
    notificationPreference: string;
}

export interface UpdateOwnProfile {
    fullName: string;
    email: string;
    phoneNumber: string | null;
}