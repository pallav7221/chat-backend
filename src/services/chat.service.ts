import { sequelize } from '../config/db';
import { chatRepository } from '../repositories/chat.repository';
import { userRepository } from '../repositories/user.repository';
import { Chat, ChatMember } from '../types';
import { HttpError } from '../utils/httpError';

const directKeyFor = (a: string, b: string) => [a, b].sort().join(':');

async function ensureUsersExist(ids: string[]) {
  const missing = await userRepository.findMissing(ids);
  if (missing.length) {
    throw HttpError.notFound(`User(s) not found: ${missing.join(', ')}`);
  }
}

async function getGroupOrFail(chatId: string): Promise<Chat> {
  const chat = await chatRepository.findById(chatId);
  if (!chat) throw HttpError.notFound('Chat not found');
  if (chat.type !== 'group') throw HttpError.badRequest('Operation only allowed on group chats');
  return chat;
}

async function assertAdmin(chatId: string, userId: string) {
  const role = await chatRepository.getMemberRole(chatId, userId);
  if (role !== 'admin') throw HttpError.forbidden('Only group admins can do this');
}

export const chatService = {
  async createOrGetDirect(userAId: string, userBId: string) {
    if (userAId === userBId) {
      throw HttpError.badRequest('Cannot create a chat with yourself');
    }
    await ensureUsersExist([userAId, userBId]);

    const directKey = directKeyFor(userAId, userBId);

    return sequelize.transaction(async (t) => {
      const { id, created } = await chatRepository.findOrCreateDirect(directKey, userAId, t);
      if (created) {
        await chatRepository.addMembers(id, [userAId, userBId], 'member', t);
      }
      return { chatId: id, created };
    });
  },

  async createGroup(name: string, createdBy: string, memberIds: string[]) {
    const others = [...new Set(memberIds)].filter((id) => id !== createdBy);
    if (!others.length) {
      throw HttpError.badRequest('A group needs at least one member besides the creator');
    }
    await ensureUsersExist([createdBy, ...others]);

    const chatId = await sequelize.transaction(async (t) => {
      const id = await chatRepository.createGroup(name, createdBy, t);
      await chatRepository.addMembers(id, [createdBy], 'admin', t);
      await chatRepository.addMembers(id, others, 'member', t);
      return id;
    });

    return chatRepository.findById(chatId);
  },

  async getChat(chatId: string): Promise<Chat & { members: ChatMember[] }> {
    const chat = await chatRepository.findById(chatId);
    if (!chat) throw HttpError.notFound('Chat not found');
    const members = await chatRepository.getMembers(chatId);
    return { ...chat, members };
  },

  async listUserChats(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw HttpError.notFound('User not found');
    return chatRepository.listForUser(userId);
  },

  async assertMember(chatId: string, userId: string) {
    const exists = await chatRepository.exists(chatId);
    if (!exists) throw HttpError.notFound('Chat not found');

    const role = await chatRepository.getMemberRole(chatId, userId);
    if (!role) throw HttpError.forbidden('User is not a member of this chat');
  },

  async assertChatExists(chatId: string) {
    if (!(await chatRepository.exists(chatId))) throw HttpError.notFound('Chat not found');
  },

  async renameGroup(chatId: string, requestedBy: string, name: string) {
    await getGroupOrFail(chatId);
    await assertAdmin(chatId, requestedBy);
    await chatRepository.rename(chatId, name);
    return chatRepository.findById(chatId);
  },

  async addMembers(chatId: string, requestedBy: string, userIds: string[]) {
    await getGroupOrFail(chatId);
    await assertAdmin(chatId, requestedBy);
    await ensureUsersExist(userIds);
    await chatRepository.addMembers(chatId, [...new Set(userIds)], 'member');
    return chatRepository.findById(chatId);
  },

  /**
   * Admins can remove anyone, members can only remove themselves (leave).
   * If the last admin leaves, the oldest remaining member is promoted.
   */
  async removeMember(chatId: string, requestedBy: string, userId: string) {
    await getGroupOrFail(chatId);

    if (requestedBy !== userId) {
      await assertAdmin(chatId, requestedBy);
    }

    return sequelize.transaction(async (t) => {
      const removed = await chatRepository.removeMember(chatId, userId, t);
      if (!removed) throw HttpError.notFound('User is not a member of this chat');

      const remaining = await chatRepository.getMembers(chatId, t);
      if (!remaining.length) {
        await chatRepository.delete(chatId, t);
        return { chatId, deleted: true };
      }

      if (!remaining.some((m) => m.role === 'admin')) {
        await chatRepository.setRole(chatId, remaining[0].userId, 'admin', t);
      }
      return { chatId, deleted: false };
    });
  },
};
