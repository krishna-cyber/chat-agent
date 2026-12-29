import { MongoDBStore } from '@mastra/mongodb';
// read below at import time, so .env must be loaded first
import '../load-env.js';

const uri = process.env.MONGODB_URI;
if (!uri) {
  throw new Error('MONGODB_URI is not set (see .env.example)');
}

// conversation memory (mastra_threads / mastra_messages)
export const storage = new MongoDBStore({
  id: 'mongodb-storage',
  uri,
  dbName: process.env.MONGODB_DB_NAME ?? 'chat-agent',
});
