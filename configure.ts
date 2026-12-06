import type ConfigureCommand from '@adonisjs/core/commands/configure'

/**
 * Called by "node ace configure @dedel.alex/ally-keycloak"
 * (or "node ace add @dedel.alex/ally-keycloak")
 */
export async function configure(command: ConfigureCommand) {
  const codemods = await command.createCodemods()

  await codemods.defineEnvVariables({
    KEYCLOAK_REALM: 'master',
    KEYCLOAK_CLIENT_ID: '',
    KEYCLOAK_CLIENT_SECRET: '',
  })

  await codemods.defineEnvValidations({
    leadingComment: 'Variables for configuring the keycloak ally driver',
    variables: {
      KEYCLOAK_REALM: 'Env.schema.string()',
      KEYCLOAK_CLIENT_ID: 'Env.schema.string()',
      KEYCLOAK_CLIENT_SECRET: 'Env.schema.string()',
    },
  })

  command.logger.info(
    'Register the driver in "config/ally.ts" using the "keycloak" factory from "@dedel.alex/ally-keycloak"'
  )
}
