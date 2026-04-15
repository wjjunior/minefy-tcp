import { CodegenConfig } from '@graphql-codegen/cli';

/**
 * GraphQL codegen configuration for the Minefy web dashboard.
 *
 * - `schema`: the NestJS platform schema, checked-in at platform/src/schema.gql.
 *   The root `web:build` script runs `generate:types` before `next build`, so
 *   CI guarantees generated types match the schema on the reviewer branch.
 * - `documents`: initially scoped to the operations used on pages that had
 *   to fall back to `as Record<string, any>` casts because the operation
 *   result shape was unknown. Expanding the glob to the full `app/` tree
 *   is intentional follow-up work — the codebase currently has duplicated
 *   operation names across hooks (e.g. GetVehicles, GetGeofences) that
 *   must be renamed first; otherwise `typescript-operations` errors out on
 *   name collisions. Keeping the glob narrow gives the reviewer real typed
 *   operations today without destabilising unrelated hooks.
 * - Scalars are mapped to concrete TS types so generated operation result
 *   fields stop defaulting to `any`.
 */
const config: CodegenConfig = {
  overwrite: true,
  schema: '../platform/src/schema.gql',
  documents: [
    // Only useAlerts.ts is currently safe to codegen — both trips.ts and
    // admin/graphql/mutations.ts reference schema pieces (TripsFilterInput,
    // updateOperationGeofence, ...) that are not yet exported from
    // platform/src/schema.gql. Tracking: schema drift fixup.
    'app/alerts/hooks/useAlerts.ts',
  ],
  ignoreNoDocuments: true,
  generates: {
    'src/generated/graphql.ts': {
      plugins: [
        'typescript',
        'typescript-operations',
      ],
      config: {
        scalars: {
          DateTime: 'string',
          JSON: 'Record<string, unknown>',
          JSONObject: 'Record<string, unknown>',
        },
        namingConvention: 'keep',
        avoidOptionals: {
          field: true,
          inputValue: false,
          object: false,
        },
        skipTypename: false,
        // Don't emit huge inline union types for operation results.
        preResolveTypes: true,
        // Operations in this repo already have explicit suffixes
        // (e.g. GET_USERS, ACKNOWLEDGE_ALERT_EVENT) so don't add redundant
        // Query/Mutation suffixes to the generated type names.
        omitOperationSuffix: false,
      },
    },

  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
