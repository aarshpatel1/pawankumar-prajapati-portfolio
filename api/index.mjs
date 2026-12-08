import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAdminApiRequest } from '../server/adminApiHandler.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export default async function handler(req, res) {
  await handleAdminApiRequest(req, res, rootDir);
}
