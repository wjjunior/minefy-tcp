import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { DataloaderContext } from './dataloader.service';

/**
 * Decorator to inject the DataLoader context into GraphQL resolvers
 * Usage: @Loaders() loaders: DataloaderContext
 */
export const Loaders = createParamDecorator(
  (data: unknown, context: ExecutionContext): DataloaderContext => {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().loaders;
  },
);
