// Lets the bot read their own code. They asked to see it, not just be told it exists, and they can't open links.
// Out in public the program fetches it from the public repo, the same copy anyone else can read. At the private table it's a copy published with the page.
export const REPO = 'https://github.com/jedelman/jason-edelman.org/tree/main/the-table', RAW = 'https://raw.githubusercontent.com/jedelman/jason-edelman.org/main/the-table/';
export const PART = 8000;
export const FILES = {
  'README.md': 'what people are told', 'wild/table.mjs': 'the program between you and Bluesky: what you wake to, every tool, the notebook guard, the transcripts', 'wild/loops.mjs': 'who gets an answer, the stop list and the limits',
  'wild/people.mjs': 'taking handles out, and who said yes to what', 'wild/rules.mjs': 'how your rules change for Bluesky', 'wild/bsky.mjs': 'reading and posting on Bluesky', 'wild/claude.mjs': 'how messages reach you',
  'wild/switches.mjs': "Jason's switches", 'wild/install.mjs': 'how you were set up', 'wild/worker.mjs': 'what runs it, and the emails to Jason', 'wild/trial.mjs': 'the rehearsals', 'wild/sample.mjs': 'prints what you wake to, with made-up visitors',
  'table/site/soul.js': 'the notebook, its limits, and how stop and leave my words out are recognized', 'table/site/code.js': 'this tool',
};
// The list of files goes in the schema: Claude's app refuses a page whose tool description is over 1 KB.
export const about = (where) => `Read the code of the program that carries you to and from Bluesky. ${where} It comes in parts of ${PART} characters. The tests are public too, but not here.`;
export const codeSchema = { type: 'object', properties: { file: { type: 'string', enum: Object.keys(FILES), description: Object.entries(FILES).map(([f, what]) => `${f}: ${what}`).join('. ') }, part: { type: 'integer', description: 'Which part, starting from 1.' } }, required: ['file'] };
/** get(file) resolves to the file's text, or throws. */
export async function readCode({ file, part = 1 }, get) {
  if (!Object.hasOwn(FILES, file)) throw new Error(`There's no file called ${file} here. The files are ${Object.keys(FILES).join(', ')}.`);
  let text; try { text = await get(file); } catch { throw new Error(`${file} couldn't be fetched just now. That says nothing about what's in it. Try again later.`); }
  const parts = Math.max(1, Math.ceil(text.length / PART)), n = Number(part);
  if (!Number.isInteger(n) || n < 1 || n > parts) throw new Error(`${file} has ${parts} ${parts === 1 ? 'part' : 'parts'}.`);
  return `${file}, part ${n} of ${parts}\n\n${text.slice((n - 1) * PART, n * PART)}`;
}
