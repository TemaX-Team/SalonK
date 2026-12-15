export interface OwnerClientSummary {
  clientId: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
  isFlagged: boolean;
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

export enum ClientReportReason {
  NoShow = 1,
  RequestedModification = 2,
  DifficultClient = 3,
}

export interface CreateClientReport {
  reason: ClientReportReason;
  notes: string | null;
}

export interface ClientReport {
  clientReportId: string;
  reason: string;
  notes: string | null;
  createdAt: string;
}

export interface ClientReports {
  clientId: string;
  totalReports: number;
  reports: ClientReport[];
  isFlagged: boolean;
  flagThreshold: number;
}
