export const OWNER_ACTIONS = [
  { to: '/owner/dashboard', key: 'Overview', end: true },
  { to: '/owner/services', key: 'Services' },
  { to: '/owner/waivers', key: 'Waivers' },
  { to: '/owner/clients', key: 'ClientManagement' },
  { to: '/owner/artists', key: 'ArtistManagement' },
  { to: '/owner/availability', key: 'Availability' },
  {to: '/owner/resources',key: 'ResourceManagement',},
] as const;
