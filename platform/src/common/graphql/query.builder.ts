import { BadRequestException } from '@nestjs/common';
import { SelectQueryBuilder, ObjectLiteral } from 'typeorm';
import {
  PaginationInput,
  PageInfo,
  encodeCursor,
  decodeCursor,
  getPageSize,
} from './pagination.types';
import { StringFilter, NumberFilter, DateFilter, BooleanFilter } from './filter.types';

type FilterValue = StringFilter | NumberFilter | DateFilter | BooleanFilter;

interface FieldConfig {
  column: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'enum';
}

interface FilterInput {
  AND?: FilterInput[];
  OR?: FilterInput[];
  NOT?: FilterInput;
  [key: string]: FilterValue | FilterInput[] | FilterInput | string | number | undefined;
}

function applyFieldFilter<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  column: string,
  filter: FilterValue,
  paramIndex: { value: number },
): void {
  if (!filter) return;

  // If the filter is a primitive (string, number, boolean), treat it as an equality check
  if (typeof filter !== 'object') {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} = :${param}`, { [param]: filter });
    return;
  }

  const f = filter as Record<string, unknown>;

  if (f.eq !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} = :${param}`, { [param]: f.eq });
  }
  if (f.ne !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} != :${param}`, { [param]: f.ne });
  }
  if (f.gt !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} > :${param}`, { [param]: f.gt });
  }
  if (f.gte !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} >= :${param}`, { [param]: f.gte });
  }
  if (f.lt !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} < :${param}`, { [param]: f.lt });
  }
  if (f.lte !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} <= :${param}`, { [param]: f.lte });
  }
  if (f.in !== undefined && Array.isArray(f.in)) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} IN (:...${param})`, { [param]: f.in });
  }
  if (f.contains !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} ILIKE :${param}`, { [param]: `%${f.contains}%` });
  }
  if (f.startsWith !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} ILIKE :${param}`, { [param]: `${f.startsWith}%` });
  }
  if (f.endsWith !== undefined) {
    const param = `p${paramIndex.value++}`;
    qb.andWhere(`${alias}.${column} ILIKE :${param}`, { [param]: `%${f.endsWith}` });
  }
}

export function applyFilters<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  filter: FilterInput | Record<string, unknown> | undefined,
  allowedFields: Record<string, FieldConfig>,
  paramIndex: { value: number } = { value: 0 },
): void {
  if (!filter) return;

  if (filter.AND && Array.isArray(filter.AND)) {
    for (const condition of filter.AND) {
      applyFilters(qb, alias, condition, allowedFields, paramIndex);
    }
  }

  if (filter.OR && Array.isArray(filter.OR)) {
    const orConditions: string[] = [];
    const orParams: Record<string, unknown> = {};

    for (const condition of filter.OR) {
      const whereParts: string[] = [];

      for (const [fieldName, fieldFilter] of Object.entries(condition)) {
        if (fieldName === 'AND' || fieldName === 'OR' || fieldName === 'NOT') continue;

        const config = allowedFields[fieldName];
        if (!config) continue;

        // Handle primitive values (enum/string/number passed directly)
        if (typeof fieldFilter !== 'object' || fieldFilter === null) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} = :${param}`);
          orParams[param] = fieldFilter;
          continue;
        }

        const ff = fieldFilter as Record<string, unknown>;

        if (ff.eq !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} = :${param}`);
          orParams[param] = ff.eq;
        }
        if (ff.ne !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} != :${param}`);
          orParams[param] = ff.ne;
        }
        if (ff.gt !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} > :${param}`);
          orParams[param] = ff.gt;
        }
        if (ff.gte !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} >= :${param}`);
          orParams[param] = ff.gte;
        }
        if (ff.lt !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} < :${param}`);
          orParams[param] = ff.lt;
        }
        if (ff.lte !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} <= :${param}`);
          orParams[param] = ff.lte;
        }
        if (ff.in !== undefined && Array.isArray(ff.in)) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} IN (:...${param})`);
          orParams[param] = ff.in;
        }
        if (ff.contains !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} ILIKE :${param}`);
          orParams[param] = `%${ff.contains}%`;
        }
        if (ff.startsWith !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} ILIKE :${param}`);
          orParams[param] = `${ff.startsWith}%`;
        }
        if (ff.endsWith !== undefined) {
          const param = `p${paramIndex.value++}`;
          whereParts.push(`${alias}.${config.column} ILIKE :${param}`);
          orParams[param] = `%${ff.endsWith}`;
        }
      }

      if (whereParts.length > 0) {
        orConditions.push(`(${whereParts.join(' AND ')})`);
      }
    }

    if (orConditions.length > 0) {
      qb.andWhere(`(${orConditions.join(' OR ')})`, orParams);
    }
  }

  if (filter.NOT) {
    const notCondition = filter.NOT as FilterInput;
    for (const [fieldName, fieldFilter] of Object.entries(notCondition)) {
      if (fieldName === 'AND' || fieldName === 'OR' || fieldName === 'NOT') continue;

      const config = allowedFields[fieldName];
      if (!config) continue;

      // Handle primitive values (enum/string/number passed directly)
      if (typeof fieldFilter !== 'object' || fieldFilter === null) {
        const param = `p${paramIndex.value++}`;
        qb.andWhere(`${alias}.${config.column} != :${param}`, { [param]: fieldFilter });
        continue;
      }

      const ff = fieldFilter as Record<string, unknown>;

      if (ff.eq !== undefined) {
        const param = `p${paramIndex.value++}`;
        qb.andWhere(`${alias}.${config.column} != :${param}`, { [param]: ff.eq });
      }
      if (ff.in !== undefined && Array.isArray(ff.in)) {
        const param = `p${paramIndex.value++}`;
        qb.andWhere(`${alias}.${config.column} NOT IN (:...${param})`, { [param]: ff.in });
      }
    }
  }

  for (const [fieldName, fieldFilter] of Object.entries(filter)) {
    if (fieldName === 'AND' || fieldName === 'OR' || fieldName === 'NOT') continue;

    const config = allowedFields[fieldName];
    if (!config) continue;

    applyFieldFilter(qb, alias, config.column, fieldFilter as FilterValue, paramIndex);
  }
}

