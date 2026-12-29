import { formatDuration } from '@/lib/trial'

function Meter({ label, value, used, limit }) {
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">{value}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export default function DemoUsageMeters({ usage }) {
  const { chat, voice } = usage
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Meter label="Demo chats" value={`${chat.used} of ${chat.limit} used`} used={chat.used} limit={chat.limit} />
      <Meter label="Demo voice" value={`${formatDuration(voice.usedSeconds)} of ${formatDuration(voice.limitSeconds)} used`} used={voice.usedSeconds} limit={voice.limitSeconds} />
    </div>
  )
}
