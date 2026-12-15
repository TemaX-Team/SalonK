export interface OwnerArtistSummary {
  artistId: string;
  name: string;
  email: string | null;
  phoneNumber: string;
}

export interface OwnerArtistProfile extends OwnerArtistSummary {
  notes: string | null;
}

export interface UpdateArtistProfile {
  name: string;
  email: string;
  phoneNumber: string | null;
  notes: string | null;
}
