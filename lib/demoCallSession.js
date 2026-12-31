import api from '@/lib/api'
import { trialErrorCode, trialErrorMessage } from '@/lib/trial'
import { audioLevel, createTurnDetector, microphoneError, pickRecordingType } from '@/lib/demoAudio'

const MAX_FAILURES = 3
const PLAYBACK_LIMIT_MS = 60000

const history = (messages) => messages.slice(-10).map(({ role, text }) => ({ role, text: text.slice(0, 600) }))

/**
 * One turn-based demo call: Kira speaks, the browser listens until the caller
 * pauses, and the recording goes to the server for the next reply.
 */
export function createDemoCallSession({ onPhase, onMessages, onUsage, onError, onStarted, onEnded }) {
  let stream = null
  let context = null
  let analyser = null
  let callID = null
  let closed = false
  let recorder = null
  let finishTurn = null
  let audio = null
  let stopAudio = null
  let deadline = null
  let messages = []
  let connecting = null

  const phase = (value) => { if (!closed) onPhase(value) }
  const add = (...items) => {
    messages = [...messages, ...items.filter((item) => item.text)]
    if (!closed) onMessages(messages)
  }

  function play(src) {
    phase('speaking')
    return new Promise((resolve) => {
      const element = new Audio(src)
      audio = element
      const guard = setTimeout(() => stopAudio?.(), PLAYBACK_LIMIT_MS)
      const done = () => {
        clearTimeout(guard)
        element.onended = null
        element.onerror = null
        stopAudio = null
        resolve()
      }
      const failed = () => {
        if (!closed) onError("Kira's voice could not play. You can still read her reply.")
        done()
      }
      element.onended = done
      element.onerror = failed
      stopAudio = () => { element.pause(); done() }
      Promise.resolve(element.play()).catch((error) => (error?.name === 'AbortError' ? done() : failed()))
    })
  }

  function listen() {
    phase('listening')
    return new Promise((resolve) => {
      const mimeType = pickRecordingType()
      const current = mimeType ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream)
      recorder = current
      const chunks = []
      const samples = new Uint8Array(analyser?.fftSize || 0)
      const detector = createTurnDetector({ startAt: Date.now() })
      let discard = false
      let poll = null

      const finish = (drop = false) => {
        discard = discard || drop
        clearInterval(poll)
        finishTurn = null
        if (current.state !== 'inactive') current.stop()
      }
      finishTurn = () => finish()

      current.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data) }
      current.onstop = () => {
        clearInterval(poll)
        recorder = null
        resolve(discard || closed ? null : new Blob(chunks, { type: current.mimeType || mimeType || 'audio/webm' }))
      }
      current.start(250)

      const began = Date.now()
      poll = setInterval(() => {
        if (!analyser) {
          if (Date.now() - began > 15000) finish()
          return
        }
        analyser.getByteTimeDomainData(samples)
        const state = detector.sample(audioLevel(samples), Date.now())
        if (state === 'speaking' && recorder === current && current.state !== 'inactive') phase('hearing')
        if (state === 'done') finish()
        if (state === 'idle') finish(true)
      }, 50)
    })
  }

  async function converse(firstAudio) {
    await play(firstAudio)
    let failures = 0
    while (!closed) {
      if (stream && stream.getTracks().every((track) => track.readyState === 'ended')) {
        return end('Your microphone was disconnected, so the call ended.')
      }
      const blob = await listen()
      if (closed) return
      if (!blob?.size) continue
      phase('thinking')
      const form = new FormData()
      form.append('audio', blob, 'speech')
      form.append('history', JSON.stringify(history(messages)))
      const res = await api.request(`/api/trial/demo/call/${callID}/turn`, { method: 'POST', body: form })
      if (closed) return
      if (res.success) {
        failures = 0
        onError('')
        add({ role: 'user', text: res.data.heard }, { role: 'kira', text: res.data.reply })
        onUsage(res.data.usage)
        await play(res.data.audio)
        continue
      }
      const code = trialErrorCode(res)
      if (code === 'DEMO_CALL_ENDED' || code === 'TRIAL_LOCKED' || code === 'DEMO_UNAVAILABLE') return end(res.error)
      const message = trialErrorMessage(res, 'Kira could not answer. Please try again.')
      onError(message)
      failures += code === 'DEMO_NO_SPEECH' ? 0.5 : 1
      if (failures >= MAX_FAILURES) return end(`${message} The call was ended.`)
      // Avoid hammering a failing provider.
      if (code !== 'DEMO_NO_SPEECH') await new Promise((resolve) => setTimeout(resolve, 1500))
    }
  }

  function release() {
    closed = true
    clearTimeout(deadline)
    finishTurn = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    stopAudio?.()
    audio?.pause()
    stream?.getTracks().forEach((track) => track.stop())
    context?.close().catch(() => {})
  }

  async function sendEnd(keepalive = false) {
    if (!callID) return null
    const res = await api.post(`/api/trial/demo/call/${callID}/end`, {}, keepalive ? { keepalive: true } : {})
    if (!res.success && !keepalive) {
      const retry = await api.post(`/api/trial/demo/call/${callID}/end`, {})
      return retry.success ? retry.data : null
    }
    return res.success ? res.data : null
  }

  async function end(message = '') {
    if (closed) return
    release()
    onPhase('ending')
    const connected = Boolean(callID)
    if (!connected && connecting) {
      // Wait for the pending start so a new call cannot race the one being cancelled.
      const pending = await connecting
      callID = pending.success ? pending.data.callID : null
    }
    const usage = await sendEnd()
    if (usage) onUsage(usage)
    onError(message)
    onEnded(callID ? Boolean(usage) : true, connected)
  }

  async function start() {
    phase('connecting')
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (error) {
      if (closed) return
      release()
      onError(microphoneError(error))
      onEnded(true, false)
      return
    }
    if (closed) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (AudioContextClass) {
      context = new AudioContextClass()
      await context.resume().catch(() => {})
      if (closed) return
      analyser = context.createAnalyser()
      analyser.fftSize = 1024
      context.createMediaStreamSource(stream).connect(analyser)
    }
    connecting = api.post('/api/trial/demo/call', {})
    const res = await connecting
    connecting = null
    if (closed) return
    if (!res.success) {
      release()
      onError(trialErrorMessage(res, 'The demo call could not start. No voice time was used. Please try again.'))
      onEnded(false, false)
      return
    }
    callID = res.data.callID
    onUsage(res.data.usage)
    onStarted(res.data.maxSeconds)
    deadline = setTimeout(() => end('This demo call reached its time limit.'), res.data.maxSeconds * 1000)
    add({ role: 'kira', text: res.data.greeting })
    converse(res.data.audio).catch(() => end('The demo call stopped unexpectedly. Please try again.'))
  }

  return {
    start,
    end: () => end(),
    finishSpeaking: () => finishTurn?.(),
    skipReply: () => stopAudio?.(),
    dispose: () => {
      if (closed) return
      release()
      const closing = connecting
        ? connecting.then((pending) => {
          if (pending.success) callID = pending.data.callID
          return sendEnd(true)
        })
        : sendEnd(true)
      closing.then((usage) => { if (usage) onUsage(usage) })
    },
  }
}
