import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { MemberRole } from '../types';

export class ChatMemberModel extends Model<
  InferAttributes<ChatMemberModel>,
  InferCreationAttributes<ChatMemberModel>
> {
  declare chatId: string;
  declare userId: string;
  declare role: CreationOptional<MemberRole>;
  declare joinedAt: CreationOptional<Date>;
}

ChatMemberModel.init(
  {
    chatId: { type: DataTypes.UUID, primaryKey: true },
    userId: { type: DataTypes.UUID, primaryKey: true },
    role: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'member' },
    joinedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'chat_members', createdAt: 'joinedAt', updatedAt: false },
);
