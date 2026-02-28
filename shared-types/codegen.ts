import { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  overwrite: true,
  schema: '../platform/src/schema.gql',
  generates: {
    'src/graphql.ts': {
      plugins: [
        'typescript',
      ],
      config: {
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
        enumsAsTypes: true,
      },
    },
  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
