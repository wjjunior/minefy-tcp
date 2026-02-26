'use client';

import { ApolloError } from '@apollo/client';

/**
 * Error types for GraphQL operations
 */
export type GraphQLErrorType =
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'VALIDATION_ERROR'
  | 'DUPLICATE_ERROR'
  | 'SERVER_ERROR'
  | 'UNAUTHENTICATION_ERROR'
  | 'UNKNOWN_ERROR';

/**
 * User-friendly error message mapping
 */
export const ERROR_MESSAGES: Record<GraphQLErrorType, string> = {
  NETWORK_ERROR: 'Falha na conexão. Verifique sua internet.',
  TIMEOUT_ERROR: 'Operação demorou muito. Tente novamente.',
  VALIDATION_ERROR: 'Dados inválidos. Corrija os erros acima.',
  DUPLICATE_ERROR: 'Geocerca com este nome já existe.',
  SERVER_ERROR: 'Erro no servidor. Tente novamente.',
  UNAUTHENTICATION_ERROR: 'Sessão expirada. Faça login novamente.',
  UNKNOWN_ERROR: 'Ocorreu um erro inesperado. Tente novamente.',
};

/**
 * Extract error type from Apollo error
 */
export function extractErrorType(error: ApolloError | Error | null | undefined): GraphQLErrorType {
  if (!error) return 'UNKNOWN_ERROR';

  // Check for ApolloError
  if (error instanceof ApolloError) {
    // Network error
    if (error.networkError) {
      // Check for timeout
      if (error.networkError.message?.toLowerCase().includes('timeout')) {
        return 'TIMEOUT_ERROR';
      }
      return 'NETWORK_ERROR';
    }

    // GraphQL errors
    if (error.graphQLErrors && error.graphQLErrors.length > 0) {
      const firstError = error.graphQLErrors[0];
      const message = firstError.message?.toLowerCase() || '';
      const extensions = firstError.extensions || {};
      const code = extensions.code as string || '';

      // Check for specific error patterns
      if (code === 'UNAUTHENTICATED' || message.includes('unauthenticated') || message.includes('não autorizado')) {
        return 'UNAUTHENTICATION_ERROR';
      }

      if (code === 'VALIDATION_FAILED' || message.includes('validation') || message.includes('inválido')) {
        return 'VALIDATION_ERROR';
      }

      if (code === 'DUPLICATE_ENTRY' || message.includes('duplicate') || message.includes('já existe') || message.includes('already exists')) {
        return 'DUPLICATE_ERROR';
      }

      if (code === 'INTERNAL_SERVER_ERROR' || message.includes('server error')) {
        return 'SERVER_ERROR';
      }
    }
  }

  // Check for generic Error
  const message = error.message?.toLowerCase() || '';
  
  if (message.includes('network') || message.includes('fetch') || message.includes('failed to fetch')) {
    return 'NETWORK_ERROR';
  }

  if (message.includes('timeout')) {
    return 'TIMEOUT_ERROR';
  }

  if (message.includes('already exists') || message.includes('já existe') || message.includes('duplicate')) {
    return 'DUPLICATE_ERROR';
  }

  return 'UNKNOWN_ERROR';
}

/**
 * Get user-friendly error message
 */
export function getUserFriendlyErrorMessage(error: ApolloError | Error | null | undefined): string {
  if (!error) return ERROR_MESSAGES.UNKNOWN_ERROR;
  
  const errorType = extractErrorType(error);
  return ERROR_MESSAGES[errorType];
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: ApolloError | Error | null | undefined): boolean {
  if (!error) return false;
  
  const errorType = extractErrorType(error);
  return ['NETWORK_ERROR', 'TIMEOUT_ERROR', 'SERVER_ERROR'].includes(errorType);
}

/**
 * Retry wrapper for async functions
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    retryDelay?: number;
    onRetry?: (attempt: number, error: Error) => void;
  } = {}
): Promise<T> {
  const { maxRetries = 3, retryDelay = 1000, onRetry } = options;
  
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry if it's not a retryable error
      if (!isRetryableError(lastError)) {
        throw lastError;
      }
      
      // Don't retry on the last attempt
      if (attempt < maxRetries) {
        onRetry?.(attempt + 1, lastError);
        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, retryDelay * Math.pow(2, attempt)));
      }
    }
  }
  
  throw lastError!;
}
