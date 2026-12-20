import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProductsModule } from './products/products.module';
import { UserClientModule } from './user-client/user-client.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [ProductsModule, UserClientModule, HealthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
