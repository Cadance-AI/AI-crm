export const DEMO_MESSAGE_MAX = 600

export function mergeDemoUsage(previous, next) {
  if (!next?.chat || !next?.voice) return previous
  if (!previous) return next
  // Replies can arrive out of order; finished chats only go up.
  return { ...next, chat: previous.chat.used > next.chat.used ? previous.chat : next.chat }
}

export function demoHistory(messages) {
  return messages
    .filter((message) => message.text)
    .slice(-12)
    .map(({ role, text }) => ({ role, text: text.slice(0, 1200) }))
}
