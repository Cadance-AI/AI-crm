import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

describe('platform session isolation', () => {
  it('stores the owner panel session under a different key from the studio session', () => {
    const platform = readFileSync(path.resolve('lib/platformApi.js'), 'utf8')
    const studio = readFileSync(path.resolve('lib/auth.js'), 'utf8')
    expect(platform).toContain("cadance_platform_session")
    expect(studio).toContain('crm_user_session')
    expect(platform).not.toContain('crm_user_session')
    expect(platform).toContain("/platform/login")
    expect(platform).not.toContain("logout()")
  })
})
