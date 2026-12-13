import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { JWTVerifyGetKey } from 'jose'

type AccessConfig = {
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  ACCESS_EMAIL?: string
}

const keySets = new Map<string, JWTVerifyGetKey>()

export const isLocalDevelopment = (
  request: Request,
  isDevelopment = import.meta.env.DEV
): boolean =>
  isDevelopment === true && ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)

// MCP's bearer token does not establish an Access identity; this app verifies signed owner JWTs.
export const hasOwnerAccess = async (
  request: Request,
  config: AccessConfig,
  getKey?: JWTVerifyGetKey
): Promise<boolean> => {
  const domain = config.ACCESS_TEAM_DOMAIN ?? ''
  const audience = config.ACCESS_AUD ?? ''
  const email = config.ACCESS_EMAIL ?? ''
  if (
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(domain) ||
    !audience.trim() ||
    !email.trim()
  ) {
    return false
  }

  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return false

  try {
    const issuer = `https://${domain}`
    let keys = getKey ?? keySets.get(domain)
    if (!keys) {
      keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))
      keySets.set(domain, keys)
    }
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer,
      audience,
      requiredClaims: ['exp', 'email'],
    })
    return payload.email === email
  } catch {
    return false
  }
}
