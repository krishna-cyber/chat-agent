import { MastraCompositeStore } from '@mastra/core/storage';
import { DuckDBStore } from '@mastra/duckdb';
import { MongoDBStore } from '@mastra/mongodb';
// read below at import time, so .env must be loaded first
import '../load-env.js';

const uri = process.env.MONGODB_URI;
if (!uri) {
  throw new Error('MONGODB_URI is not set (see .env.example)');
}

// DuckDB is a single local file that one process can open, and traces hold
// visitors' messages, so it is for development only
export const observabilityEnabled =
  (process.env.NODE_ENV ?? 'development') === 'development';

export const storage = new MastraCompositeStore({
  id: 'composite-storage',
  // conversation memory (mastra_threads / mastra_messages)
  default: new MongoDBStore({
    id: 'mongodb-storage',
    uri,
    dbName: process.env.MONGODB_DB_NAME ?? 'chat-agent',
  }),
  // traces and metrics: MongoDB cannot store metrics
  domains: observabilityEnabled
    ? {
        observability: new DuckDBStore({
          path: process.env.DUCKDB_PATH || 'mastra.duckdb',
        }).observability,
      }
    : {},
});
