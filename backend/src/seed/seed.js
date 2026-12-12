// npm run seed            → loads demo data into MONGODB_URI (asks for --yes first: it wipes the data)
// npm run seed -- --yes   → no question
import readline from 'node:readline/promises';
import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../db.js';
import { loadDemoData } from './loadDemo.js';

const main = async () => {
  if (env.mongodbUri === 'memory') {
    console.log('MONGODB_URI=memory already loads demo data on every `npm run dev`. Nothing to do.');
    return;
  }
  if (env.isProd && !process.argv.includes('--force-production')) {
    throw new Error('Refusing to wipe a production database. Pass --force-production if you really mean it.');
  }
  if (!process.argv.includes('--yes')) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question('This DELETES all users, products, orders, enquiries and settings in the database, then loads demo data. Type "yes": ');
    rl.close();
    if (answer.trim().toLowerCase() !== 'yes') return console.log('Cancelled.');
  }
  await connectDb();
  const counts = await loadDemoData();
  console.log('Demo data loaded:', counts);
};

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb().catch(() => {}));
