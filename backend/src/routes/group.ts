import { Hono } from 'hono';
import { GroupController } from '../controllers/group.controller';
import type { AppBindings } from '../types';

const groupRouter = new Hono<AppBindings>();

groupRouter.post('/', GroupController.create);
groupRouter.get('/my', GroupController.listMyGroups);
groupRouter.post('/join', GroupController.join);
groupRouter.get('/preview/:code', GroupController.preview);

export default groupRouter;
