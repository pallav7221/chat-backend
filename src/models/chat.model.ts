import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../config/db';
import { ChatType } from '../types';
import type { ChatMemberModel } from './chatMember.model';

export class ChatModel extends Model<InferAttributes<ChatModel>, InferCreationAttributes<ChatModel>> {
  declare id: CreationOptional<string>;
  declare type: ChatType;
  declare name: CreationOptional<string | null>;
  declare directKey: CreationOptional<string | null>;
  declare createdBy: string;
  declare lastMessageAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare members?: NonAttribute<ChatMemberModel[]>;
}

ChatModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    type: { type: DataTypes.STRING(10), allowNull: false },
    name: { type: DataTypes.STRING(100), allowNull: true },
    directKey: { type: DataTypes.STRING(80), allowNull: true, unique: true },
    createdBy: { type: DataTypes.UUID, allowNull: false },
    lastMessageAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'chats' },
);
