import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import { AUDIT_KEY, AuditMetadata } from '../decorators/audit.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';

/**
 * Writes an AuditLog row for any handler annotated with @Audit(action, entityType).
 * Best-effort: failures to write the audit row never fail the request.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const meta = this.reflector.get<AuditMetadata | undefined>(
      AUDIT_KEY,
      context.getHandler(),
    );
    if (!meta) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = request.user;

    return next.handle().pipe(
      tap((result) => {
        const entityId =
          result?.id ?? request.params?.id ?? request.params?.customerId;
        this.prisma.auditLog
          .create({
            data: {
              userId: user?.type === 'staff' ? user.id : null,
              action: meta.action,
              entityType: meta.entityType,
              entityId: entityId ? String(entityId) : null,
              newValue: this.safeJson(result),
              ipAddress: request.ip,
            },
          })
          .catch(() => undefined);
      }),
    );
  }

  private safeJson(value: unknown) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return undefined;
    }
  }
}
