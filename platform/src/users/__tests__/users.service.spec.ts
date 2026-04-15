import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { UsersService } from '../users.service';
import { User, UserRole, UserStatus } from '../../entities/user.entity';
import { InviteToken } from '../../entities/invite-token.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

describe('UsersService', () => {
  let service: UsersService;
  let userRepo: jest.Mocked<Pick<Repository<User>, 'findOne' | 'save' | 'create'>>;
  let inviteTokenRepo: jest.Mocked<
    Pick<Repository<InviteToken>, 'findOne' | 'save' | 'create' | 'update'>
  >;
  let jwtService: jest.Mocked<Pick<JwtService, 'sign' | 'verify'>>;

  beforeEach(async () => {
    userRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };
    inviteTokenRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };
    jwtService = {
      sign: jest.fn().mockReturnValue('signed-token'),
      verify: jest.fn().mockReturnValue({}),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(InviteToken), useValue: inviteTokenRepo },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('resendInvite', () => {
    const caller: JwtPayload = {
      sub: 10,
      tenantId: 1,
      role: UserRole.ADMIN,
      email: 'admin@tenant1.com',
      type: 'access',
    };

    it('should query the repository scoped by tenantId from the caller context', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.resendInvite(42, caller, 'https://app.example.com'),
      ).rejects.toThrow(NotFoundException);

      // The initial lookup MUST filter by tenantId so a user from another tenant
      // is never loaded in the first place (defense in depth).
      expect(userRepo.findOne).toHaveBeenCalledTimes(1);
      const callArg = userRepo.findOne.mock.calls[0][0];
      expect(callArg).toEqual({
        where: { id: 42, tenantId: 1 },
      });
    });

    it('should query without tenant filter when caller is super_admin', async () => {
      const superCaller: JwtPayload = {
        sub: 1,
        tenantId: null,
        role: UserRole.SUPER_ADMIN,
        email: 'root@minefy.com',
        type: 'access',
      };

      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.resendInvite(42, superCaller, 'https://app.example.com'),
      ).rejects.toThrow(NotFoundException);

      expect(userRepo.findOne).toHaveBeenCalledTimes(1);
      const callArg = userRepo.findOne.mock.calls[0][0];
      expect(callArg).toEqual({
        where: { id: 42 },
      });
    });
  });
});
