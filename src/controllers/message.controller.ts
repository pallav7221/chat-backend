import { Request, Response } from 'express';
import { messageService } from '../services/message.service';
import {
  chatIdParams,
  deleteMessageBody,
  editMessageBody,
  getMessagesQuery,
  lastSeenBody,
  markReadBody,
  messageParams,
  parse,
  sendMessageBody,
} from '../validators';

export const messageController = {
  async send(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    const { senderId, text } = parse(sendMessageBody, req.body);
    const message = await messageService.send(chatId, senderId, text);
    res.status(201).json(message);
  },

  async list(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    const query = parse(getMessagesQuery, req.query);
    res.json(await messageService.list(chatId, query));
  },

  async markRead(req: Request, res: Response) {
    const { chatId, messageId } = parse(messageParams, req.params);
    const { userId } = parse(markReadBody, req.body);
    res.json(await messageService.markRead(chatId, messageId, userId));
  },

  async updateLastSeen(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    const { userId, messageId } = parse(lastSeenBody, req.body);
    res.json(await messageService.updateLastSeen(chatId, userId, messageId));
  },

  async getLastSeen(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    res.json({ chatId, lastSeen: await messageService.getLastSeen(chatId) });
  },

  async edit(req: Request, res: Response) {
    const { chatId, messageId } = parse(messageParams, req.params);
    const { senderId, text } = parse(editMessageBody, req.body);
    res.json(await messageService.edit(chatId, messageId, senderId, text));
  },

  async remove(req: Request, res: Response) {
    const { chatId, messageId } = parse(messageParams, req.params);
    const { senderId } = parse(deleteMessageBody, req.body);
    res.json(await messageService.remove(chatId, messageId, senderId));
  },
};
