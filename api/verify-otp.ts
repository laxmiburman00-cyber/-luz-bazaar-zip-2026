import type { IncomingMessage, ServerResponse } from 'http';
import handler from './index';

export default async function verifyOtpEndpoint(req: IncomingMessage, res: ServerResponse) {
  // Ensure the URL matches /api/verify-otp for the handler
  req.url = '/api/verify-otp';
  return handler(req, res);
}
