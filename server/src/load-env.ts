import { existsSync } from 'node:fs';

// Mastra (src/mastra) reads process.env at import time, before ConfigModule
// has loaded .env, so load it first. A variable already set wins.
if (existsSync('.env')) process.loadEnvFile('.env');
