export interface Song {
  id: string; // Firestore ki auto unique ID
  title: string;
  artist: string;
  album: string;
  year?: string; // Optional field (? ka matlab ho bhi sakta hai, nahi bhi)
  trackNumber?: number;
  durationSeconds: number; // Upload ke time hi calculate karke save karenge
  audioUrl: string; // Firebase Storage ka download HTTPS URL
  audioPath: string; // Storage folder path (delete karte waqt kaam aayega)
  coverUrl?: string; // Cover image ka Storage URL (base64 NAHI)
  coverPath?: string; // Delete karte waqt cover bhi clean karne ke liye
  ownerId: string; // Jis user ne upload kiya uski Firebase Auth UID
  createdAt: number | null;
}

// Naya song save karte waqt hume 'id' abhi nahi pata hoti
export type NewSongInput = Omit<Song, "id" | "createdAt">;
