import { cn } from '@/lib/utils'

const CHANNEL_TABS = ['E-mail', 'SMS', 'Call']
export const WEB_CHAT_TAB = 'Website chat'

/** The website chat tab only appears for people who have used it. */
export default function ConversationChannelTabs({ activeTab, onTabChange, showWebChat = false }) {
  const tabs = showWebChat ? [WEB_CHAT_TAB, ...CHANNEL_TABS] : CHANNEL_TABS
  return (
    <div className="mt-3 flex items-center gap-2 text-xs overflow-x-auto scrollbar-hide">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => onTabChange(tab)}
          className={cn(
            'px-3 py-1 rounded-md text-sm transition-colors shrink-0',
            activeTab === tab
              ? 'bg-[color:var(--studio-primary-light)] dark:bg-primary/15 text-[color:var(--studio-primary)]'
              : 'text-muted-foreground hover:bg-muted'
          )}
        >
          {tab}
        </button>
      ))}
    </div>
  )
}
