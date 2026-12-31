import { DARK, LIGHT, isDark } from '@/lib/embed-style'

const escapeAttr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The look, minus anything still at its default, so an untouched embed stays short. */
function customised({ title = '', greeting = '', accent = '', bg = LIGHT.bg, text = LIGHT.text, font = '', position = 'right' }) {
  const dark = isDark(bg)
  const defaults = dark ? DARK : LIGHT
  return {
    title: title.trim(),
    greeting: greeting.trim(),
    accent,
    bg: bg !== defaults.bg ? bg : '',
    text: text !== defaults.text ? text : '',
    font,
    theme: dark ? 'dark' : '',
    position: position === 'left' ? 'left' : '',
  }
}

const entries = (options) => Object.entries(options).filter(([, value]) => value)

/** The code one studio pastes on its own website. A frame or link has no bubble to place. */
export function buildChatEmbed({ base, format, locationId, ...look }) {
  if (!locationId) return ''
  const options = customised(look)
  if (format === 'link' || format === 'iframe') {
    delete options.position
    const query = new URLSearchParams(entries(options)).toString()
    const page = `${base}/page/${locationId}${query ? `?${query}` : ''}`
    if (format === 'link') return page
    return `<iframe src="${escapeAttr(page)}" title="Chat with us" style="width:100%;height:600px;border:0" loading="lazy"></iframe>`
  }
  const attrs = entries({ location: locationId, ...options })
    .map(([key, value]) => `data-${key}="${escapeAttr(value)}"`)
    .join(' ')
  return `<div data-cadance-chat ${attrs}></div>\n<script src="${base}/widget.js" async></script>`
}

// A plain stand-in for the studio's website, so the bubble is seen where it will live.
const SAMPLE_SITE = `<div class="site" aria-hidden="true"><nav><b></b><i></i><i></i><i></i></nav><h1></h1><h1 class="s"></h1><p></p><p class="s"></p><div class="row"><div></div><div></div><div></div></div></div>`
const SAMPLE_CSS = '.site{padding:32px 36px;max-width:960px;margin:auto}.site *{border-radius:8px;background:#e4e2df}.site nav,.site .row{display:flex;gap:18px;align-items:center;background:none}.site nav b{width:92px;height:18px;margin-right:auto;background:#cfccc7}.site nav i{width:44px;height:10px}.site h1{height:38px;width:72%;margin:64px 0 12px;background:#d8d5d0}.site h1.s{width:46%;margin:0 0 26px}.site p{height:12px;width:58%;margin:0 0 10px}.site p.s{width:40%}.site .row{margin-top:52px}.site .row div{flex:1;height:210px;border-radius:14px}'

/**
 * A page for the preview frame, from the same snippet a studio pastes so the two can't drift.
 * data-preview keeps the widget offline: it creates no lead and never calls the AI.
 * The widget's code goes in as text because browsers won't let a sandboxed frame load a script
 * from localhost, which left the preview empty in development.
 */
export function buildChatPreviewDoc({ base, format, locationId, studioName, agentName, widgetCode, ...look }) {
  if (!locationId || !widgetCode) return ''
  const inline = format !== 'script'
  const snippet = buildChatEmbed({
    base,
    format: 'script',
    locationId,
    ...look,
  })
  // Offline, the widget can't look these two up.
  const names = entries({ agent: agentName, studio: studioName }).map(([key, value]) => `data-${key}="${escapeAttr(value)}" `).join('')
  const body = snippet
    .replace('<div data-cadance-chat ', `<div data-cadance-chat data-preview ${names}${inline ? 'data-mode="inline" style="height:100%" ' : ''}`)
    // A function, so a "$" in the code isn't read as a replacement pattern.
    .replace(/<script src=[^>]*><\/script>/, () => `<script>${widgetCode.replace(/<\/script/gi, '<\\/script')}</script>`)
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{height:100%;margin:0;background:#f7f6f4;overflow:hidden}${inline ? '' : SAMPLE_CSS}</style></head><body>${inline ? '' : SAMPLE_SITE}${body}</body></html>`
}

/** Link to the pretend studio site with these same settings, for trying the live chat. */
export function buildChatTestUrl({ locationId, ...look }) {
  if (!locationId) return ''
  return `/chat-test?${new URLSearchParams([['location', locationId], ...entries(customised(look))])}`
}

/** The widget's attributes, back from that link. */
export function chatWidgetAttrs(search) {
  const params = new URLSearchParams(search)
  const attrs = { 'data-location': params.get('location') || '' }
  for (const key of ['title', 'greeting', 'accent', 'bg', 'text', 'font', 'theme', 'position']) {
    if (params.get(key)) attrs[`data-${key}`] = params.get(key)
  }
  return attrs
}
