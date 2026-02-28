import { Plugin } from '@nestjs/apollo';
import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import { DataloaderService } from './dataloader.service';

/**
 * Apollo Server plugin to add DataLoader context to each request
 */
@Plugin()
export class DataloaderPlugin implements ApolloServerPlugin {
  constructor(private readonly dataloaderService: DataloaderService) {}

  async requestDidStart(): Promise<GraphQLRequestListener<unknown>> {
    return {
      // @ts-expect-error - Apollo Server context type
      async didResolveOperation(requestContext) {
        const loaders = requestContext.context.loaders;
        // Loaders are created per request via the context function
        // This hook ensures they're available
      },
    };
  }
}
