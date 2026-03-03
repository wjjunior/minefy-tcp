import { Body, Controller, Post, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RefreshDto } from './dto/refresh.dto';
import { Public } from './decorators/public.decorator';

class AcceptInviteDto {
  token!: string;
  password!: string;
}

class ValidateInviteResponse {
  valid!: boolean;
  email?: string;
  name?: string;
  error?: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private usersService: UsersService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('refresh')
  refresh(@Body() dto: RefreshDto): Promise<AuthResponseDto> {
    return this.authService.refresh(dto.refreshToken);
  }

  /**
   * Validar token de invite
   * Retorna informações do usuário se o token for válido
   */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('validate-invite')
  async validateInvite(@Query('token') token: string): Promise<ValidateInviteResponse> {
    const result = await this.usersService.validateInviteToken(token);
    if (result.valid && result.user) {
      return {
        valid: true,
        email: result.user.email,
        name: result.user.name,
      };
    }
    return {
      valid: false,
      error: result.error,
    };
  }

  /**
   * Aceitar convite de usuário
   * Define a senha e ativa a conta
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('accept-invite')
  @HttpCode(HttpStatus.OK)
  async acceptInvite(@Body() dto: AcceptInviteDto): Promise<{ success: boolean; message: string }> {
    await this.usersService.acceptInvite(dto.token, dto.password);
    return {
      success: true,
      message: 'Invite accepted successfully. You can now log in.',
    };
  }
}
