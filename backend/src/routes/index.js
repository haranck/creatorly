import { Router } from 'express';
import { isDatabaseConnected } from '../config/database.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { authRouter } from './auth.routes.js';
import { creatorRouter } from './creator.routes.js';
import { publicRouter } from './public.routes.js';

const apiRouter = Router();

export function healthHandler(_req, res) {
  const dbConnected = isDatabaseConnected();
  const statusCode = dbConnected ? STATUS_CODES.OK : STATUS_CODES.SERVICE_UNAVAILABLE;
  const message = dbConnected
    ? SUCCESS_MESSAGES.HEALTH_OK
    : ERROR_MESSAGES.DATABASE_CONNECTION_FAILED;

  res.status(statusCode).json(
    new ApiResponse(
      statusCode,
      {
        status: dbConnected ? 'up' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
      message
    )
  );
}

apiRouter.get('/health', healthHandler);
apiRouter.use('/v1/auth', authRouter);
apiRouter.use('/v1/creator', creatorRouter);
apiRouter.use('/v1/public', publicRouter);

export { apiRouter };
