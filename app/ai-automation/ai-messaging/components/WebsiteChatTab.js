'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, ExternalLink, Monitor, Smartphone } from 'lucide-react'
import { TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/toast'
import api, { getApiBaseUrl } from '@/lib/api'
import { getEffectiveBranch } from '@/lib/auth'
import { buildChatEmbed, buildChatPreviewDoc, buildChatTestUrl } from '@/lib/chat-embed'
import { CUSTOM_FONT, DARK, LIGHT, SYSTEM_FONTS, WEB_FONTS, contrastRatio } from '@/lib/embed-style'

const FORMATS = [
  {
    id: 'script',
    label: 'Chat bubble',
    help: 'Recommended. Paste it once, just before </body> or in your site-wide footer code, and the bubble shows on every page. In WordPress, a "Custom HTML" block works too.',
  },
  {
    id: 'iframe',
    label: 'iFrame',
    help: 'A chat panel inside the page, for site builders that remove scripts. The height is fixed, so adjust it to fit your page.',
  },
  {
    id: 'link',
    label: 'Direct link',
    help: 'No website needed. Share it from a button, your Instagram bio or an email.',
  },
]

const ACCENTS = [
  ['Berry', '#a8155f'],
  ['Garnet', '#8c1c2f'],
  ['Midnight', '#1f2a44'],
  ['Emerald', '#0f5c4a'],
  ['Champagne', '#c9a25e'],
  ['Onyx', '#1b1b1f'],
]

const DESKTOP_WIDTH = 800
const PREVIEW_HEIGHT = 640
const card = 'space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm'

const GREETING_MAX = 200
const TITLE_MAX = 80

/** What stops, or weakens, the chat at one studio. */
export function studioNotes(studio) {
  if (!studio.prompt) return 'No active prompt. Activate one to use the chat here.'
  const missing = [!studio.knowledgeBase && 'knowledge base', !studio.playbook && 'conversation playbook'].filter(Boolean)
  return missing.length ? `No active ${missing.join(' or ')}, so answers will be more general.` : 'Prompt, knowledge base and playbook are active.'
}

/** Start with the studio picked on this page, else the one in the top bar, else one already on. */
export function initialStudio({ studios, working, activeBranch }) {
  const has = (id) => studios.some((s) => s.locationID === id)
  const picked = Array.isArray(working) ? working.find(has) : null
  if (picked) return picked
  if (activeBranch && has(activeBranch)) return activeBranch
  return (studios.find((s) => s.enabled) || studios[0])?.locationID || null
}

/** The desktop preview is a full-width page scaled down to fit; the phone one is life size. */
function PreviewFrame({ doc, device }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  const phone = device === 'phone'
  const scale = phone || !width ? 1 : Math.min(1, width / DESKTOP_WIDTH)
  return (
    <div ref={box} className="flex h-full w-full justify-center overflow-hidden">
      {/* No allow-same-origin: the frame can't read the CRM session or its storage. */}
      {/* A new frame per change: swapping srcDoc while the last one loads can be lost. */}
      <iframe
        key={`${device}${doc}`}
        title="Website chat preview"
        sandbox="allow-scripts"
        srcDoc={doc}
        className="shrink-0 border-0"
        style={
          phone
            ? { width: 375, maxWidth: '100%', height: '100%' }
            : { width: scale < 1 ? DESKTOP_WIDTH : '100%', height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: 'top center' }
        }
      />
    </div>
  )
}

export default function WebsiteChatTab({ activeView, workingLocationID }) {
  const toast = useToast()
  const [studios, setStudios] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [picked, setPicked] = useState(null)
  const [saving, setSaving] = useState(null)
  const [device, setDevice] = useState('desktop')
  const [copied, setCopied] = useState(false)
  // Kept per studio, so a greeting that names one studio never lands in another's code.
  const [wording, setWording] = useState({})
  const [accent, setAccent] = useState('#a8155f')
  const [bg, setBg] = useState(LIGHT.bg)
  const [text, setText] = useState(LIGHT.text)
  const [fontChoice, setFontChoice] = useState('')
  const [customFont, setCustomFont] = useState('')
  const [position, setPosition] = useState('right')
  const [format, setFormat] = useState('script')
  const [previewDoc, setPreviewDoc] = useState('')
  const [widgetCode, setWidgetCode] = useState('')
  const [previewError, setPreviewError] = useState(false)

  const load = useCallback(async () => {
    setLoadError('')
    const res = await api.get('/api/web-chat/settings')
    if (res.success && Array.isArray(res.data)) setStudios(res.data)
    else setLoadError(res.error || 'Could not load the website chat settings.')
  }, [])

  // A plain request, not the CRM api client, so the login token isn't sent to a public address.
  useEffect(() => {
    if (activeView !== 'website-chat' || widgetCode) return
    setPreviewError(false)
    fetch(`${getApiBaseUrl()}/public/chat/widget.js`, { credentials: 'omit' })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`status ${res.status}`))))
      .then(setWidgetCode)
      .catch(() => setPreviewError(true))
  }, [activeView, widgetCode])

  // Each visit, because a prompt may have been activated on another tab since.
  useEffect(() => {
    if (activeView === 'website-chat') load()
  }, [activeView, load])

  const list = studios || []
  const selected = picked || initialStudio({ studios: list, working: workingLocationID, activeBranch: getEffectiveBranch() })
  const studio = list.find((s) => s.locationID === selected) || null
  const locationId = studio?.locationID || ''
  const agentName = studio?.agentName || 'Kira'
  const { title = '', greeting = '' } = wording[locationId] || {}
  const setWords = (change) => setWording((prev) => ({ ...prev, [locationId]: { ...prev[locationId], ...change } }))

  const base = `${getApiBaseUrl()}/public/chat`
  const look = { title, greeting, accent, bg, text, font: fontChoice === CUSTOM_FONT ? customFont.trim() : fontChoice, position }
  const snippet = buildChatEmbed({ base, format, locationId, ...look })
  const testUrl = buildChatTestUrl({ locationId, ...look })
  const nextPreview = buildChatPreviewDoc({ base, format, locationId, studioName: studio?.name, agentName, widgetCode, ...look })

  // Each change reloads the frame, so wait for typing and colour dragging to settle.
  useEffect(() => {
    const timer = setTimeout(() => setPreviewDoc(nextPreview), previewDoc ? 400 : 0)
    return () => clearTimeout(timer)
  }, [nextPreview, previewDoc])

  async function setEnabled(studio, enabled) {
    setSaving(studio.locationID)
    const res = await api.patch(`/api/web-chat/settings/${studio.locationID}`, { enabled })
    setSaving(null)
    if (!res.success) {
      toast.error({ title: 'Not changed', message: res.error || 'Please try again.' })
      return
    }
    setStudios((prev) => prev.map((s) => (s.locationID === studio.locationID ? { ...s, enabled } : s)))
    toast.success({
      title: enabled ? 'Website chat is on' : 'Website chat is off',
      message: enabled ? `${studio.agentName || 'Kira'} answers website visitors for ${studio.name}.` : `The chat no longer appears for ${studio.name}.`,
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet)
      toast.success(format === 'link' ? 'Link copied' : 'Code copied')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy. Select the code and copy it manually.')
    }
  }

  return (
    <TabsContent value="website-chat" className="mt-6 flex-1 min-h-0 outline-none">
      <div className="mb-6">
        <h2 className="mb-1 text-2xl font-semibold tracking-tight text-foreground">Website chat</h2>
        <p className="text-sm text-muted-foreground">
          The same {agentName} who answers your texts, on your website. Each studio has its own code for its own website, answered with that studio's prompt, knowledge base and playbook. Visitors stay anonymous and their chat is deleted after a day. If they confirm a mobile number or email with a code, they and their chat are added to your inbox.
        </p>
      </div>

      {loadError ? (
        <div className="space-y-3">
          <p className="text-sm text-destructive">{loadError}</p>
          <Button variant="outline" size="sm" onClick={load}>Try again</Button>
        </div>
      ) : !studios ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !studios.length ? (
        <p className="text-sm text-muted-foreground">No studios to show.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0 space-y-6">
            <section className={card}>
              <h3 className="text-base font-semibold text-foreground">Studios</h3>
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {list.map((s) => (
                  <li key={s.locationID} className={`flex items-center gap-3 px-4 py-3 transition-colors ${selected === s.locationID ? 'bg-muted/50' : 'hover:bg-muted/30'}`}>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                      <input
                        type="radio"
                        name="wc-studio"
                        className="mt-1 accent-brand"
                        checked={selected === s.locationID}
                        onChange={() => setPicked(s.locationID)}
                        aria-label={`Get the code for ${s.name}`}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">{s.name}</span>
                        <span className={`block text-xs ${s.prompt ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400'}`}>{studioNotes(s)}</span>
                      </span>
                    </label>
                    <Switch
                      checked={s.enabled}
                      disabled={saving === s.locationID || (!s.prompt && !s.enabled)}
                      onCheckedChange={(next) => setEnabled(s, next)}
                      aria-label={`Website chat for ${s.name}`}
                      className="disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Pick a studio to get the code for its website. The switch turns its chat on or off, even after the code is on the website.
              </p>
            </section>

            <section className={card}>
              <h3 className="text-base font-semibold text-foreground">Look</h3>
              <div className="space-y-1.5">
                <Label htmlFor="wc-title">Heading</Label>
                <Input id="wc-title" value={title} maxLength={TITLE_MAX} onChange={(e) => setWords({ title: e.target.value })} placeholder={`${agentName}, virtual assistant`} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wc-greeting">Greeting</Label>
                <Textarea
                  id="wc-greeting"
                  rows={2}
                  value={greeting}
                  maxLength={GREETING_MAX}
                  onChange={(e) => setWords({ greeting: e.target.value.replace(/\n/g, ' ') })}
                  placeholder={`Hi! I'm ${agentName}, the virtual assistant at ${studio?.name || 'your studio'}. Ask me about classes, prices or booking a lesson.`}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <Label>Colours</Label>
                  <div className="flex gap-1" role="group" aria-label="Colour presets">
                    {[['Light', LIGHT], ['Dark', DARK]].map(([label, preset]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => { setBg(preset.bg); setText(preset.text) }}
                        className="rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5 py-1" role="group" aria-label="Main colour ideas">
                  {ACCENTS.map(([name, value]) => (
                    <button
                      key={value}
                      type="button"
                      title={name}
                      aria-label={name}
                      aria-pressed={accent === value}
                      onClick={() => setAccent(value)}
                      className={`h-8 w-8 rounded-full border border-border transition-transform duration-200 hover:scale-110 motion-reduce:transition-none ${accent === value ? 'ring-2 ring-foreground ring-offset-2 ring-offset-card' : ''}`}
                      style={{ background: value }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    ['wc-accent', 'Main colour', accent, setAccent],
                    ['wc-bg', 'Background', bg, setBg],
                    ['wc-text', 'Text', text, setText],
                  ].map(([id, label, value, onChange]) => (
                    <div key={id} className="space-y-1">
                      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
                      <input
                        id={id}
                        type="color"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        className="h-9 w-full cursor-pointer rounded-md border border-input bg-background p-1"
                      />
                    </div>
                  ))}
                </div>
                {contrastRatio(bg, text) < 4.5 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    This text may be hard to read on this background. Try a lighter or darker colour.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="wc-font">Font</Label>
                  <select
                    id="wc-font"
                    value={fontChoice}
                    onChange={(e) => setFontChoice(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">Default</option>
                    <optgroup label="Standard fonts">
                      {SYSTEM_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </optgroup>
                    <optgroup label="Google Fonts">
                      {WEB_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </optgroup>
                    <option value={CUSTOM_FONT}>Another font on my website…</option>
                  </select>
                  {fontChoice === CUSTOM_FONT && (
                    <Input aria-label="Font name" value={customFont} maxLength={60} onChange={(e) => setCustomFont(e.target.value)} placeholder="Exact font name" />
                  )}
                </div>
                {format === 'script' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="wc-position">Bubble position</Label>
                    <select
                      id="wc-position"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="right">Bottom right</option>
                      <option value="left">Bottom left</option>
                    </select>
                  </div>
                )}
              </div>
            </section>

            <section className={card}>
              <h3 className="text-base font-semibold text-foreground">{studio ? `Add it to the ${studio.name} website` : 'Add it to your website'}</h3>
              <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Embed format">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={format === f.id}
                    onClick={() => setFormat(f.id)}
                    className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-medium ${format === f.id ? 'border-brand text-brand' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{FORMATS.find((f) => f.id === format).help}</p>
              <pre
                aria-label="Embed code"
                className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-muted/40 p-4 text-xs leading-relaxed text-foreground"
              >{snippet}</pre>
              {studio && !studio.enabled && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  The chat is off for {studio.name}, so it won&apos;t appear on the website until you switch it on above.
                </p>
              )}
              <Button onClick={copy} disabled={!snippet} className="bg-brand text-brand-foreground hover:bg-brand-dark">
                {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied ? 'Copied' : format === 'link' ? 'Copy link' : 'Copy code'}
              </Button>
            </section>
          </div>

          <div className="min-w-0 space-y-4 self-start lg:sticky lg:top-4">
            {studio && (
              <div className={card}>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-foreground">Chat with {agentName} on a test website</h3>
                  <p className="text-xs text-muted-foreground">
                    A pretend {studio.name} website with the live chat on it, in the look you chose. Chats there are real: confirming a number or email sends a real code, creates a lead and can bring up real payment links.
                  </p>
                </div>
                {studio.enabled ? (
                  <a
                    href={testUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open the test website
                  </a>
                ) : (
                  <>
                    <Button variant="outline" disabled>
                      <ExternalLink className="h-4 w-4" />
                      Open the test website
                    </Button>
                    <p className="text-xs text-amber-600 dark:text-amber-400">Switch on the chat for {studio.name} in the studio list first.</p>
                  </>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-foreground">Preview</h3>
              <div className="flex gap-1 rounded-full bg-muted p-1" role="group" aria-label="Preview size">
                {[['desktop', 'Desktop', Monitor], ['phone', 'Phone', Smartphone]].map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={device === id}
                    onClick={() => setDevice(id)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${device === id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border bg-muted/40 shadow-sm" style={{ height: PREVIEW_HEIGHT }}>
              {nextPreview && previewDoc ? (
                <PreviewFrame doc={previewDoc} device={device} />
              ) : (
                <p className="p-6 text-sm text-muted-foreground">
                  {previewError ? 'The preview could not load. The code still works.' : 'Loading…'}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">The preview shows the look only and doesn&apos;t use the AI.</p>
          </div>
        </div>
      )}
    </TabsContent>
  )
}
