import { baseFrequency, beatSeconds, notes } from '../config/music.json'
export function bindMusic(music) {
  // 用 Web Audio 合成八音盒音色，音符为相对中央 C 的半音数与拍数。
  let audio
  function stopSong() {
    audio?.close()
    audio = undefined
    music.setAttribute('aria-pressed', 'false')
  }
  music.onclick = () => {
    if (audio) return stopSong()
    const ctx = (audio = new AudioContext())
    music.setAttribute('aria-pressed', 'true')
    let start = ctx.currentTime
    let note
    for (const [pitch, beats] of notes) {
      note = ctx.createOscillator()
      const volume = ctx.createGain()
      note.frequency.value = baseFrequency * 2 ** (pitch / 12)
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(0.12, start + 0.012)
      volume.gain.exponentialRampToValueAtTime(
        0.0001,
        start + beats * beatSeconds + 0.45,
      )
      note.connect(volume).connect(ctx.destination)
      note.start(start)
      start += beats * beatSeconds
      note.stop(start + 0.46)
    }
    note.onended = () => {
      if (audio === ctx) stopSong()
    }
  }
  window.addEventListener('pagehide', stopSong)
}
