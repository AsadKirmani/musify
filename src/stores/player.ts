import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { Song } from '../types/song'

export const usePlayerStore = defineStore('player', () => {
  const audio = new Audio()
  audio.preload = 'metadata'
  // Queue aur track state
  const queue = ref<Song[]>([])
  const currentIndex = ref(-1) // -1 ka matlab abhi koi song select nahi hua

  // Playback state
  const isPlaying = ref(false)
  const currentTime = ref(0)
  const duration = ref(0)
  const isShuffle = ref(false)
  const errorMessage = ref('')

  // Derived (auto-calculated) values
  const currentSong = computed<Song | null>(() => {
    return queue.value[currentIndex.value] ?? null
  })

  const progressPercent = computed(() => {
    if (duration.value <= 0 || !Number.isFinite(duration.value)) {
      return 0
    }
    return Math.min(100, (currentTime.value / duration.value) * 100)
  })
  async function loadAndPlay(index: number) {
    const track = queue.value[index]
    if (!track) return

    currentIndex.value = index
    errorMessage.value = ''
    currentTime.value = 0
    duration.value = track.durationSeconds > 0 ? track.durationSeconds : 0

    audio.src = track.audioUrl

    try {
      await audio.play()
    } catch (err) {
      // User ne fast click karke naya gaana laga diya to AbortError normal hai
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      isPlaying.value = false
      errorMessage.value = 'Is song ko play nahi kar paye. Link ya network check karo.'
    }
  }
  audio.addEventListener('play', () => {
    isPlaying.value = true
  })

  audio.addEventListener('pause', () => {
    isPlaying.value = false
  })

  audio.addEventListener('timeupdate', () => {
    currentTime.value = audio.currentTime
  })

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      duration.value = audio.duration
    }
  })

  audio.addEventListener('ended', () => {
    next()
  })

  audio.addEventListener('error', () => {
    if (!audio.src) return
    isPlaying.value = false
    errorMessage.value = 'Audio load karne mein problem aayi.'
  })
  async function playSong(song: Song, songList?: Song[]) {
    // Agar wahi song chal raha hai to play/pause toggle karo
    if (currentSong.value?.id === song.id) {
      await togglePlay()
      return
    }

    // [...songList] se copy banate hain taaki bahar ki array mutate na ho
    if (songList) {
      queue.value = [...songList]
    } else if (queue.value.length === 0) {
      queue.value = [song]
    }

    const foundIndex = queue.value.findIndex((item) => item.id === song.id)
    if (foundIndex === -1) {
      queue.value.push(song)
      await loadAndPlay(queue.value.length - 1)
      return
    }

    await loadAndPlay(foundIndex)
  }

  async function togglePlay() {
    if (!currentSong.value) return

    if (audio.paused) {
      errorMessage.value = ''
      try {
        await audio.play()
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        errorMessage.value = 'Playback resume nahi ho paya.'
      }
    } else {
      audio.pause()
    }
  }

  function seek(seconds: number) {
    if (!Number.isFinite(seconds) || !Number.isFinite(audio.duration)) return
    const clamped = Math.min(Math.max(seconds, 0), audio.duration)
    audio.currentTime = clamped
    currentTime.value = clamped
  }

  async function next() {
    if (queue.value.length === 0) return

    if (isShuffle.value && queue.value.length > 1) {
      let randomIndex = currentIndex.value
      while (randomIndex === currentIndex.value) {
        randomIndex = Math.floor(Math.random() * queue.value.length)
      }
      await loadAndPlay(randomIndex)
      return
    }

    // Modulo (%) se last song ke baad wapas index 0 par aa jayega
    const nextIndex = (currentIndex.value + 1) % queue.value.length
    await loadAndPlay(nextIndex)
  }

  async function prev() {
    if (queue.value.length === 0) return

    // Real music apps jaisa behavior: 3 sec se aage ho to song restart karo
    if (audio.currentTime > 3) {
      seek(0)
      return
    }

    const prevIndex =
      currentIndex.value > 0 ? currentIndex.value - 1 : queue.value.length - 1
    await loadAndPlay(prevIndex)
  }

  function toggleShuffle() {
    isShuffle.value = !isShuffle.value
  }

  return {
    // State
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    isShuffle,
    errorMessage,
    // Computed
    currentSong,
    progressPercent,
    // Actions
    playSong,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
  }
})
