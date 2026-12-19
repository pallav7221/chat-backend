import { Transaction } from 'sequelize';
import { ChatMemberModel, ChatModel } from '../models';
import { Chat, ChatMember, MemberRole } from '../types';

const membersInclude = {
  model: ChatMemberModel,
  as: 'members',
  attributes: ['userId', 'joinedAt'],
};

const toChat = (m: ChatModel): Chat => ({
  id: m.id,
  type: m.type,
  name: m.name ?? null,
  createdBy: m.createdBy,
  lastMessageAt: m.lastMessageAt ? m.lastMessageAt.toISOString() : null,
  createdAt: m.createdAt.toISOString(),
  memberIds: [...(m.members ?? [])]
    .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
    .map((cm) => cm.userId),
});

export const chatRepository = {
  async findById(chatId: string, transaction?: Transaction): Promise<Chat | null> {
    const chat = await ChatModel.findByPk(chatId, { include: [membersInclude], transaction });
    return chat ? toChat(chat) : null;
  },

  async exists(chatId: string): Promise<boolean> {
    const count = await ChatModel.count({ where: { id: chatId } });
    return count > 0;
  },

  /** Returns the chat id and whether it was newly created. */
  async findOrCreateDirect(
    directKey: string,
    createdBy: string,
    transaction: Transaction,
  ): Promise<{ id: string; created: boolean }> {
    const [chat, created] = await ChatModel.findOrCreate({
      where: { directKey },
      defaults: { type: 'direct', directKey, createdBy },
      transaction,
    });
    return { id: chat.id, created };
  },

  async createGroup(name: string, createdBy: string, transaction: Transaction): Promise<string> {
    const chat = await ChatModel.create({ type: 'group', name, createdBy }, { transaction });
    return chat.id;
  },

  async addMembers(chatId: string, userIds: string[], role: MemberRole, transaction?: Transaction): Promise<void> {
    if (!userIds.length) return;
    await ChatMemberModel.bulkCreate(
      userIds.map((userId) => ({ chatId, userId, role })),
      { ignoreDuplicates: true, transaction },
    );
  },

  async removeMember(chatId: string, userId: string, transaction?: Transaction): Promise<boolean> {
    const deleted = await ChatMemberModel.destroy({ where: { chatId, userId }, transaction });
    return deleted > 0;
  },

  async getMembers(chatId: string, transaction?: Transaction): Promise<ChatMember[]> {
    const rows = await ChatMemberModel.findAll({
      where: { chatId },
      order: [
        ['joinedAt', 'ASC'],
        ['userId', 'ASC'],
      ],
      transaction,
    });
    return rows.map((r) => ({ userId: r.userId, role: r.role, joinedAt: r.joinedAt.toISOString() }));
  },

  async getMemberRole(chatId: string, userId: string, transaction?: Transaction): Promise<MemberRole | null> {
    const row = await ChatMemberModel.findOne({ where: { chatId, userId }, attributes: ['role'], transaction });
    return row?.role ?? null;
  },

  async setRole(chatId: string, userId: string, role: MemberRole, transaction?: Transaction): Promise<void> {
    await ChatMemberModel.update({ role }, { where: { chatId, userId }, transaction });
  },

  async rename(chatId: string, name: string): Promise<void> {
    await ChatModel.update({ name }, { where: { id: chatId } });
  },

  async touchLastMessage(chatId: string): Promise<void> {
    await ChatModel.update({ lastMessageAt: new Date() }, { where: { id: chatId } });
  },

  async delete(chatId: string, transaction?: Transaction): Promise<void> {
    await ChatModel.destroy({ where: { id: chatId }, transaction });
  },

  async listForUser(userId: string): Promise<Chat[]> {
    const memberships = await ChatMemberModel.findAll({ where: { userId }, attributes: ['chatId'] });
    if (!memberships.length) return [];

    const chats = await ChatModel.findAll({
      where: { id: memberships.map((m) => m.chatId) },
      include: [membersInclude],
    });

    const sortKey = (c: ChatModel) => (c.lastMessageAt ?? c.createdAt).getTime();
    return chats.sort((a, b) => sortKey(b) - sortKey(a)).map(toChat);
  },
};
