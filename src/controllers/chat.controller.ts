import { Request, Response } from 'express';
import { chatService } from '../services/chat.service';
import {
  addMembersBody,
  chatIdParams,
  createChatBody,
  createGroupBody,
  memberParams,
  parse,
  renameGroupBody,
  requestedByBody,
} from '../validators';

export const chatController = {
  async createOrGet(req: Request, res: Response) {
    const { userAId, userBId } = parse(createChatBody, req.body);
    const result = await chatService.createOrGetDirect(userAId, userBId);
    res.status(result.created ? 201 : 200).json(result);
  },

  async createGroup(req: Request, res: Response) {
    const { name, createdBy, memberIds } = parse(createGroupBody, req.body);
    const chat = await chatService.createGroup(name, createdBy, memberIds);
    res.status(201).json(chat);
  },

  async getById(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    res.json(await chatService.getChat(chatId));
  },

  async rename(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    const { requestedBy, name } = parse(renameGroupBody, req.body);
    res.json(await chatService.renameGroup(chatId, requestedBy, name));
  },

  async addMembers(req: Request, res: Response) {
    const { chatId } = parse(chatIdParams, req.params);
    const { requestedBy, userIds } = parse(addMembersBody, req.body);
    res.json(await chatService.addMembers(chatId, requestedBy, userIds));
  },

  async removeMember(req: Request, res: Response) {
    const { chatId, userId } = parse(memberParams, req.params);
    const { requestedBy } = parse(requestedByBody, req.body);
    res.json(await chatService.removeMember(chatId, requestedBy, userId));
  },
};
