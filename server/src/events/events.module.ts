import { Module } from '@nestjs/common';
import { MastraConfigModule } from '../configuration/mastra.module.js';
import { EventsGateway } from './events.gateway.js';

@Module({
  imports: [MastraConfigModule],
  providers: [EventsGateway],
})
export class EventsModule {}
