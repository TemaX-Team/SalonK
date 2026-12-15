export interface OwnerClientSummary {
  clientId: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
}

export interface ClientAppointment {
  appointmentId: string;
  serviceNamesFr: string[];
  serviceNamesEn: string[];
  startTime: string;
  endTime: string;
  status: string;
}

export interface OwnerClientProfile extends OwnerClientSummary {
  notes: string | null;
  appointmentHistory: ClientAppointment[];
}

export interface UpdateClientProfile {
  fullName: string;
  email: string;
  phoneNumber: string | null;
  notes: string | null;
}
