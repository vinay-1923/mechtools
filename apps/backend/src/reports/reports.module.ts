import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { OrdersModule } from '../orders/orders.module';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [OrdersModule, DocumentsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
