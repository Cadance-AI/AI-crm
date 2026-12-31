const RECORDING_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']

export function pickRecordingType(isSupported = (type) => MediaRecorder.isTypeSupported(type)) {
  return RECORDING_TYPES.find((type) => isSupported(type)) || ''
}

export function canRecordDemoAudio() {
  return typeof window !== 'undefined'
    && typeof window.MediaRecorder !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia)
}

export function microphoneError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return 'Microphone access was blocked. Allow it in your browser settings and try again.'
  }
  if (error?.name === 'NotFoundError') return 'No microphone was found. Connect one and try again.'
  return 'Your microphone could not be started. Check that no other app is using it.'
}

/** Decides when a spoken turn is over from the microphone level. */
export function createTurnDetector({ threshold = 0.02, silenceMs = 1300, idleMs = 12000, maxMs = 25000, startAt = 0 } = {}) {
  let spoke = false
  let lastVoice = startAt
  let voiceStart = null
  return {
    sample(level, at) {
      if (level >= threshold) {
        if (voiceStart == null) voiceStart = at
        // Ignore short clicks.
        if (at - voiceStart >= 120) spoke = true
        lastVoice = at
      } else if (!spoke) {
        voiceStart = null
      }
      if (spoke && (at - lastVoice >= silenceMs || at - startAt >= maxMs)) return 'done'
      if (!spoke && at - startAt >= idleMs) return 'idle'
      return spoke ? 'speaking' : 'waiting'
    },
    get spoke() {
      return spoke
    },
  }
}

export function audioLevel(samples) {
  let sum = 0
  for (const sample of samples) {
    const value = (sample - 128) / 128
    sum += value * value
  }
  return samples.length ? Math.sqrt(sum / samples.length) : 0
}
