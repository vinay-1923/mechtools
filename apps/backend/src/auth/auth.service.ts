import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { JwtPayload } from '../common/interfaces/auth-user.interface';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly whatsapp: WhatsappService,
  ) {}

  // ---------------------------------------------------------------------
  // Staff (email + password)
  // ---------------------------------------------------------------------

  async staffLogin(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.issueTokens(user.id, user.role, 'staff');
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      ...tokens,
    };
  }

  // ---------------------------------------------------------------------
  // Customer (OTP over WhatsApp/SMS)
  // ---------------------------------------------------------------------

  async requestCustomerOtp(phone: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { phone },
    });
    if (!customer || !customer.isActive) {
      throw new BadRequestException(
        'This mobile number is not registered. Please contact your sales executive.',
      );
    }

    const length = this.config.get<number>('otp.length') ?? 6;
    const otp = String(randomInt(0, 10 ** length)).padStart(length, '0');
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresInMinutes = this.config.get<number>('otp.expiresInMinutes') ?? 5;

    await this.prisma.customerOtp.create({
      data: {
        customerId: customer.id,
        phone,
        otpHash,
        expiresAt: new Date(Date.now() + expiresInMinutes * 60_000),
      },
    });

    await this.whatsapp.sendOtp(phone, otp);
    return { message: 'OTP sent', expiresInMinutes };
  }

  async verifyCustomerOtp(phone: string, otp: string) {
    const record = await this.prisma.customerOtp.findFirst({
      where: { phone, consumed: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!record || record.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP expired or not found. Request a new one.');
    }
    if (record.attempts >= 5) {
      throw new UnauthorizedException('Too many attempts. Request a new OTP.');
    }

    const valid = await bcrypt.compare(otp, record.otpHash);
    if (!valid) {
      await this.prisma.customerOtp.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Incorrect OTP');
    }

    await this.prisma.customerOtp.update({
      where: { id: record.id },
      data: { consumed: true },
    });

    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { phone },
    });

    const tokens = await this.issueTokens(customer.id, 'CUSTOMER' as any, 'customer');
    return {
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
      },
      ...tokens,
    };
  }

  // ---------------------------------------------------------------------
  // Shared token lifecycle
  // ---------------------------------------------------------------------

  async refresh(refreshToken: string): Promise<TokenPair> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.tokenType !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { userId: payload.sub, tokenHash, revoked: false },
    });
    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoked: true },
    });

    return this.issueTokens(payload.sub, payload.role, payload.type);
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash },
      data: { revoked: true },
    });
    return { loggedOut: true };
  }

  private async issueTokens(
    subject: string,
    role: string,
    type: 'staff' | 'customer',
  ): Promise<TokenPair> {
    const accessPayload: JwtPayload = {
      sub: subject,
      role: role as any,
      type,
      tokenType: 'access',
    };
    const refreshPayload: JwtPayload = { ...accessPayload, tokenType: 'refresh' };

    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiresIn'),
    });
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
    });

    // Only staff refresh tokens are persisted/rotated server-side today;
    // customer sessions are short-lived OTP logins re-issued on demand.
    if (type === 'staff') {
      const expiresInMs = this.parseExpiry(
        this.config.get<string>('jwt.refreshExpiresIn') ?? '7d',
      );
      await this.prisma.refreshToken.create({
        data: {
          userId: subject,
          tokenHash: this.hashToken(refreshToken),
          expiresAt: new Date(Date.now() + expiresInMs),
        },
      });
    }

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private parseExpiry(value: string): number {
    const match = /^(\d+)([smhd])$/.exec(value);
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const amount = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60_000,
      h: 3_600_000,
      d: 86_400_000,
    };
    return amount * multipliers[unit];
  }
}
