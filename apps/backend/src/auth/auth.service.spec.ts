import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwt: any;
  let config: any;
  let whatsapp: any;

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), update: jest.fn() },
      customer: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn() },
      customerOtp: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      refreshToken: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed-token'), verifyAsync: jest.fn() };
    config = {
      get: jest.fn((key: string) => {
        const values: Record<string, any> = {
          'otp.length': 6,
          'otp.expiresInMinutes': 5,
          'jwt.accessSecret': 'secret',
          'jwt.accessExpiresIn': '15m',
          'jwt.refreshSecret': 'refresh-secret',
          'jwt.refreshExpiresIn': '7d',
        };
        return values[key];
      }),
    };
    whatsapp = { sendOtp: jest.fn() };
    service = new AuthService(prisma, jwt, config, whatsapp);
  });

  describe('staffLogin', () => {
    it('rejects an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.staffLogin('nope@mechforce.com', 'password')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects a disabled account even with the correct password', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@mechforce.com',
        passwordHash,
        isActive: false,
        role: 'ADMIN',
      });
      await expect(service.staffLogin('a@mechforce.com', 'correct-password')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('issues tokens for valid, active credentials', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@mechforce.com',
        name: 'Admin',
        passwordHash,
        isActive: true,
        role: 'ADMIN',
      });
      const result = await service.staffLogin('a@mechforce.com', 'correct-password');
      expect(result.accessToken).toBe('signed-token');
      expect(prisma.refreshToken.create).toHaveBeenCalled();
    });
  });

  describe('requestCustomerOtp', () => {
    it('refuses to send an OTP to an unregistered number', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);
      await expect(service.requestCustomerOtp('+919999999999')).rejects.toThrow(
        /not registered/,
      );
    });
  });

  describe('verifyCustomerOtp', () => {
    it('rejects an incorrect OTP and increments attempts', async () => {
      const otpHash = await bcrypt.hash('123456', 4);
      prisma.customerOtp.findFirst.mockResolvedValue({
        id: 'otp1',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
      });
      await expect(service.verifyCustomerOtp('+919876543210', '000000')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.customerOtp.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { attempts: { increment: 1 } } }),
      );
    });

    it('rejects an expired OTP', async () => {
      prisma.customerOtp.findFirst.mockResolvedValue({
        id: 'otp1',
        otpHash: 'irrelevant',
        expiresAt: new Date(Date.now() - 60_000),
        attempts: 0,
      });
      await expect(service.verifyCustomerOtp('+919876543210', '123456')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });
});
