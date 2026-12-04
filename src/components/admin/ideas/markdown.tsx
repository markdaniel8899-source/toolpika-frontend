"use client";

import { type ReactNode } from "react";

/**
 * A tiny, safe Markdown renderer for the strategist replies.
 *
 * The admin dashboard has no Markdown dependency and the model output is
 * plain text, so a focused subset is enough: headings, bullet and numbered
 * lists, paragraphs, plus inline bold, italic, code and links.
 *
 * Nothing is injected with `dangerouslySetInnerHTML`, so a reply can never
 * smuggle markup into the page.
 */

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>()]+)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  INLINE_PATTERN.lastIndex = 0;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > cursor) {
      nodes.push(text.slice(cursor, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${match.index}`;

    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--ap-ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-[var(--ap-hover)] px-1.5 py-0.5 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("[")) {
      const split = token.indexOf("](");
      const label = token.slice(1, split);
      const href = token.slice(split + 2, -1);
      nodes.push(
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[var(--ap-accent)] underline-offset-2 hover:text-[var(--ap-accent)]"
        >
          {label}
        </a>,
      );
    } else if (token.startsWith("http")) {
      nodes.push(
        <a
          key={key}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[var(--ap-accent)] underline-offset-2 hover:text-[var(--ap-accent)]"
        >
          {token}
        </a>,
      );
    } else {
      nodes.push(
        <em key={key}>{token.slice(1, -1)}</em>,
      );
    }

    cursor = match.index + token.length;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}

interface Block {
  type: "paragraph" | "heading" | "bullet" | "ordered";
  text: string;
}

/** Group raw Markdown lines into simple blocks. */
function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];

  for (const rawLine of content.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line.trim());
    if (heading) {
      blocks.push({ type: "heading", text: heading[2] });
      continue;
    }

    const bullet = /^[-*•]\s+(.*)$/.exec(line.trim());
    if (bullet) {
      blocks.push({ type: "bullet", text: bullet[1] });
      continue;
    }

    const ordered = /^\d+[.)]\s+(.*)$/.exec(line.trim());
    if (ordered) {
      blocks.push({ type: "ordered", text: ordered[1] });
      continue;
    }

    blocks.push({ type: "paragraph", text: line });
  }

  return blocks;
}

export function Markdown({ content }: { content: string }) {
  const blocks = toBlocks(content);

  return (
    <div className="ap-md">
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          return (
            <p key={key} className="ap-md-heading">
              {renderInline(block.text, key)}
            </p>
          );
        }
        if (block.type === "bullet" || block.type === "ordered") {
          return (
            <p key={key} className="ap-md-list">
              <span className="ap-md-marker" aria-hidden="true">
                {block.type === "ordered" ? `${index + 1}.` : "•"}
              </span>
              <span>{renderInline(block.text, key)}</span>
            </p>
          );
        }
        return (
          <p key={key} className="ap-md-paragraph">
            {renderInline(block.text, key)}
          </p>
        );
      })}
    </div>
  );
}
