import { useTranslation } from 'react-i18next';
import OwnerProfileManagement from '@/shared/components/profile-management/OwnerProfileManagement';
import type { ProfileForm } from '@/shared/components/profile-management/OwnerProfileManagement';
import { ownerArtistApi } from './ownerArtistApi';
import type { OwnerArtistSummary, OwnerArtistProfile, UpdateArtistProfile } from './ownerArtistTypes';

function normalizeProfile<T extends OwnerArtistSummary | OwnerArtistProfile>(profile: T) {
  return { ...profile, id: profile.artistId, name: profile.name };
}

async function searchProfiles(search: string, signal: AbortSignal) {
  const results = await ownerArtistApi.searchArtists(search, signal);
  return results.map(normalizeProfile);
}

async function getProfile(id: string, signal: AbortSignal) {
  return normalizeProfile(await ownerArtistApi.getArtistProfile(id, signal));
}

async function updateProfile(id: string, form: ProfileForm) {
  const payload: UpdateArtistProfile = {
    name: form.name,
    email: form.email,
    phoneNumber: form.phoneNumber,
    notes: form.notes,
  };
  return normalizeProfile(await ownerArtistApi.updateArtistProfile(id, payload));
}

const artistKeys: Record<string, string> = {
  selectProfile: 'selectArtist',
  profileList: 'artistList',
  loadingProfiles: 'loadingArtists',
  noProfiles: 'noArtists',
  backToList: 'backToArtists',
};

export default function OwnerArtists() {
  const { t, i18n, ready } = useTranslation('artist');
  const isFrench = i18n.language.startsWith('fr');

  return (
    <OwnerProfileManagement
      kind="artist"
      ready={ready}
      isFrench={isFrench}
      translate={(key, options) =>
        options
          ? t(`ownerArtists.${artistKeys[key] ?? key}`, options)
          : t(`ownerArtists.${artistKeys[key] ?? key}`)
      }
      searchProfiles={searchProfiles}
      getProfile={getProfile}
      updateProfile={updateProfile}
    />
  );
}
