import { ref, computed } from "vue";
import { defineStore } from "pinia";
import type { Song } from "../types/song";

export type RepeatMode = "off" | "all" | "one";

const hasMediaSession =
  typeof navigator !== "undefined" && "mediaSession" in navigator;

export const usePlayerStore = defineStore("player", () => {
  const audio = new Audio();
  audio.preload = "metadata";

  // Queue aur track state
  const queue = ref<Song[]>([]);
  const currentIndex = ref(-1);

  // Playback state
  const isPlaying = ref(false);
  const currentTime = ref(0);
  const duration = ref(0);
  const isShuffle = ref(false);
  const repeatMode = ref<RepeatMode>("off");
  const errorMessage = ref("");

  // Derived values
  const currentSong = computed<Song | null>(() => {
    return queue.value[currentIndex.value] ?? null;
  });

  const progressPercent = computed(() => {
    if (duration.value <= 0 || !Number.isFinite(duration.value)) {
      return 0;
    }
    return Math.min(100, (currentTime.value / duration.value) * 100);
  });

  function syncMediaSessionMetadata() {
    if (!hasMediaSession) return;
    const song = currentSong.value;
    if (!song) {
      navigator.mediaSession.metadata = null;
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist,
        album: song.album || "Musify",
        artwork: song.coverUrl
          ? [{ src: song.coverUrl, sizes: "512x512" }]
          : [],
      });
    } catch {
      // Unsupported artwork/metadata quirks safely ignore karein
    }
  }

  function syncMediaSessionPlaybackState() {
    if (!hasMediaSession) return;
    if (!currentSong.value) {
      navigator.mediaSession.playbackState = "none";
      return;
    }
    navigator.mediaSession.playbackState = isPlaying.value
      ? "playing"
      : "paused";
  }

  function syncMediaSessionPosition() {
    if (!hasMediaSession || !("setPositionState" in navigator.mediaSession)) {
      return;
    }
    if (
      !Number.isFinite(audio.duration) ||
      audio.duration <= 0 ||
      !Number.isFinite(audio.currentTime)
    ) {
      return;
    }

    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(Math.max(audio.currentTime, 0), audio.duration),
      });
    } catch {
      // Kuch older browsers setPositionState throw kar sakte hain
    }
  }

  async function loadTrack(index: number, autoPlay: boolean) {
    const track = queue.value[index];
    if (!track) return;

    currentIndex.value = index;
    errorMessage.value = "";
    currentTime.value = 0;
    duration.value = track.durationSeconds > 0 ? track.durationSeconds : 0;

    audio.src = track.audioUrl;
    syncMediaSessionMetadata();
    syncMediaSessionPosition();

    if (!autoPlay) {
      isPlaying.value = false;
      syncMediaSessionPlaybackState();
      return;
    }

    try {
      await audio.play();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      isPlaying.value = false;
      errorMessage.value =
        "Is song ko play nahi kar paye. Link ya network check karo.";
      syncMediaSessionPlaybackState();
    }
  }

  function pickRandomOtherIndex(): number {
    let randomIndex = currentIndex.value;
    while (randomIndex === currentIndex.value) {
      randomIndex = Math.floor(Math.random() * queue.value.length);
    }
    return randomIndex;
  }

  async function handleTrackEnded() {
    if (queue.value.length === 0) return;

    if (repeatMode.value === "one") {
      seek(0);
      try {
        await audio.play();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        isPlaying.value = false;
      }
      return;
    }

    if (isShuffle.value && queue.value.length > 1) {
      await loadTrack(pickRandomOtherIndex(), true);
      return;
    }

    if (currentIndex.value < queue.value.length - 1) {
      await loadTrack(currentIndex.value + 1, true);
      return;
    }

    if (repeatMode.value === "all") {
      await loadTrack(0, true);
      return;
    }

    isPlaying.value = false;
    audio.currentTime = 0;
    currentTime.value = 0;
    syncMediaSessionPlaybackState();
    syncMediaSessionPosition();
  }

  // Audio events (single source of truth)
  audio.addEventListener("play", () => {
    isPlaying.value = true;
    syncMediaSessionPlaybackState();
    syncMediaSessionPosition();
  });

  audio.addEventListener("pause", () => {
    isPlaying.value = false;
    syncMediaSessionPlaybackState();
    syncMediaSessionPosition();
  });

  audio.addEventListener("timeupdate", () => {
    currentTime.value = audio.currentTime;
  });

  audio.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      duration.value = audio.duration;
      syncMediaSessionPosition();
    }
  });

  audio.addEventListener("durationchange", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      duration.value = audio.duration;
      syncMediaSessionPosition();
    }
  });

  audio.addEventListener("ended", () => {
    void handleTrackEnded();
  });

  audio.addEventListener("error", () => {
    if (!audio.src) return;
    isPlaying.value = false;
    errorMessage.value = "Audio load karne mein problem aayi.";
    syncMediaSessionPlaybackState();
  });

  // Lockscreen & Bluetooth Media Session action handlers
  if (hasMediaSession) {
    const safeRegister = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler,
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Browser yeh action support nahi karta
      }
    };

    safeRegister("play", () => {
      if (currentSong.value && audio.paused) {
        void togglePlay();
      }
    });
    safeRegister("pause", () => {
      audio.pause();
    });
    safeRegister("previoustrack", () => {
      void prev();
    });
    safeRegister("nexttrack", () => {
      void next();
    });
    safeRegister("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seek(details.seekTime);
      }
    });
    safeRegister("seekbackward", (details) => {
      seek(audio.currentTime - (details.seekOffset ?? 10));
    });
    safeRegister("seekforward", (details) => {
      seek(audio.currentTime + (details.seekOffset ?? 10));
    });
  }

  async function playSong(song: Song, songList?: Song[]) {
    if (currentSong.value?.id === song.id) {
      await togglePlay();
      return;
    }

    if (songList) {
      queue.value = [...songList];
    } else if (queue.value.length === 0) {
      queue.value = [song];
    }

    const foundIndex = queue.value.findIndex((item) => item.id === song.id);
    if (foundIndex === -1) {
      queue.value.push(song);
      await loadTrack(queue.value.length - 1, true);
      return;
    }

    await loadTrack(foundIndex, true);
  }

  async function togglePlay() {
    if (!currentSong.value) return;

    if (audio.paused) {
      errorMessage.value = "";
      try {
        await audio.play();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        errorMessage.value = "Playback resume nahi ho paya.";
      }
    } else {
      audio.pause();
    }
  }

  function seek(seconds: number) {
    if (
      !Number.isFinite(seconds) ||
      !Number.isFinite(audio.duration) ||
      audio.duration <= 0
    ) {
      return;
    }
    const clamped = Math.min(Math.max(seconds, 0), audio.duration);
    audio.currentTime = clamped;
    currentTime.value = clamped;
    syncMediaSessionPosition();
  }

  async function next() {
    if (queue.value.length === 0) return;

    if (isShuffle.value && queue.value.length > 1) {
      await loadTrack(pickRandomOtherIndex(), true);
      return;
    }

    const nextIndex = (currentIndex.value + 1) % queue.value.length;
    await loadTrack(nextIndex, true);
  }

  async function prev() {
    if (queue.value.length === 0) return;

    if (audio.currentTime > 3) {
      seek(0);
      return;
    }

    const prevIndex =
      currentIndex.value > 0 ? currentIndex.value - 1 : queue.value.length - 1;
    await loadTrack(prevIndex, true);
  }

  function toggleShuffle() {
    isShuffle.value = !isShuffle.value;
  }

  function cycleRepeat() {
    if (repeatMode.value === "off") {
      repeatMode.value = "all";
    } else if (repeatMode.value === "all") {
      repeatMode.value = "one";
    } else {
      repeatMode.value = "off";
    }
  }

  function updateSongInQueue(updated: Song) {
    const idx = queue.value.findIndex((item) => item.id === updated.id);
    if (idx === -1) return;
    queue.value[idx] = { ...queue.value[idx], ...updated };
    if (idx === currentIndex.value) {
      syncMediaSessionMetadata();
    }
  }

  async function removeSongFromQueue(songId: string) {
    const idx = queue.value.findIndex((item) => item.id === songId);
    if (idx === -1) return;

    const wasCurrent = idx === currentIndex.value;
    const wasPlaying = isPlaying.value;

    if (wasCurrent) {
      audio.pause();
      queue.value.splice(idx, 1);

      if (queue.value.length === 0) {
        currentIndex.value = -1;
        currentTime.value = 0;
        duration.value = 0;
        isPlaying.value = false;
        errorMessage.value = "";
        audio.removeAttribute("src");
        audio.load();
        syncMediaSessionMetadata();
        syncMediaSessionPlaybackState();
        return;
      }

      const nextIndex = Math.min(idx, queue.value.length - 1);
      await loadTrack(nextIndex, wasPlaying);
      return;
    }

    queue.value.splice(idx, 1);
    if (idx < currentIndex.value) {
      currentIndex.value -= 1;
    }
  }

  return {
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    isShuffle,
    repeatMode,
    errorMessage,
    currentSong,
    progressPercent,
    playSong,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    updateSongInQueue,
    removeSongFromQueue,
  };
});
