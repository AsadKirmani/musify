import jsmediatags from "jsmediatags/dist/jsmediatags.min.js";

export interface AudioMetadata {
  title: string;
  artist: string;
  album: string;
  year: string;
  trackNumber?: number;
  durationSeconds: number;
  coverBlob: Blob | null;
}

const AUDIO_EXT_REGEX = /\.(mp3|m4a|wav|ogg|flac|aac|webm)$/i;
const MAX_DURATION_WAIT_MS = 10_000;

export function isSupportedAudioFile(file: File): boolean {
  return file.type.startsWith("audio/") || AUDIO_EXT_REGEX.test(file.name);
}

function titleFromFilename(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

// ID3 track tags aksar "3/12" format mein hote hain — yahan sirf 3 nikaalte hain
function parseTrackNumber(raw?: string): number | undefined {
  if (!raw) return undefined;
  const firstPart = raw.split("/")[0]?.trim() ?? "";
  const parsed = Number.parseInt(firstPart, 10);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 9999) {
    return undefined;
  }
  return parsed;
}

function readDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const tempAudio = new Audio();
    tempAudio.preload = "metadata";

    let settled = false;
    const finish = (seconds: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timerId);
      tempAudio.onloadedmetadata = null;
      tempAudio.onerror = null;
      tempAudio.removeAttribute("src");
      tempAudio.load();
      URL.revokeObjectURL(objectUrl);
      resolve(
        Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0,
      );
    };

    const timerId = window.setTimeout(() => finish(0), MAX_DURATION_WAIT_MS);

    tempAudio.onloadedmetadata = () => finish(tempAudio.duration);
    tempAudio.onerror = () => finish(0);
    tempAudio.src = objectUrl;
  });
}

function readId3Tags(
  file: File,
): Promise<Omit<AudioMetadata, "durationSeconds">> {
  const fallback: Omit<AudioMetadata, "durationSeconds"> = {
    title: titleFromFilename(file.name),
    artist: "",
    album: "",
    year: "",
    coverBlob: null,
  };

  return new Promise((resolve) => {
    const reader =
      typeof jsmediatags?.read === "function"
        ? jsmediatags
        : (jsmediatags as unknown as { default?: typeof jsmediatags })?.default;

    if (!reader || typeof reader.read !== "function") {
      resolve(fallback);
      return;
    }

    reader.read(file, {
      onSuccess: ({ tags }) => {
        let coverBlob: Blob | null = null;
        if (tags.picture?.data?.length) {
          const bytes = new Uint8Array(tags.picture.data);
          coverBlob = new Blob([bytes], {
            type: tags.picture.format || "image/jpeg",
          });
        }

        const result: Omit<AudioMetadata, "durationSeconds"> = {
          title: tags.title?.trim() || fallback.title,
          artist: tags.artist?.trim() || "",
          album: tags.album?.trim() || "",
          year: tags.year?.trim().slice(0, 10) || "",
          coverBlob,
        };

        const parsedTrack = parseTrackNumber(tags.track);
        if (parsedTrack !== undefined) {
          result.trackNumber = parsedTrack;
        }

        resolve(result);
      },
      onError: () => {
        resolve(fallback);
      },
    });
  });
}

export async function readAudioMetadata(file: File): Promise<AudioMetadata> {
  const [durationSeconds, tags] = await Promise.all([
    readDurationSeconds(file),
    readId3Tags(file),
  ]);

  return {
    ...tags,
    durationSeconds,
  };
}
