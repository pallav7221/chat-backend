import { sequelize } from '../config/db';
import { UserModel } from '../models';

const users = [
  { name: 'Aarav Shah', email: 'aarav@example.com' },
  { name: 'Priya Mehta', email: 'priya@example.com' },
  { name: 'Rohan Patel', email: 'rohan@example.com' },
  { name: 'Neha Iyer', email: 'neha@example.com' },
];

async function run() {
  await UserModel.bulkCreate(users, { ignoreDuplicates: true });
  const all = await UserModel.findAll({ order: [['createdAt', 'ASC']], raw: true });
  console.table(all.map(({ id, name, email }) => ({ id, name, email })));
}

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
