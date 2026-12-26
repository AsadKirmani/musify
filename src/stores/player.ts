import { ref, computed } from "vue";
import { defineStore } from "pinia";
import type { Song } from "../types/song";

export type RepeatMode = "off" | "all" | "one";
export type SleepTimerMode = "off" | "timer" | "end-of-track";

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

const hasMediaSession =
  typeof navigator !== "undefined" && "mediaSession" in navigator;

export const usePlayerStore = defineStore("player", () => {
  const audio = new Audio();
  audio.preload = "metadata";

  // Queue and track state
  const queue = ref<Song[]>([]);
  const currentIndex = ref(-1);

  // Playback state
  const isPlaying = ref(false);
  const currentTime = ref(0);
  const duration = ref(0);
  const isShuffle = ref(false);
  const repeatMode = ref<RepeatMode>("off");
  const playbackRate = ref<number>(1);
  const errorMessage = ref("");
  const VOLUME_STORAGE_KEY = "musify_volume";
  let initialVolume = 1;
  try {
    const saved = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (saved !== null) {
      const parsed = Number.parseFloat(saved);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        initialVolume = parsed;
      }
    }
  } catch {
    // Ignore storage access errors
  }

  const volume = ref<number>(initialVolume);
  const isMuted = ref<boolean>(initialVolume === 0);
  audio.volume = volume.value;
  audio.muted = isMuted.value;

  // Sleep timer state
  const sleepTimerMode = ref<SleepTimerMode>("off");
  const sleepTimerRemainingSec = ref(0);
  let sleepTimerEndAt: number | null = null;
  let sleepTimerInterval: number | null = null;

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

  function clearSleepTimer() {
    if (sleepTimerInterval !== null) {
      window.clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
    }
    sleepTimerEndAt = null;
    sleepTimerMode.value = "off";
    sleepTimerRemainingSec.value = 0;
  }

  function setSleepTimerMinutes(minutes: number) {
    clearSleepTimer();
    if (!Number.isFinite(minutes) || minutes <= 0) return;

    const totalMs = minutes * 60_000;
    sleepTimerMode.value = "timer";
    sleepTimerEndAt = Date.now() + totalMs;
    sleepTimerRemainingSec.value = Math.round(totalMs / 1000);

    sleepTimerInterval = window.setInterval(() => {
      if (sleepTimerEndAt === null) {
        clearSleepTimer();
        return;
      }

      const remaining = Math.max(
        0,
        Math.ceil((sleepTimerEndAt - Date.now()) / 1000),
      );
      sleepTimerRemainingSec.value = remaining;

      if (remaining <= 0) {
        audio.pause();
        clearSleepTimer();
      }
    }, 1000);
  }

  function setSleepTimerEndOfTrack() {
    clearSleepTimer();
    sleepTimerMode.value = "end-of-track";
  }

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
      // Safely ignore unsupported artwork/metadata quirks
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
      // Some older browsers may throw on setPositionState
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
    audio.playbackRate = playbackRate.value;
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
        "Could not play this song. Please check the link or your network.";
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

    if (sleepTimerMode.value === "end-of-track") {
      clearSleepTimer();
      isPlaying.value = false;
      audio.currentTime = 0;
      currentTime.value = 0;
      syncMediaSessionPlaybackState();
      syncMediaSessionPosition();
      return;
    }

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
    errorMessage.value = "Failed to load audio.";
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
        // Action not supported by this browser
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

  function playNext(song: Song): "playing" | "current" | "queued" {
    if (queue.value.length === 0 || currentIndex.value === -1) {
      queue.value = [song];
      void loadTrack(0, true);
      return "playing";
    }

    if (currentSong.value?.id === song.id) {
      return "current";
    }

    const existingIdx = queue.value.findIndex((item) => item.id === song.id);
    if (existingIdx !== -1) {
      queue.value.splice(existingIdx, 1);
      if (existingIdx < currentIndex.value) {
        currentIndex.value -= 1;
      }
    }

    queue.value.splice(currentIndex.value + 1, 0, song);
    return "queued";
  }

  function addToQueue(song: Song): "playing" | "exists" | "added" {
    if (queue.value.length === 0 || currentIndex.value === -1) {
      queue.value = [song];
      void loadTrack(0, true);
      return "playing";
    }

    if (queue.value.some((item) => item.id === song.id)) {
      return "exists";
    }

    queue.value.push(song);
    return "added";
  }

  async function jumpToQueueIndex(index: number) {
    if (index < 0 || index >= queue.value.length) return;
    if (index === currentIndex.value) {
      await togglePlay();
      return;
    }
    await loadTrack(index, true);
  }

  function moveQueueItem(fromIndex: number, toIndex: number) {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.value.length ||
      toIndex >= queue.value.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const [moved] = queue.value.splice(fromIndex, 1);
    if (!moved) return;
    queue.value.splice(toIndex, 0, moved);

    if (currentIndex.value === fromIndex) {
      currentIndex.value = toIndex;
    } else if (
      fromIndex < currentIndex.value &&
      toIndex >= currentIndex.value
    ) {
      currentIndex.value -= 1;
    } else if (
      fromIndex > currentIndex.value &&
      toIndex <= currentIndex.value
    ) {
      currentIndex.value += 1;
    }
  }

  function clearUpcoming() {
    const active = currentSong.value;
    if (!active) return;
    queue.value = [active];
    currentIndex.value = 0;
  }

  async function togglePlay() {
    if (!currentSong.value) return;

    if (audio.paused) {
      errorMessage.value = "";
      try {
        await audio.play();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        errorMessage.value = "Could not resume playback.";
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

  function setPlaybackRate(rate: number) {
    if (!Number.isFinite(rate) || rate < 0.5 || rate > 2) return;
    playbackRate.value = rate;
    audio.playbackRate = rate;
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
  function setVolume(nextVolume: number) {
    if (!Number.isFinite(nextVolume)) return;
    const clamped = Math.min(1, Math.max(0, nextVolume));
    volume.value = clamped;
    audio.volume = clamped;
    isMuted.value = clamped === 0;
    audio.muted = isMuted.value;
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage access errors
    }
  }

  function toggleMute() {
    if (isMuted.value || volume.value === 0) {
      const restore = volume.value > 0 ? volume.value : 0.7;
      volume.value = restore;
      audio.volume = restore;
      isMuted.value = false;
      audio.muted = false;
    } else {
      isMuted.value = true;
      audio.muted = true;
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
        clearSleepTimer();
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
    playbackRate,
    sleepTimerMode,
    sleepTimerRemainingSec,
    errorMessage,
    currentSong,
    progressPercent,
    volume,
    isMuted,
    playSong,
    playNext,
    addToQueue,
    jumpToQueueIndex,
    moveQueueItem,
    clearUpcoming,
    togglePlay,
    next,
    prev,
    seek,
    setPlaybackRate,
    setSleepTimerMinutes,
    setSleepTimerEndOfTrack,
    clearSleepTimer,
    toggleShuffle,
    cycleRepeat,
    updateSongInQueue,
    removeSongFromQueue,
    setVolume,
    toggleMute,
  };
});
