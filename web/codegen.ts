import { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  overwrite: true,
  schema: '../platform/src/schema.gql',
  documents: [
    'src/**/*.{ts,tsx}',
    '!src/generated/**/*',
  ],
  generates: {
    'src/generated/graphql.ts': {
      plugins: [
        'typescript',
        'typescript-operations',
        'typescript-react-query',
      ],
      config: {
        withHooks: true,
        withHOC: false,
        withComponent: false,
        reactQueryVersion: 5,
        addInfiniteQuery: true,
        scalars: {
          DateTime: 'Date',
          JSON: 'Record<string, any>',
        },
        namingConvention: {
          typeNames: 'PascalCase',
          enumValues: 'PascalCase',
          transformUnderscore: true,
        },
        avoidOptionals: {
          field: true,
          inputValue: false,
          object: false,
        },
        skipTypename: false,
        dedupeOperationSuffix: true,
      },
    },
    'src/generated/schema.json': {
      plugins: ['introspection'],
    },
  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
