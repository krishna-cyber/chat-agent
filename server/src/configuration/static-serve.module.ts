import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import path from 'node:path';

// serves server/public at /bot; the frontend build lands in public/widget
@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: path.join(import.meta.dirname, '../../public'),
      serveRoot: '/bot',
      serveStaticOptions: { fallthrough: false },
    }),
  ],
})
export class StaticServeConfigModule {}
