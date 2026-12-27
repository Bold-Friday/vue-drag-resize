/** The documentation must say what the code does. */
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { camelize } from 'vue';
import { describe, expect, it } from 'vitest';
import component from '../src/VueDragResize.vue';
// @ts-expect-error a plain script without types
import { buildDocs, PAGES } from '../scripts/build-llms.mjs';

const read = (file: string) => readFileSync(file, 'utf8');
const pages: [string, string][] = (PAGES as string[]).map((file) => [file, read(file)]);
const { props, emits } = component as unknown as {
  props: Record<string, { default?: unknown }>;
  emits: string[];
};
const readme = read('README.md');
const api = read('docs/api.md');

describe('generated files', () => {
  it.each([...(buildDocs() as Map<string, string>)])('%s is fresh (if not, run `npm run docs:llms`)', (file, text) => {
    expect(read(file) === text).toBe(true);
  });

  it('llms-full.txt starts with a list of contents, and the numbers of the lines are right', () => {
    const lines = read('llms-full.txt').split('\n');
    const contents = [...lines.join('\n').split('\n---\n')[0]!.matchAll(/^- Line (\d+), (\S+): /gm)];
    expect(contents.map((item) => item[2])).toEqual((PAGES as string[]).filter((file) => file !== 'docs/README.zh-CN.md'));
    for (const [, line, file] of contents) expect(lines[Number(line) - 1]).toMatch(new RegExp(`^Source: .*/${file}$`));
  });

  it.each(pages)('%s: every complete component comes from examples/', (_, text) => {
    const components = text.match(/```vue\n/g) ?? [];
    expect(text.match(/<!-- example: \S+\.vue -->\n```vue\n/g) ?? []).toHaveLength(components.length);
  });
});

describe('props and events', () => {
  const rows = new Map([...readme.matchAll(/^\| `(\w+)` \| (.+?)(?<!\\) \| (.+?) \|/gm)].map((row) => [row[1]!, row[3]!]));

  it.each(Object.entries(props))('prop %s is in README.md and docs/api.md with its default value', (name, { default: value }) => {
    const section = api.split(`\n#### \`${name}\`\n\n`)[1];
    expect(section).toBeDefined();
    if (name === 'ariaValueText') return; // a function, described in words
    const actual = typeof value === 'function' ? (value as () => unknown)() : value;
    const written = Array.isArray(actual)
      ? `[${actual.map((item) => `'${item}'`).join(', ')}]`
      : typeof actual === 'string'
        ? `'${actual}'`
        : String(actual);
    expect(section!.split('\n')[0]).toContain(`default \`${written}\`.`);
    expect(rows.get(name)).toBe(name === 'sticks' ? 'all eight' : `\`${written}\``);
  });

  it('README.md has no props that do not exist', () => {
    const table = readme.split('\n## Props\n')[1]!.split('\n## ')[0]!;
    expect([...table.matchAll(/^\| `(\w+)`/gm)].map((row) => row[1]).sort()).toEqual(Object.keys(props).sort());
  });

  it.each(emits)('event %s is in README.md and docs/api.md', (name) => {
    expect(readme).toContain(`\n| \`${name}\` |`);
    expect(api).toMatch(new RegExp(`\n#### .*\`${name}\``));
  });

  it.each(pages)('%s: the short examples use only names that exist', (_, text) => {
    // The last three are events of the browser: they reach the root element of the block.
    const known = new Set([...Object.keys(props), ...emits, 'ref', 'key', 'class', 'style', 'pointerdown', 'keydown', 'focusin']);
    for (const [, tag] of text.matchAll(/<(?:VueDragResize|vue-drag-resize)\s((?:"[^"]*"|[^">])*)>/g)) {
      const names = tag!.replace(/"[^"]*"/g, '').match(/[^\s=/]+/g) ?? [];
      for (const name of names) {
        if (name === 'v-for' || name === 'v-else') continue;
        expect(known).toContain(camelize(name.replace(/^(v-model:|:|@)/, '').replace(/\..*/, '')));
      }
    }
  });
});

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

it.each([...pages, ...['AGENTS.md', 'CONTRIBUTING.md', 'MAINTAINING.md', 'SECURITY.md', 'CHANGELOG.md'].map((file): [string, string] => [file, read(file)])])(
  '%s: links to files and headings are not broken',
  (file, text) => {
    for (const [, path, anchor] of text.matchAll(/\]\((?!https?:)([^)#]*)(?:#([^)]*))?\)/g)) {
      const target = path ? posix.join(posix.dirname(file), path) : file;
      expect(existsSync(target), `${file} → ${target}`).toBe(true);
      if (!anchor) continue;
      const titles = [...read(target).matchAll(/^#+ (.+)$/gm)].map((title) => slug(title[1]!));
      expect(titles, `${file} → ${target}`).toContain(anchor);
    }
  },
);
