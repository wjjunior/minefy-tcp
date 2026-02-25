import { AsyncLocalStorage } from 'async_hooks';

export interface TenantStore {
  tenantId: number | null;
  role: string;
  userId: number;
}

const storage = new AsyncLocalStorage<TenantStore>();

export const TenantContext = {
  run: <T>(store: TenantStore, fn: () => T): T => storage.run(store, fn),
  get: (): TenantStore | undefined => storage.getStore(),
  getTenantId: (): number | null => storage.getStore()?.tenantId ?? null,
  getRole: (): string | undefined => storage.getStore()?.role,
  getUserId: (): number | undefined => storage.getStore()?.userId,
  isSuperAdmin: (): boolean => storage.getStore()?.role === 'super_admin',
};
