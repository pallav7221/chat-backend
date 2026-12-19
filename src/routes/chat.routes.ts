import { Router } from 'express';
import { chatController } from '../controllers/chat.controller';
import { messageController } from '../controllers/message.controller';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// chats
router.post('/create', asyncHandler(chatController.createOrGet));
router.post('/group', asyncHandler(chatController.createGroup));
router.get('/:chatId', asyncHandler(chatController.getById));
router.patch('/:chatId', asyncHandler(chatController.rename));
router.post('/:chatId/members', asyncHandler(chatController.addMembers));
router.delete('/:chatId/members/:userId', asyncHandler(chatController.removeMember));

// messages
router.post('/:chatId/message/send', asyncHandler(messageController.send));
router.get('/:chatId/messages', asyncHandler(messageController.list));
router.patch('/:chatId/message/:messageId', asyncHandler(messageController.edit));
router.delete('/:chatId/message/:messageId', asyncHandler(messageController.remove));
router.post('/:chatId/message/:messageId/read', asyncHandler(messageController.markRead));

// last seen
router.post('/:chatId/lastseen', asyncHandler(messageController.updateLastSeen));
router.get('/:chatId/lastseen', asyncHandler(messageController.getLastSeen));

export default router;
