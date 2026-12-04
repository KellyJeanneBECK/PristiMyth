import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { ScenariosService } from './scenarios.service';
import { ScenariosController } from './scenarios.controller';

@Module({
  providers: [ScenariosService],
  imports: [PrismaModule],
  controllers: [ScenariosController],
})
export class ScenariosModule {}
