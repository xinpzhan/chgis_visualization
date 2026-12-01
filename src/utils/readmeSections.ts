import readmeRaw from '../../README.md?raw';

export type ReadmeBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'link'; label: string; href: string };

/**
 * Parses `## <heading>` sections from README.md into paragraph and bullet-list blocks,
 * skipping fenced code blocks.
 */
export function parseReadmeSections(markdown: string): Record<string, ReadmeBlock[]> {
  const sections: Record<string, ReadmeBlock[]> = {};
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let currentHeading: string | null = null;
  let inCodeFence = false;
  let paragraphBuffer: string[] = [];
  let listBuffer: string[] = [];

  const flushParagraph = () => {
    if (currentHeading && paragraphBuffer.length > 0) {
      sections[currentHeading].push({
        type: 'paragraph',
        text: paragraphBuffer.join(' '),
      });
      paragraphBuffer = [];
    }
  };

  const flushList = () => {
    if (currentHeading && listBuffer.length > 0) {
      sections[currentHeading].push({
        type: 'list',
        items: listBuffer,
      });
      listBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushParagraph();
      flushList();
      inCodeFence = !inCodeFence;
      continue;
    }

    if (inCodeFence) continue;

    if (trimmed.startsWith('## ')) {
      flushParagraph();
      flushList();
      currentHeading = trimmed.slice(3).trim();
      sections[currentHeading] ??= [];
      continue;
    }

    if (!currentHeading) continue;

    if (trimmed === '') {
      flushParagraph();
      flushList();
      continue;
    }

    if (trimmed.startsWith('- ')) {
      flushParagraph();
      listBuffer.push(trimmed.slice(2).trim());
    } else {
      flushList();
      paragraphBuffer.push(trimmed);
    }
  }

  flushParagraph();
  flushList();

  return sections;
}

/**
 * Tokenizes inline `**bold**` and `[label](https://...)` markdown segments safely without HTML injection.
 */
export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push({ type: 'text', text: text.slice(lastIndex, index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ type: 'bold', text: match[1] });
    } else if (match[2] !== undefined && match[3] !== undefined) {
      tokens.push({ type: 'link', label: match[2], href: match[3] });
    }
    lastIndex = index + match[0].length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return tokens;
}

export const README_SECTIONS = parseReadmeSections(readmeRaw);
