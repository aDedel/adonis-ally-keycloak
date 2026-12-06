# Keycloak driver for AdonisJS Ally

A [Keycloak](https://www.keycloak.org/) OAuth2 / OpenID Connect driver for [AdonisJS Ally](https://docs.adonisjs.com/guides/authentication/social-authentication).

| Package version | AdonisJS | `@adonisjs/ally` |
| --------------- | -------- | ---------------- |
| `2.x`           | 6 and 7  | 5 and 6          |
| `1.x`           | 5        | 4                |

> Using AdonisJS 5? Install `@dedel.alex/ally-keycloak@1` and follow the [1.x README](https://github.com/aDedel/adonis-ally-keycloak/tree/v1.0.22#readme).

## Installation

First, install and configure Ally by following the [official guide](https://docs.adonisjs.com/guides/authentication/social-authentication):

```bash
node ace add @adonisjs/ally
```

Then install the Keycloak driver:

```bash
node ace add @dedel.alex/ally-keycloak
```

This adds the `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID` and `KEYCLOAK_CLIENT_SECRET` variables to your `.env` file and to `start/env.ts`.

## Configuration

Register the driver in `config/ally.ts`:

```ts
import env from '#start/env'
import { defineConfig } from '@adonisjs/ally'
import type { InferSocialProviders } from '@adonisjs/ally/types'
import { keycloak } from '@dedel.alex/ally-keycloak'

const allyConfig = defineConfig({
  keycloak: keycloak({
    keycloakUrl: 'http://localhost:8080/realms/{realm}/protocol/openid-connect/{action}',
    realm: env.get('KEYCLOAK_REALM'),
    clientId: env.get('KEYCLOAK_CLIENT_ID'),
    clientSecret: env.get('KEYCLOAK_CLIENT_SECRET'),
    callbackUrl: 'http://localhost:3333/keycloak/callback',
  }),
})

export default allyConfig

declare module '@adonisjs/ally/types' {
  interface SocialProviders extends InferSocialProviders<typeof allyConfig> {}
}
```

### Options

| Option           | Required | Description                                                                                          |
| ---------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `clientId`       | yes      | Keycloak client ID                                                                                   |
| `clientSecret`   | yes      | Keycloak client secret                                                                               |
| `callbackUrl`    | yes      | URL Keycloak redirects to after login                                                                |
| `keycloakUrl`    | \*       | URL template; `{realm}` and `{action}` are replaced to build the `auth`, `token` and `userinfo` URLs |
| `realm`          | \*       | Realm name, used with `keycloakUrl`                                                                  |
| `scopes`         | no       | Requested scopes. Defaults to `['openid']`                                                           |
| `authorizeUrl`   | no       | Explicit authorization endpoint. Overrides the URL built from `keycloakUrl`                          |
| `accessTokenUrl` | no       | Explicit token endpoint. Overrides the URL built from `keycloakUrl`                                  |
| `userInfoUrl`    | no       | Explicit userinfo endpoint. Overrides the URL built from `keycloakUrl`                               |

\* Required unless all three explicit endpoint URLs are given.

## Usage

```ts
import router from '@adonisjs/core/services/router'

router.get('/keycloak/redirect', ({ ally }) => {
  return ally.use('keycloak').redirect()
})

router.get('/keycloak/callback', async ({ ally }) => {
  const keycloak = ally.use('keycloak')

  if (keycloak.accessDenied()) return 'Access was denied'
  if (keycloak.stateMisMatch()) return 'Request expired, please retry'
  if (keycloak.hasError()) return keycloak.getError()

  const user = await keycloak.user()
  return user
})
```

The user object contains `id`, `nickName`, `name`, `firstName`, `lastName`, `email`, `emailVerificationState`, `avatarUrl`, `token` and `original` (the raw userinfo response).

## Upgrading from 1.x

- AdonisJS 6+ is required. The package is now ESM only.
- There is no provider anymore. Remove `@dedel.alex/ally-keycloak` from your providers and delete the `contracts/ally.ts` mapping.
- Register the driver with the `keycloak()` factory in `config/ally.ts` (see above), instead of `driver: 'keycloak'`.
- Import from `@dedel.alex/ally-keycloak` instead of `@dedel.alex/ally-keycloak/build/standalone`.
- `accessDenied()` now checks the standard `access_denied` error code returned by Keycloak.
- `userInfoUrl` from the config is now honored.

## Github project

https://github.com/aDedel/adonis-ally-keycloak
