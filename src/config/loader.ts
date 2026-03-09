/**
 * Configuration for the outbound playbook MCP server.
 * Minimal — just the database path for now.
 */

import { z } from 'zod';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { parse } from 'yaml';

const ConfigSchema = z.object({
  database: z.object({
    path: z.string().default(
      join(homedir(), '.config', 'outbound-playbook', 'campaigns.db')
    ),
  }).default({}),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const configDir = join(homedir(), '.config', 'outbound-playbook');
  const configPath = join(configDir, 'config.yaml');

  if (existsSync(configPath)) {
    const raw = readFileSync(configPath, 'utf-8');
    const parsed = parse(raw);
    return ConfigSchema.parse(parsed);
  }

  // Ensure config dir exists
  if (!existsSync(configDir)) {
    mkdirSync(configDir, { recursive: true });
  }

  return ConfigSchema.parse({});
}
