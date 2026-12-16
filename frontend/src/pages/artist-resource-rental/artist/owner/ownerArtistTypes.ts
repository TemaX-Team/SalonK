export interface OwnerArtistSummary {
  artistId: string;
  name: string;
  email: string | null;
  phoneNumber: string;
  /** SLK-64: false while the owner has not approved the artist. */
  isAuthorized: boolean;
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
