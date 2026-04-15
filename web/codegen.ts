import { CodegenConfig } from '@graphql-codegen/cli';

// Documents glob is intentionally narrow: trips.ts and admin/graphql/mutations.ts
// reference schema pieces (TripsFilterInput, updateOperationGeofence, ...) that
// the checked-in platform/src/schema.gql snapshot has not yet exported, and
// several hooks share operation names (GetVehicles, GetGeofences, ...) which
// would collide under typescript-operations. Expand the glob once the schema
// snapshot is refreshed and the duplicates are renamed.
const config: CodegenConfig = {
  overwrite: true,
  schema: '../platform/src/schema.gql',
  documents: ['app/alerts/hooks/useAlerts.ts'],
  ignoreNoDocuments: true,
  generates: {
    'src/generated/graphql.ts': {
      plugins: ['typescript', 'typescript-operations'],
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
        preResolveTypes: true,
        omitOperationSuffix: false,
      },
    },
  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
