import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger, LoggerErrorInterceptor } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import type { Env } from './env.validation.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    // keeps req.rawBody: Meta signs the exact bytes of each webhook
    rawBody: true,
  });
  app.useLogger(app.get(Logger));
  // puts the thrown error (class + stack) in the request log's `err`
  app.useGlobalInterceptors(new LoggerErrorInterceptor());
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }) ?? [],
    credentials: true,
  });
  app.useSecurityHeaders({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  });
  const document = new DocumentBuilder()
    .setTitle('Chat Agent API')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, document),
  );

  app.setGlobalPrefix('v1/api', {
    exclude: ['v1/api/mastra', 'v1/api/mastra/{*path}'],
  });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
