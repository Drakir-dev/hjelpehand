// Profilbildene til teamet, delt med alle rundinger (kollegalisten, Ledige nå, kortet, chatten).
import { createContext, useContext, type ReactNode } from 'react';

import { useTeamPhotos } from '@/lib/photoStore';

const PhotoContext = createContext<Record<string, string>>({});

export function PhotoProvider({
  photos,
  children,
}: {
  photos: Record<string, string>;
  children: ReactNode;
}) {
  return <PhotoContext.Provider value={photos}>{children}</PhotoContext.Provider>;
}

/** Bildet til en person, eller undefined (da vises forbokstavene). */
export function usePhoto(uid: string | undefined): string | undefined {
  const photos = useContext(PhotoContext);
  return uid ? photos[uid] : undefined;
}

/** Lytter på teamets bilder (én lytter for hele appen) og deler dem med alle rundinger. */
export function TeamPhotos({
  team,
  enabled,
  children,
}: {
  team: string;
  enabled: boolean;
  children: ReactNode;
}) {
  const photos = useTeamPhotos(team, enabled);
  return <PhotoProvider photos={photos}>{children}</PhotoProvider>;
}
