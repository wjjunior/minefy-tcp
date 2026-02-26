'use client';

import { ApolloProvider } from '@apollo/client/react/index.js';
import { apolloClient } from '../lib/apollo-client';

interface ApolloProviderProps {
  children: React.ReactNode;
}

/**
 * Apollo Provider Wrapper
 * Provides Apollo Client to the React component tree
 */
export function ApolloProviderWrapper({ children }: ApolloProviderProps) {
  return <ApolloProvider client={apolloClient}>{children}</ApolloProvider>;
}
