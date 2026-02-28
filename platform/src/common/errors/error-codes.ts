/**
 * Códigos de erro padronizados para GraphQL
 * Cada código mapeia para um tipo específico de erro
 */
export enum ErrorCode {
  // Validação
  VALIDATION_ERROR = 'VALIDATION_ERROR',

  // Autenticação e Autorização
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',

  // Recursos
  NOT_FOUND = 'NOT_FOUND',

  // Regras de negócio
  BUSINESS_ERROR = 'BUSINESS_ERROR',

  // Erro interno
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

/**
 * Mensagens padrão em pt-BR para cada código de erro
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.VALIDATION_ERROR]: 'Erro de validação nos dados enviados',
  [ErrorCode.UNAUTHORIZED]: 'Não autenticado. Faça login para continuar',
  [ErrorCode.FORBIDDEN]: 'Acesso negado. Você não tem permissão para esta ação',
  [ErrorCode.NOT_FOUND]: 'Recurso não encontrado',
  [ErrorCode.BUSINESS_ERROR]: 'Erro na regra de negócio',
  [ErrorCode.INTERNAL_ERROR]: 'Erro interno do servidor',
};
