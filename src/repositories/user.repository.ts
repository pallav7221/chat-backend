import { Op, Transaction } from 'sequelize';
import { UserModel } from '../models';
import { User } from '../types';

const toUser = (m: UserModel): User => ({
  id: m.id,
  name: m.name,
  email: m.email,
  createdAt: m.createdAt.toISOString(),
});

export const userRepository = {
  async create(name: string, email: string): Promise<User> {
    const user = await UserModel.create({ name, email });
    return toUser(user);
  },

  async findById(id: string): Promise<User | null> {
    const user = await UserModel.findByPk(id);
    return user ? toUser(user) : null;
  },

  async list(): Promise<User[]> {
    const users = await UserModel.findAll({ order: [['name', 'ASC']] });
    return users.map(toUser);
  },

  /** Returns the ids from the input that don't exist in the table. */
  async findMissing(ids: string[], transaction?: Transaction): Promise<string[]> {
    if (!ids.length) return [];
    const found = await UserModel.findAll({
      attributes: ['id'],
      where: { id: { [Op.in]: ids } },
      transaction,
    });
    const foundIds = new Set(found.map((u) => u.id));
    return ids.filter((id) => !foundIds.has(id));
  },
};
