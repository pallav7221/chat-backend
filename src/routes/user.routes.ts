import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/', asyncHandler(userController.create));
router.get('/', asyncHandler(userController.list));
router.get('/:userId', asyncHandler(userController.getById));
router.get('/:userId/chats', asyncHandler(userController.listChats));

export default router;
