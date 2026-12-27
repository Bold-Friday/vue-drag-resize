/**
 * `npm run docs:llms`
 *
 * 1. Puts the code of `examples/` into the documentation: a line `<!-- example: basic.vue -->` and the code block after it.
 * 2. Joins the documentation into `llms-full.txt`, with a list of contents at the start.
 * 3. Copies `llms.txt` and `llms-full.txt` to `demo/public/`, so that the site of the demo has them.
 *
 * `tests/docs.test.ts` calls `buildDocs()` and fails if a file on the disk is not the same.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const REPOSITORY = 'https://github.com/Bold-Friday/vue-drag-resize';

const recipes = readdirSync(join(root, 'docs/recipes')).sort().map((name) => `docs/recipes/${name}`);
/** What goes into `llms-full.txt`, in this order. */
const PARTS = ['README.md', 'docs/guide.md', 'docs/api.md', 'docs/accessibility.md', ...recipes, 'MIGRATION.md'];
export const PAGES = [...PARTS, 'docs/README.zh-CN.md'];

const insertExamples = (text) =>
  text.replace(
    /(<!-- example: (\S+) -->\n```\w+\n)[^]*?(?<=\n)```/g,
    (_, start, name) => `${start}${read(`examples/${name}`)}\`\`\``,
  );

/** Links between the files do not work in one joined file, so they become addresses on GitHub. */
const absoluteLinks = (text, file) =>
  text.replace(/\]\((?!https?:|#)([^)#]*)/g, (_, path) => `](${REPOSITORY}/blob/main/${posix.join(posix.dirname(file), path)}`);

const plain = (text, file) =>
  absoluteLinks(text, file)
    .replace(/^English \|.*\n+/, '')
    .replace(/^\[!\[.*\n/gm, '')
    .replace(/^<!-- .* -->\n/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const headings = (text, level) => {
  const prose = text.replace(/^```[^]*?^```$/gm, '');
  return [...prose.matchAll(new RegExp(`^#{${level}} (.+)$`, 'gm'))].map((heading) => heading[1]);
};

/** The parts with a list of contents before them. The numbers of the lines are for a reader that opens the file in pieces. */
function joinParts(texts) {
  const separator = '\n---\n\n';
  const intro = (contents) => `# vue-drag-resize: all of the documentation in one file

Every page starts with a line "Source:". Links lead to the same pages on GitHub; what they lead to is also in this file.

${contents.join('\n')}
`;
  const lines = (text) => text.split('\n').length - 1;
  let line = lines(intro(PARTS)) + lines(separator) + 1;
  const contents = PARTS.map((file, i) => {
    const sections = headings(texts[i], 2).join('; ');
    const item = `- Line ${line}, ${file}: ${headings(texts[i], 1)[0]}${sections && `. ${sections}`}`;
    line += lines(texts[i]) + lines(separator);
    return item;
  });
  return [intro(contents), ...texts].join(separator);
}

/** Every generated file with the text it must have. */
export function buildDocs() {
  const files = new Map(PAGES.map((file) => [file, insertExamples(read(file))]));
  const full = PARTS.map((file) => `Source: ${REPOSITORY}/blob/main/${file}\n\n${plain(files.get(file), file)}\n`);
  files.set('llms-full.txt', joinParts(full));
  files.set('demo/public/llms.txt', read('llms.txt'));
  files.set('demo/public/llms-full.txt', files.get('llms-full.txt'));
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, text] of buildDocs()) writeFileSync(join(root, file), text);
  console.log(`llms-full.txt: ${PARTS.length} files, ${Math.round(read('llms-full.txt').length / 1024)} KB`);
}
