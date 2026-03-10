'use client';

import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { Observable } from 'rxjs';

const GRAPHQL_URL = process.env.NEXT_PUBLIC_GRAPHQL_URL || '/graphql';

const httpLink = createHttpLink({
  uri: GRAPHQL_URL,
});

const authLink = setContext((_, { headers }) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

// Track whether a token refresh is in progress to avoid concurrent refreshes
let isRefreshing = false;
let pendingRequests: Array<() => void> = [];

function resolvePendingRequests() {
  pendingRequests.forEach((callback) => callback());
  pendingRequests = [];
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
  if (!refreshToken) return null;

  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `
          mutation RefreshToken($input: RefreshTokenInput!) {
            refreshToken(input: $input) {
              accessToken
              refreshToken
            }
          }
        `,
        variables: { input: { token: refreshToken } },
      }),
    });

    const data = await response.json();

    if (data.errors || !data.data?.refreshToken) {
      return null;
    }

    const { accessToken, refreshToken: newRefreshToken } = data.data.refreshToken;
    localStorage.setItem('token', accessToken);
    localStorage.setItem('refresh_token', newRefreshToken);
    return accessToken;
  } catch {
    return null;
  }
}

function clearAuthAndRedirect() {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user_data');
  window.location.href = '/admin/login';
}

const errorLink = new ErrorLink(({ error, operation, forward }) => {
  if (typeof window === 'undefined') return;

  // Check for network-level 401 errors
  if ('statusCode' in error && (error as any).statusCode === 401) {
    clearAuthAndRedirect();
    return;
  }

  // Check for GraphQL auth errors (UNAUTHENTICATED or UNAUTHORIZED = 401)
  if (!CombinedGraphQLErrors.is(error)) return;

  const hasAuthError = error.errors.some(
    (err) => {
      const code = err.extensions?.code as string;
      const statusCode = err.extensions?.statusCode as number;
      return code === 'UNAUTHENTICATED' || code === 'UNAUTHORIZED' || statusCode === 401;
    }
  );

  if (!hasAuthError) return;

  // If already refreshing, queue this request
  if (isRefreshing) {
    return new Observable((observer) => {
      pendingRequests.push(() => {
        const token = localStorage.getItem('token');
        const oldHeaders = operation.getContext().headers;
        operation.setContext({
          headers: {
            ...oldHeaders,
            authorization: token ? `Bearer ${token}` : '',
          },
        });
        forward(operation).subscribe(observer);
      });
    });
  }

  isRefreshing = true;

  return new Observable((observer) => {
    refreshAccessToken()
      .then((newToken) => {
        if (!newToken) {
          clearAuthAndRedirect();
          observer.error(error);
          return;
        }

        // Update the failed operation's headers
        const oldHeaders = operation.getContext().headers;
        operation.setContext({
          headers: {
            ...oldHeaders,
            authorization: `Bearer ${newToken}`,
          },
        });

        // Resolve any queued requests
        resolvePendingRequests();

        // Retry the original operation
        forward(operation).subscribe(observer);
      })
      .catch(() => {
        clearAuthAndRedirect();
        observer.error(error);
      })
      .finally(() => {
        isRefreshing = false;
      });
  });
});

export const apolloClient = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          geofences: {
            merge(existing = [], incoming) {
              return incoming;
            },
          },
        },
      },
    },
  }),
  defaultOptions: {
    watchQuery: {
      fetchPolicy: 'cache-and-network',
    },
  },
});
