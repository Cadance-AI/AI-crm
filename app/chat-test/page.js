'use client'

import { useEffect, useState } from 'react'
import { getApiBaseUrl } from '@/lib/api'
import { chatWidgetAttrs } from '@/lib/chat-embed'

const SCRIPT_ID = 'cadance-chat-widget'

/**
 * A pretend studio website with the real chat on it, to try it as a visitor would. Like
 * /booking-test it talks to the API across origins, and it is not a preview: the AI answers and
 * a visitor who confirms a number or email becomes a lead.
 */
export default function ChatTestPage() {
  const [attrs, setAttrs] = useState(null)
  const [off, setOff] = useState(false)

  useEffect(() => {
    setAttrs(chatWidgetAttrs(window.location.search))
  }, [])

  const location = attrs?.['data-location'] || ''
  const hasLocation = Boolean(location)

  // The widget shows nothing at all where the chat is off, which on a test page looks broken.
  useEffect(() => {
    if (!location) return
    fetch(`${getApiBaseUrl()}/public/chat/${encodeURIComponent(location)}`, { credentials: 'omit' })
      .then((res) => setOff(res.status === 404))
      .catch(() => {})
  }, [location])

  useEffect(() => {
    if (!hasLocation) return
    if (window.CadanceChat) {
      window.CadanceChat.autoInit()
      return
    }
    if (document.getElementById(SCRIPT_ID)) return
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    // Fresh every load: this page is for trying changes, and widget.js is cached for 5 minutes.
    script.src = `${getApiBaseUrl()}/public/chat/widget.js?v=${Date.now()}`
    script.async = true
    document.body.appendChild(script)
  }, [hasLocation])

  return (
    <div style={{ minHeight: '100vh', background: '#faf8f5', color: '#26211c', fontFamily: 'Georgia, "Times New Roman", serif' }}>
      <p style={{ margin: 0, padding: '10px 16px', background: '#26211c', color: '#faf8f5', fontFamily: 'system-ui, sans-serif', fontSize: 13, textAlign: 'center' }}>
        Test page. The chat below is live: it answers with your studio&apos;s AI agent. Confirming a number or email sends a real code, creates a lead and can bring up real payment links.
      </p>
      <header style={{ maxWidth: 960, margin: '0 auto', padding: '56px 24px 40px' }}>
        <p style={{ margin: 0, fontSize: 13, letterSpacing: '.14em', textTransform: 'uppercase', color: '#6f604f' }}>Your studio website</p>
        <h1 style={{ margin: '12px 0 14px', fontSize: 'clamp(34px, 6vw, 54px)', lineHeight: 1.1, fontWeight: 400 }}>Dance is for everybody.</h1>
        <p style={{ margin: 0, maxWidth: 560, fontSize: 18, lineHeight: 1.55, color: '#5d5347' }}>
          {off
            ? 'The chat is switched off for this studio. Turn it on in AI Messaging → Website chat, then reload this page.'
            : hasLocation
            ? 'Open the chat in the corner and ask it anything a new student would.'
            : 'No studio chosen. Open this page from AI Messaging → Website chat → Open the test website.'}
        </p>
      </header>
      {hasLocation && <div data-cadance-chat="" {...attrs} />}
    </div>
  )
}
