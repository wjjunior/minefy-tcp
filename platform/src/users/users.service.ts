import { ConflictException, Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { User, UserRole, UserStatus } from '../entities/user.entity';
import { InviteToken } from '../entities/invite-token.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { JwtPayload } from '../auth/jwt.strategy';

const BCRYPT_ROUNDS = 12;
const INVITE_TOKEN_EXPIRY = '7d'; // 7 dias para aceitar o convite

export interface InviteUserResult {
  user: User;
  inviteToken: string;
  inviteUrl: string;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(InviteToken) private readonly inviteTokenRepo: Repository<InviteToken>,
    private readonly jwtService: JwtService,
  ) {}

  async create(dto: CreateUserDto, caller: JwtPayload): Promise<User> {
    const existing = await this.userRepo.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user = this.userRepo.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      phone: dto.phone ?? null,
      tenantId: caller.tenantId,
      status: UserStatus.INVITED,
    });

    return this.userRepo.save(user);
  }

  /**
   * Invite a new user to the platform
   * - Creates user with INVITED status
   * - Generates JWT invite token
   * - Creates invite record in database
   * - Returns invite URL to be sent via email
   */
  async inviteUser(dto: CreateUserDto, caller: JwtPayload, baseUrl: string): Promise<InviteUserResult> {
    // Verificar se email já existe
    const existing = await this.userRepo.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    // Criar usuário com senha temporária (será redefinida no aceite)
    const tempPassword = randomUUID();
    const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS);

    const user = this.userRepo.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      phone: dto.phone ?? null,
      tenantId: caller.tenantId,
      status: UserStatus.INVITED,
    });

    await this.userRepo.save(user);
    this.logger.log(`User ${user.id} created with INVITED status by caller ${caller.sub}`);

    // Gerar token JWT para invite
    const inviteToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        tenantId: user.tenantId,
        type: 'invite',
      },
      {
        expiresIn: INVITE_TOKEN_EXPIRY,
      },
    );

    // Salvar token no banco
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 dias
    const inviteRecord = this.inviteTokenRepo.create({
      userId: user.id,
      token: inviteToken,
      expiresAt,
    });
    await this.inviteTokenRepo.save(inviteRecord);

    // Construir URL de invite
    const inviteUrl = `${baseUrl}/auth/accept-invite?token=${inviteToken}`;

    this.logger.log(`Invite token generated for user ${user.id}`);

    // TODO: Enviar email com o link de invite
    // Por enquanto, retornamos o URL para ser enviado manualmente ou logado
    await this.sendInviteEmail(user, inviteUrl);

    return {
      user,
      inviteToken,
      inviteUrl,
    };
  }

  /**
   * Enviar email de convite
   * (Placeholder - implementar com serviço de email real)
   */
  private async sendInviteEmail(user: User, inviteUrl: string): Promise<void> {
    // TODO: Implementar envio de email real (SendGrid, AWS SES, etc.)
    // Por enquanto, apenas logamos
    this.logger.log(`[EMAIL] Invite email would be sent to ${user.email} with URL: ${inviteUrl}`);

    // Exemplo de implementação futura:
    // await this.emailService.send({
    //   to: user.email,
    //   subject: 'Você foi convidado para o Minefy',
    //   template: 'invite',
    //   context: { name: user.name, inviteUrl }
    // });
  }

  /**
   * Aceitar convite de usuário
   * - Valida o token JWT
   * - Verifica se o token não foi usado
   * - Atualiza a senha do usuário
   * - Marca o usuário como ACTIVE
   * - Marca o token como usado
   */
  async acceptInvite(token: string, newPassword: string): Promise<User> {
    // Verificar se token existe e não foi usado
    const inviteRecord = await this.inviteTokenRepo.findOne({
      where: { token },
      relations: ['user'],
    });

    if (!inviteRecord) {
      throw new BadRequestException('Invalid invite token');
    }

    if (inviteRecord.usedAt) {
      throw new BadRequestException('Invite token already used');
    }

    if (inviteRecord.expiresAt < new Date()) {
      throw new BadRequestException('Invite token expired');
    }

    // Verificar JWT
    try {
      this.jwtService.verify(token);
    } catch (err) {
      throw new BadRequestException('Invalid invite token');
    }

    const user = inviteRecord.user;

    // Validar senha
    if (newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    // Atualizar senha
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordHash = passwordHash;
    user.status = UserStatus.ACTIVE;

    await this.userRepo.save(user);

    // Marcar token como usado
    inviteRecord.usedAt = new Date();
    await this.inviteTokenRepo.save(inviteRecord);

    this.logger.log(`User ${user.id} accepted invite and is now ACTIVE`);

    return user;
  }

  /**
   * Verificar se um token de invite é válido
   * (Útil para validar na página de aceite antes de mostrar o formulário)
   */
  async validateInviteToken(token: string): Promise<{ valid: boolean; user?: User; error?: string }> {
    const inviteRecord = await this.inviteTokenRepo.findOne({
      where: { token },
      relations: ['user'],
    });

    if (!inviteRecord) {
      return { valid: false, error: 'Invalid token' };
    }

    if (inviteRecord.usedAt) {
      return { valid: false, error: 'Token already used' };
    }

    if (inviteRecord.expiresAt < new Date()) {
      return { valid: false, error: 'Token expired' };
    }

    try {
      this.jwtService.verify(token);
      return { valid: true, user: inviteRecord.user };
    } catch (err) {
      return { valid: false, error: 'Invalid token' };
    }
  }

  /**
   * Reenviar convite para um usuário
   * - Invalida tokens anteriores
   * - Gera novo token
   * - Envia novo email
   */
  async resendInvite(userId: number, caller: JwtPayload, baseUrl: string): Promise<InviteUserResult> {
    // Push tenant scoping into the initial query so cross-tenant users are never loaded.
    // SUPER_ADMIN is the only role allowed to operate across tenants.
    let where: FindOptionsWhere<User>;
    if (caller.role === UserRole.SUPER_ADMIN) {
      where = { id: userId };
    } else {
      if (caller.tenantId == null) {
        throw new BadRequestException('Access denied');
      }
      where = { id: userId, tenantId: caller.tenantId };
    }

    const user = await this.userRepo.findOne({ where });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Só permite reenviar para usuários com status INVITED
    if (user.status !== UserStatus.INVITED) {
      throw new BadRequestException('User is not in invited status');
    }

    // Invalidar tokens anteriores
    await this.inviteTokenRepo.update(
      { userId, usedAt: IsNull() },
      { usedAt: new Date() }
    );

    // Gerar novo token
    const inviteToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        tenantId: user.tenantId,
        type: 'invite',
      },
      {
        expiresIn: INVITE_TOKEN_EXPIRY,
      },
    );

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const inviteRecord = this.inviteTokenRepo.create({
      userId: user.id,
      token: inviteToken,
      expiresAt,
    });
    await this.inviteTokenRepo.save(inviteRecord);

    const inviteUrl = `${baseUrl}/auth/accept-invite?token=${inviteToken}`;

    await this.sendInviteEmail(user, inviteUrl);

    this.logger.log(`Invite resent for user ${user.id}`);

    return {
      user,
      inviteToken,
      inviteUrl,
    };
  }
}
