import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WhatsappEventType, WhatsappStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const EVENT_TEMPLATES: Record<WhatsappEventType, (ctx: any) => string> = {
  ORDER_RECEIVED: (c) =>
    `Hi ${c.customerName}, we've received your order ${c.orderNumber}. We'll notify you once it's approved.`,
  ORDER_APPROVED: (c) =>
    `Good news! Your order ${c.orderNumber} has been approved and will begin packing shortly.`,
  PACKING_STARTED: (c) =>
    `Your order ${c.orderNumber} is now being packed at our warehouse.`,
  READY_FOR_DISPATCH: (c) =>
    `Your order ${c.orderNumber} is packed and ready for dispatch.`,
  DISPATCHED: (c) =>
    `Your order ${c.orderNumber} has been dispatched via ${c.transportName ?? 'our transport partner'}.`,
  TRACKING_NUMBER: (c) =>
    `Track your order ${c.orderNumber}: ${c.trackingNumber}.`,
  DELIVERED: (c) =>
    `Your order ${c.orderNumber} has been delivered. Thank you for choosing MECHFORCE!`,
};

/**
 * Thin abstraction over an outbound WhatsApp Business provider.
 * `mock` provider just logs + persists (used for local/dev/test).
 * `cloud` provider posts to the Meta WhatsApp Cloud API.
 * Swapping providers never touches call sites — only WHATSAPP_PROVIDER env var.
 */
@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async sendOtp(phone: string, otp: string): Promise<void> {
    const message = `Your MECHTOOLS login OTP is ${otp}. It expires in ${this.config.get(
      'otp.expiresInMinutes',
    )} minutes. Do not share this code.`;
    await this.dispatch(phone, message);
  }

  async notifyOrderEvent(
    orderId: string,
    eventType: WhatsappEventType,
  ): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, dispatch: true },
    });
    if (!order) return;

    const message = EVENT_TEMPLATES[eventType]({
      customerName: order.customer.name,
      orderNumber: order.orderNumber,
      transportName: order.dispatch?.transportName,
      trackingNumber: order.dispatch?.trackingNumber,
    });

    const notification = await this.prisma.whatsappNotification.create({
      data: {
        orderId: order.id,
        customerId: order.customerId,
        phone: order.customer.phone,
        eventType,
        message,
        status: WhatsappStatus.PENDING,
      },
    });

    await this.deliver(notification.id, order.customer.phone, message);
  }

  async resend(notificationId: string): Promise<void> {
    const notification = await this.prisma.whatsappNotification.findUniqueOrThrow({
      where: { id: notificationId },
    });
    await this.deliver(notification.id, notification.phone, notification.message);
  }

  private async dispatch(phone: string, message: string): Promise<void> {
    const notification = await this.prisma.whatsappNotification.create({
      data: {
        phone,
        eventType: WhatsappEventType.ORDER_RECEIVED, // generic transport events reuse OTP channel outside the event enum
        message,
        status: WhatsappStatus.PENDING,
      },
    });
    await this.deliver(notification.id, phone, message);
  }

  private async deliver(
    notificationId: string,
    phone: string,
    message: string,
  ): Promise<void> {
    const provider = this.config.get<string>('whatsapp.provider');
    try {
      if (provider === 'cloud') {
        await this.sendViaCloudApi(phone, message);
      } else {
        this.logger.log(`[MOCK WHATSAPP] -> ${phone}: ${message}`);
      }
      await this.prisma.whatsappNotification.update({
        where: { id: notificationId },
        data: { status: WhatsappStatus.SENT, sentAt: new Date() },
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown error';
      this.logger.error(`WhatsApp delivery failed for ${phone}: ${error}`);
      await this.prisma.whatsappNotification.update({
        where: { id: notificationId },
        data: { status: WhatsappStatus.FAILED, error },
      });
    }
  }

  private async sendViaCloudApi(phone: string, message: string): Promise<void> {
    const apiUrl = this.config.get<string>('whatsapp.apiUrl');
    const apiToken = this.config.get<string>('whatsapp.apiToken');
    const phoneNumberId = this.config.get<string>('whatsapp.phoneNumberId');
    if (!apiUrl || !apiToken || !phoneNumberId) {
      throw new Error('WhatsApp Cloud API is not configured');
    }
    const response = await fetch(`${apiUrl}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone,
        type: 'text',
        text: { body: message },
      }),
    });
    if (!response.ok) {
      throw new Error(`WhatsApp Cloud API responded ${response.status}`);
    }
  }
}
