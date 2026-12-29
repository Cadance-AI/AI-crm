export const ANY_SESSION_SERVICE = 'any'

const SERVICE_TYPE_FOR_SESSION = {
  lesson: 'group',
  private: 'private',
  trial: 'intro',
}

/** A new service filter starts on "Any service". */
export function sessionServiceDefault(field, operator, fallback) {
  return field === 'session.serviceID' && operator === 'in' ? [ANY_SESSION_SERVICE] : fallback
}

export function usesSessionServices(conditions = []) {
  return Array.isArray(conditions) && conditions.some((c) => c?.field === 'session.serviceID')
}

const valuesOf = (value) => (Array.isArray(value) ? value : value ? [value] : [])

/** Session types selected in these conditions, or null when type is not restricted. */
export function selectedSessionTypes(conditions = []) {
  const types = (conditions || [])
    .filter((c) => c?.field === 'session.type' && (c.operator === 'in' || c.operator === 'eq'))
    .flatMap((c) => valuesOf(c.value))
  return types.length ? [...new Set(types)] : null
}

function serviceType(service) {
  if (service?.type) return service.type
  return service?.isGroup ? 'group' : 'private'
}

export function sessionServiceOptions(services = [], sessionTypes = null, selected = []) {
  const allowed = sessionTypes ? new Set(sessionTypes.map((t) => SERVICE_TYPE_FOR_SESSION[t]).filter(Boolean)) : null
  const chosen = new Set(valuesOf(selected).map(String))
  return (services || [])
    .filter((s) => chosen.has(String(s._id)) || (s.isActive !== false && (!allowed || allowed.has(serviceType(s)))))
    .map((s) => ({ value: String(s._id), label: s.serviceName || s.serviceCode || String(s._id) }))
}
