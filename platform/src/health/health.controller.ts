import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';

interface HealthResponse {
  status: string;
  timestamp: string;
}

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
