// Writes rules.public.md: exactly what the bot is told in public, put together from the private table's rules and the changes in rules.mjs. Usage: node show-rules.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { publicRules } from './rules.mjs';
writeFileSync(new URL('./rules.public.md', import.meta.url), publicRules(readFileSync(new URL('../table/site/rules.md', import.meta.url), 'utf8')));
