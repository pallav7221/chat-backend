import { Request, Response } from 'express';
import { userRepository } from '../repositories/user.repository';
import { chatService } from '../services/chat.service';
import { HttpError } from '../utils/httpError';
import { createUserBody, parse, userIdParams } from '../validators';

export const userController = {
  async create(req: Request, res: Response) {
    const { name, email } = parse(createUserBody, req.body);
    const user = await userRepository.create(name, email);
    res.status(201).json(user);
  },

  async list(_req: Request, res: Response) {
    res.json(await userRepository.list());
  },

  async getById(req: Request, res: Response) {
    const { userId } = parse(userIdParams, req.params);
    const user = await userRepository.findById(userId);
    if (!user) throw HttpError.notFound('User not found');
    res.json(user);
  },

  async listChats(req: Request, res: Response) {
    const { userId } = parse(userIdParams, req.params);
    const chats = await chatService.listUserChats(userId);
    res.json({ userId, chats });
  },
};
