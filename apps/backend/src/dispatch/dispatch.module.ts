import { Module } from '@nestjs/common';
import { DispatchService } from './dispatch.service';
import { DispatchController } from './dispatch.controller';
import { OrdersModule } from '../orders/orders.module';
import { InventoryModule } from '../inventory/inventory.module';
import { WhatsappModule } from '../whatsapp/whatsapp.module';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [OrdersModule, InventoryModule, WhatsappModule, DocumentsModule],
  controllers: [DispatchController],
  providers: [DispatchService],
  exports: [DispatchService],
})
export class DispatchModule {}
