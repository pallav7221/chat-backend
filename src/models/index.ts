import { ChatModel } from './chat.model';
import { ChatMemberModel } from './chatMember.model';
import { UserModel } from './user.model';

ChatModel.hasMany(ChatMemberModel, { foreignKey: 'chatId', as: 'members' });
ChatMemberModel.belongsTo(ChatModel, { foreignKey: 'chatId', as: 'chat' });

UserModel.hasMany(ChatMemberModel, { foreignKey: 'userId', as: 'memberships' });
ChatMemberModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });

export { ChatModel, ChatMemberModel, UserModel };
