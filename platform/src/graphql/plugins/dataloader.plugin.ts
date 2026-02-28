import { Plugin } from '@nestjs/apollo';
import { ApolloServerPlugin, GraphQLRequestListener, BaseContext } from '@apollo/server';
import { DataloaderService } from '../loaders/dataloader.service';

/**
 * Apollo Server plugin to add DataLoader context to each request
 */
@Plugin()
export class DataloaderPlugin implements ApolloServerPlugin {
  constructor(private readonly dataloaderService: DataloaderService) {}

  async requestDidStart(): Promise<GraphQLRequestListener<BaseContext>> {
    return {
      async didResolveOperation(requestContext) {
        // Loaders are created per request via the context function in graphql.config.ts
        // This hook is a no-op — it exists to document the DataLoader lifecycle
      },
    };
  }
}
