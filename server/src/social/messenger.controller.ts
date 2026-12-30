import {
  Controller,
  Get,
  Post,
  type RawBodyRequest,
  Req,
  Res,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request as ExpressRequest, Response } from 'express';
import { MessengerService } from './messenger.service.js';

// Meta webhook: https://<public host>/v1/api/social/messenger/webhook
// Not throttled: Meta sends events in bursts; the signature is checked instead.
@SkipThrottle({ short: true, medium: true, long: true })
@Controller('social/messenger')
export class MessengerController {
  constructor(private readonly messenger: MessengerService) {}

  // Meta verifies the URL with a GET and delivers events with a POST
  @Get('webhook')
  verify(@Req() req: RawBodyRequest<ExpressRequest>, @Res() res: Response) {
    return this.forward(req, res);
  }

  @Post('webhook')
  receive(@Req() req: RawBodyRequest<ExpressRequest>, @Res() res: Response) {
    return this.forward(req, res);
  }

  private async forward(req: RawBodyRequest<ExpressRequest>, res: Response) {
    // rawBody, not req.body: the signature is checked against the exact bytes
    const request = new Request(
      `${req.protocol}://${req.get('host')}${req.originalUrl}`,
      {
        method: req.method,
        headers: req.headers as Record<string, string>,
        body: req.rawBody && new Uint8Array(req.rawBody),
      },
    );
    const response = await this.messenger.handleWebhook(request);
    res
      .status(response.status)
      .set(Object.fromEntries(response.headers))
      .send(await response.text());
  }
}
