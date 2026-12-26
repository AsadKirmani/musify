export interface Song {
  id: string
  title: string
  artist: string
  album: string
  year?: string
  trackNumber?: number
  durationSeconds: number
  audioUrl: string
  audioPublicId: string
  coverUrl?: string
  coverPublicId?: string
  ownerId: string
  createdAt: number | null
}

export type NewSongInput = Omit<Song, 'id' | 'createdAt'>