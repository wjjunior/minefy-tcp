import { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  overwrite: true,
  schema: '../platform/src/schema.gql',
  generates: {
    'src/generated/graphql.ts': {
      plugins: [
        'typescript',
      ],
      config: {
        scalars: {
          DateTime: 'Date',
          JSON: 'Record<string, any>',
        },
        namingConvention: 'keep',
        avoidOptionals: {
          field: true,
          inputValue: false,
          object: false,
        },
        skipTypename: false,
      },
    },

  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
