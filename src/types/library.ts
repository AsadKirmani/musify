export interface Playlist {
  id: string;
  name: string;
  description?: string;
  songIds: string[];
  ownerId: string;
  createdAt: number | null;
  updatedAt: number | null;
}

export interface PlaylistFormInput {
  name: string;
  description?: string;
}