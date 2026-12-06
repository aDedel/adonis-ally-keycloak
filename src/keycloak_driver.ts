import type { HttpContext } from '@adonisjs/core/http'
import { Oauth2Driver } from '@adonisjs/ally'
import type {
  AllyDriverContract,
  ApiRequestContract,
  RedirectRequestContract,
} from '@adonisjs/ally/types'

/**
 * Access token returned by Keycloak
 */
export type KeycloakDriverAccessToken = {
  token: string
  type: 'bearer'
  refreshToken?: string
  expiresIn?: number
  expiresAt?: Date
  idToken?: string
}

/**
 * Scopes accepted by Keycloak. Any client scope configured in the realm
 * can be requested, so arbitrary strings are allowed as well.
 */
export type KeycloakDriverScopes = 'openid' | 'profile' | 'email' | 'offline_access' | (string & {})

/**
 * OpenID Connect endpoints exposed by Keycloak, used as the `{action}`
 * placeholder of the `keycloakUrl` template
 */
export type KeycloakEndpoint = 'auth' | 'token' | 'userinfo'

/**
 * Configuration accepted by the Keycloak driver
 */
export type KeycloakDriverConfig = {
  /**
   * Template of the Keycloak OpenID Connect URLs. The `{realm}` and `{action}`
   * placeholders are replaced by the realm name and the endpoint name.
   *
   * Example: http://localhost:8080/realms/{realm}/protocol/openid-connect/{action}
   */
  keycloakUrl?: string
  realm?: string
  clientId: string
  clientSecret: string
  callbackUrl: string
  scopes?: KeycloakDriverScopes[]
  /**
   * Explicit endpoint URLs. They take precedence over the URLs built
   * from `keycloakUrl`.
   */
  authorizeUrl?: string
  accessTokenUrl?: string
  userInfoUrl?: string
}

/**
 * Keycloak driver implementation
 */
export class KeycloakDriver
  extends Oauth2Driver<KeycloakDriverAccessToken, KeycloakDriverScopes>
  implements AllyDriverContract<KeycloakDriverAccessToken, KeycloakDriverScopes>
{
  protected authorizeUrl = ''
  protected accessTokenUrl = ''
  protected userInfoUrl = ''

  protected codeParamName = 'code'
  protected errorParamName = 'error'
  protected stateCookieName = 'keycloak_oauth_state'
  protected stateParamName = 'state'
  protected scopeParamName = 'scope'
  protected scopesSeparator = ' '

  constructor(
    ctx: HttpContext,
    public config: KeycloakDriverConfig
  ) {
    super(ctx, config)

    this.authorizeUrl = config.authorizeUrl || this.buildKeycloakUrl('auth')
    this.accessTokenUrl = config.accessTokenUrl || this.buildKeycloakUrl('token')
    this.userInfoUrl = config.userInfoUrl || this.buildKeycloakUrl('userinfo')

    /**
     * Must be called to read and clear the state set by the redirect request
     */
    this.loadState()
  }

  /**
   * Configure the authorization redirect request
   */
  protected configureRedirectRequest(request: RedirectRequestContract<KeycloakDriverScopes>) {
    request.scopes(this.config.scopes || ['openid'])
    request.param('response_type', 'code')
  }

  /**
   * Find if the user denied access during the redirect
   */
  accessDenied() {
    return this.ctx.request.input(this.errorParamName) === 'access_denied'
  }

  /**
   * Returns the HTTP request with the authorization header set
   */
  protected getAuthenticatedRequest(url: string, token: string) {
    const request = this.httpClient(url)
    request.header('Authorization', `Bearer ${token}`)
    request.header('Accept', 'application/json')
    request.parseAs('json')
    return request
  }

  /**
   * Fetches the user info from the Keycloak userinfo endpoint
   */
  protected async getUserInfo(token: string, callback?: (request: ApiRequestContract) => void) {
    const request = this.getAuthenticatedRequest(this.userInfoUrl, token)
    if (typeof callback === 'function') {
      callback(request)
    }

    const body = await request.get()

    return {
      id: body.sub,
      nickName: body.preferred_username,
      lastName: body.family_name,
      firstName: body.given_name,
      name: body.name,
      email: body.email,
      avatarUrl: body.picture ?? null,
      emailVerificationState: body.email_verified ? ('verified' as const) : ('unverified' as const),
      original: body,
    }
  }

  /**
   * Returns details for the authorized user
   */
  async user(callback?: (request: ApiRequestContract) => void) {
    const token = await this.accessToken(callback)
    const user = await this.getUserInfo(token.token, callback)

    return {
      ...user,
      token,
    }
  }

  /**
   * Finds the user by the access token
   */
  async userFromToken(token: string, callback?: (request: ApiRequestContract) => void) {
    const user = await this.getUserInfo(token, callback)

    return {
      ...user,
      token: { token, type: 'bearer' as const },
    }
  }

  /**
   * Build a Keycloak endpoint URL from the `keycloakUrl` template
   */
  protected buildKeycloakUrl(action: KeycloakEndpoint): string {
    if (!this.config.keycloakUrl) {
      throw new Error('Missing "keycloakUrl" in the keycloak ally config')
    }
    if (!this.config.realm) {
      throw new Error('Missing "realm" in the keycloak ally config')
    }

    return this.config.keycloakUrl.replace('{realm}', this.config.realm).replace('{action}', action)
  }
}

/**
 * Factory to register the Keycloak driver inside "config/ally.ts"
 */
export function keycloak(config: KeycloakDriverConfig): (ctx: HttpContext) => KeycloakDriver {
  return (ctx) => new KeycloakDriver(ctx, config)
}
