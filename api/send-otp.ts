import type { IncomingMessage, ServerResponse } from 'http';
import handler from './index';

export default async function sendOtpEndpoint(req: IncomingMessage, res: ServerResponse) {
  // Ensure the URL matches /api/send-otp for the handler
  req.url = '/api/send-otp';
  return handler(req, res);
}
