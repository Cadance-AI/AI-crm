export const TRIAL_LOCKED_EVENT = 'cadance-trial-locked'
export const TRIAL_STUDIO_ADDED_EVENT = 'cadance-trial-studio-added'
export const UPGRADE_PATH = '/upgrade'
export const TRY_KIRA_PATH = '/ai-automation/try-kira'

const DAY_MS = 24 * 60 * 60 * 1000

export function trialDaysLeft(trialEndsAt, now = Date.now()) {
  if (!trialEndsAt) return null
  const left = new Date(trialEndsAt).getTime() - now
  if (Number.isNaN(left)) return null
  return left > 0 ? Math.ceil(left / DAY_MS) : 0
}

export function trialCountdownText(days) {
  if (days == null) return 'Free trial'
  if (days <= 0) return 'Trial ended'
  return `${days} ${days === 1 ? 'day' : 'days'} left`
}

/** Only the server decides that a trial has ended, so a wrong device clock cannot lock anyone out. */
export function isTrialLocked(status) {
  return Boolean(status?.trial && status.expired)
}

export function trialErrorCode(res) {
  return res?.errorData?.code || null
}

/** A readable message for a failed request. */
export function trialErrorMessage(res, fallback = 'Something went wrong. Please try again.') {
  if (!res?.status) return 'Could not reach Cadance. Check your connection and try again.'
  if (res.status >= 500 && !res.errorData?.code) return fallback
  return res.error || fallback
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
