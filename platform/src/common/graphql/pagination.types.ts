import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Min, Max } from 'class-validator';

@ObjectType()
export class PageInfo {
  @Field(() => Boolean)
  hasNextPage!: boolean;

  @Field(() => Boolean)
  hasPreviousPage!: boolean;

  @Field(() => String, { nullable: true })
  startCursor?: string | null;

  @Field(() => String, { nullable: true })
  endCursor?: string | null;

  @Field(() => Int)
  totalCount!: number;
}

@InputType()
export class PaginationInput {
  @Field(() => Int, { nullable: true, description: 'Number of items to return from the start' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  first?: number;

  @Field(() => String, { nullable: true, description: 'Cursor to paginate forward from' })
  @IsOptional()
  @IsString()
  after?: string;

  @Field(() => Int, { nullable: true, description: 'Number of items to return from the end' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  last?: number;

  @Field(() => String, { nullable: true, description: 'Cursor to paginate backward from' })
  @IsOptional()
  @IsString()
  before?: string;
}

export enum SortDirection {
  ASC = 'ASC',
  DESC = 'DESC',
}

@InputType()
export class SortInput {
  @Field(() => String, { description: 'Field name to sort by' })
  field!: string;

  @Field(() => String, { defaultValue: 'ASC', description: 'Sort direction: ASC or DESC' })
  direction!: string;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export function encodeCursor(id: number): string {
  return Buffer.from(`cursor:${id}`).toString('base64');
}

export function decodeCursor(cursor: string): number {
  const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
  const id = decoded.replace('cursor:', '');
  const num = parseInt(id, 10);
  if (isNaN(num)) {
    throw new Error('Invalid cursor');
  }
  return num;
}

export function getPageSize(pagination?: PaginationInput): number {
  if (!pagination) return DEFAULT_PAGE_SIZE;
  const size = pagination.first ?? pagination.last ?? DEFAULT_PAGE_SIZE;
  return Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
}

export function createEdgeType<T>(NodeClass: new () => T) {
  @ObjectType(`${(NodeClass as unknown as { name: string }).name}Edge`)
  class Edge {
    @Field(() => NodeClass)
    node!: T;

    @Field(() => String)
    cursor!: string;
  }
  return Edge;
}

export function createConnectionType<T>(NodeClass: new () => T) {
  const EdgeType = createEdgeType(NodeClass);

  @ObjectType(`${(NodeClass as unknown as { name: string }).name}Connection`)
  class Connection {
    @Field(() => [EdgeType])
    edges!: Array<InstanceType<typeof EdgeType>>;

    @Field(() => PageInfo)
    pageInfo!: PageInfo;
  }

  return Connection;
}
