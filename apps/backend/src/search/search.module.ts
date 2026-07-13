import { Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { OrdersModule } from '../orders/orders.module';
import { CustomersModule } from '../customers/customers.module';

@Module({
  imports: [OrdersModule, CustomersModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
