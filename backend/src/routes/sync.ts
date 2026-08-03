import { Hono } from 'hono';
import { SyncController } from '../controllers/sync.controller';
import type { AppBindings } from '../types';

const syncRouter = new Hono<AppBindings>();

syncRouter.get('/', SyncController.pull);
syncRouter.post('/', SyncController.push);

export default syncRouter;
