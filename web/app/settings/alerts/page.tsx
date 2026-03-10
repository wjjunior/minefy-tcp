'use client';

import { useState, useCallback } from 'react';
import { useQuery } from '@apollo/client/react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { AlertRulesList, AlertRuleWizard, DeleteConfirmationModal } from './components';
import { useAlertRules } from './hooks/useAlertRules';
import { AlertRule, AlertRuleType, AlertVehicleScope, AlertRuleStatus } from './types/alert-rules';
import { OperationSelector } from '@/app/components/ui/OperationSelector';
import { GET_MY_OPERATIONS } from '@/app/lib/graphql';

/**
 * Alert Rules Configuration Page
 * MNY-102: Configuração de Regras (Frontend)
 *
 * Features:
 * - List of alert rules for the selected operation
 * - Create new rule wizard (6 steps)
 * - Edit existing rule
 * - Toggle active/inactive status inline
 * - Delete with confirmation
 * - Responsive design
 */
export default function AlertRulesSettingsPage() {
  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [deletingRule, setDeletingRule] = useState<AlertRule | null>(null);
  const [togglingIds, setTogglingIds] = useState<string[]>([]);

  const {
    alertRules,
    pagination,
    loading,
    error,
    hasMore,
    loadMore,
    createAlertRule,
    updateAlertRule,
    deleteAlertRule,
    toggleAlertRule,
    creating,
    updating,
    deleting,
    toggling,
    refetch,
  } = useAlertRules({
    operationId: selectedOperationId,
    pageSize: 20,
  });

  const handleOperationSelect = useCallback((operationId: string) => {
    setSelectedOperationId(operationId);
  }, []);

  const handleCreateClick = useCallback(() => {
    setEditingRule(null);
    setIsWizardOpen(true);
  }, []);

  const handleEditClick = useCallback((rule: AlertRule) => {
    setEditingRule(rule);
    setIsWizardOpen(true);
  }, []);

  const handleWizardClose = useCallback(() => {
    setIsWizardOpen(false);
    setEditingRule(null);
  }, []);

  const handleWizardSubmit = useCallback(
    async (data: {
      type: AlertRuleType;
      params: Record<string, unknown>;
      vehicleScope: AlertVehicleScope;
      vehicleIds?: string[] | null;
      channels: string[];
      activeHours?: Record<string, unknown> | null;
      cooldownMin: number;
      status: AlertRuleStatus;
    }) => {
      try {
        if (!selectedOperationId) {
          toast.error('Selecione uma operação primeiro');
          return;
        }

        if (editingRule) {
          await updateAlertRule(editingRule.id, data);
          toast.success('Regra atualizada com sucesso');
        } else {
          await createAlertRule({
            ...data,
            operationId: selectedOperationId,
          });
          toast.success('Regra criada com sucesso');
        }
        setIsWizardOpen(false);
        setEditingRule(null);
      } catch (err) {
        console.error('Error saving alert rule:', err);
        toast.error('Erro ao salvar regra. Tente novamente.');
      }
    },
    [selectedOperationId, editingRule, createAlertRule, updateAlertRule]
  );

  const handleDeleteClick = useCallback((rule: AlertRule) => {
    setDeletingRule(rule);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deletingRule) return;

    try {
      await deleteAlertRule(deletingRule.id);
      toast.success('Regra excluída com sucesso');
      setDeletingRule(null);
    } catch (err) {
      console.error('Error deleting alert rule:', err);
      toast.error('Erro ao excluir regra. Tente novamente.');
    }
  }, [deletingRule, deleteAlertRule]);

  const handleDeleteCancel = useCallback(() => {
    setDeletingRule(null);
  }, []);

  const handleToggle = useCallback(
    async (rule: AlertRule, active: boolean) => {
      setTogglingIds((prev) => [...prev, rule.id]);
      try {
        await toggleAlertRule(rule.id, active);
        toast.success(active ? 'Regra ativada' : 'Regra desativada');
      } catch (err) {
        console.error('Error toggling alert rule:', err);
        toast.error('Erro ao alterar status. Tente novamente.');
      } finally {
        setTogglingIds((prev) => prev.filter((id) => id !== rule.id));
      }
    },
    [toggleAlertRule]
  );

  const isWizardLoading = creating || updating;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between h-auto sm:h-16 py-4 sm:py-0 gap-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Configuração de Alertas</h1>
              <p className="text-sm text-muted-foreground hidden sm:block">
                Gerencie as regras de monitoramento da operação
              </p>
            </div>

            <div className="flex items-center gap-3">
              {error && (
                <div className="text-sm text-red-600 bg-red-50 px-3 py-1 rounded">
                  Erro ao carregar
                </div>
              )}

              <Button
                onClick={handleCreateClick}
                disabled={!selectedOperationId || loading}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Nova Regra
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Operation Selector */}
        <div className="mb-6">
          <OperationSelector
            operations={operations}
            selectedOperationId={selectedOperationId}
            onSelectOperation={handleOperationSelect}
            loading={loading}
          />
        </div>

        {selectedOperationId ? (
          <div className="space-y-6">
            <AlertRulesList
              rules={alertRules}
              loading={loading}
              onEdit={handleEditClick}
              onDelete={handleDeleteClick}
              onToggle={handleToggle}
              togglingIds={togglingIds}
            />

            {/* Load More */}
            {hasMore && (
              <div className="flex justify-center py-4">
                <Button
                  variant="outline"
                  onClick={loadMore}
                  disabled={loading}
                >
                  {loading ? 'Carregando...' : 'Carregar mais'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
            <div className="mx-auto h-16 w-16 text-gray-300">
              <svg
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-medium text-gray-900">
              Selecione uma operação
            </h3>
            <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
              Escolha uma operação acima para visualizar e gerenciar as regras de alerta.
            </p>
          </div>
        )}
      </main>

      {/* Wizard */}
      <AlertRuleWizard
        isOpen={isWizardOpen}
        onClose={handleWizardClose}
        onSubmit={handleWizardSubmit}
        initialData={editingRule}
        operationId={selectedOperationId || ''}
        isLoading={isWizardLoading}
      />

      {/* Delete Confirmation */}
      <DeleteConfirmationModal
        isOpen={!!deletingRule}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        isDeleting={deleting}
      />
    </div>
  );
}
