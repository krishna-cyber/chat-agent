import {
  Controller,
  Get,
  Logger,
  Post,
  type RawBodyRequest,
  Req,
  Res,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request as ExpressRequest, Response } from 'express';
import { MessengerService } from './messenger.service.js';

// the parts of Meta's event that a read receipt depends on
interface MessengerEvent {
  entry?: {
    messaging?: { sender?: { id: string }; message?: { is_echo?: boolean } }[];
  }[];
}

// Meta webhook: https://<public host>/v1/api/social/messenger/webhook
// Not throttled: Meta sends events in bursts; the signature is checked instead.
@SkipThrottle({ short: true, medium: true, long: true })
@Controller('social/messenger')
export class MessengerController {
  private readonly logger = new Logger(MessengerController.name);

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

    // only after the channel has accepted the event, so its signature is valid
    if (req.method === 'POST' && response.ok) this.markRead(req.body);
  }

  // not awaited: a read receipt must not delay or fail the webhook
  private markRead(body: MessengerEvent | undefined) {
    const { sender, message } = body?.entry?.[0]?.messaging?.[0] ?? {};
    // receipts have no message, and echoes are the page's own replies
    if (!sender || !message || message.is_echo) return;
    this.messenger
      .markMessageRead(sender.id)
      .catch((err: unknown) =>
        this.logger.warn({ err }, 'Could not mark the message as read'),
      );
  }
}