export function applySorting<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  sort: Array<{ field: string; direction?: string }> | undefined,
  allowedFields: Record<string, FieldConfig>,
  defaultSort?: { field: string; direction: string },
): void {
  if (sort && sort.length > 0) {
    for (const s of sort) {
      const config = allowedFields[s.field];
      if (!config) {
        throw new BadRequestException(`Invalid sort field: ${s.field}`);
      }
      const direction = s.direction?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
      qb.addOrderBy(`${alias}.${config.column}`, direction);
    }
  } else if (defaultSort) {
    const config = allowedFields[defaultSort.field];
    if (config) {
      qb.addOrderBy(`${alias}.${config.column}`, defaultSort.direction as 'ASC' | 'DESC');
    }
  }
}

interface Edge<T> {
  node: T;
  cursor: string;
}

interface Connection<T> {
  edges: Edge<T>[];
  pageInfo: PageInfo;
}

export async function buildPaginatedResponse<T extends ObjectLiteral & { id: number }>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  pagination?: PaginationInput,
): Promise<Connection<T>> {
  const limit = getPageSize(pagination);
  const isBackward = !!(pagination?.last || pagination?.before);

  const totalCount = await qb.getCount();

  if (pagination?.after) {
    const afterId = decodeCursor(pagination.after);
    qb.andWhere(`${alias}.id > :afterId`, { afterId });
  }

  if (pagination?.before) {
    const beforeId = decodeCursor(pagination.before);
    qb.andWhere(`${alias}.id < :beforeId`, { beforeId });
  }

  if (isBackward) {
    qb.orderBy(`${alias}.id`, 'DESC');
  } else {
    const orderBys = qb.expressionMap?.orderBys;
    if (!orderBys || Object.keys(orderBys).length === 0) {
      qb.orderBy(`${alias}.id`, 'ASC');
    }
  }

  qb.take(limit + 1);

  let items = await qb.getMany();
  const hasMore = items.length > limit;

  if (hasMore) {
    items = items.slice(0, limit);
  }

  if (isBackward) {
    items.reverse();
  }

  const edges: Edge<T>[] = items.map((item) => ({
    node: item,
    cursor: encodeCursor(item.id),
  }));

  const pageInfo: PageInfo = {
    hasNextPage: isBackward ? !!(pagination?.before) : hasMore,
    hasPreviousPage: isBackward ? hasMore : !!(pagination?.after),
    startCursor: edges.length > 0 ? edges[0].cursor : null,
    endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
    totalCount,
  };

  return { edges, pageInfo };
}