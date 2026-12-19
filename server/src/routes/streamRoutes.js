import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { streamHub } from '../services/streamHub.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, userId: req.user._id })}\n\n`);
  streamHub.addClient(req.user._id, res);

  // Heartbeat keeps proxies/browsers from closing idle connections
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    streamHub.removeClient(req.user._id, res);
  });
});

export default router;
