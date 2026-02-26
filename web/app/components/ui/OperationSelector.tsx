'use client';

interface Operation {
  id: string;
  name: string;
}

interface OperationSelectorProps {
  operations: Operation[];
  selectedOperationId: string | null;
  onSelectOperation: (operationId: string) => void;
  loading?: boolean;
}

/**
 * Operation Selector Component
 * Dropdown to select an operation and load its geofences
 */
export function OperationSelector({
  operations,
  selectedOperationId,
  onSelectOperation,
  loading = false,
}: OperationSelectorProps) {
  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <label 
        htmlFor="operation-select" 
        className="block text-sm font-semibold text-gray-800 uppercase tracking-wide mb-2"
      >
        Operação
      </label>
      <div className="relative">
        <select
          id="operation-select"
          value={selectedOperationId || ''}
          onChange={(e) => onSelectOperation(e.target.value)}
          disabled={loading || operations.length === 0}
          className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md border disabled:bg-gray-100 disabled:text-gray-500"
        >
          <option value="">
            {operations.length === 0 
              ? 'Nenhuma operação disponível' 
              : 'Selecione uma operação'}
          </option>
          {operations.map((operation) => (
            <option key={operation.id} value={operation.id}>
              {operation.name}
            </option>
          ))}
        </select>
        {loading && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
      </div>
      
      {selectedOperationId && (
        <p className="mt-2 text-xs text-gray-500">
          Geocercas serão carregadas automaticamente
        </p>
      )}
    </div>
  );
}
