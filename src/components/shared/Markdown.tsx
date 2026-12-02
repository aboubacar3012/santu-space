import { Fragment } from "react";
import { parseMarkdown, type Inline } from "@/lib/markdown";

function Inlines({ items }: { items: Inline[] }) {
  return items.map((item, index) => {
    switch (item.type) {
      case "strong": return <strong key={index}>{item.value}</strong>;
      case "em": return <em key={index}>{item.value}</em>;
      case "code": return <code key={index}>{item.value}</code>;
      case "link": return <a key={index} href={item.href} target="_blank" rel="noopener noreferrer nofollow">{item.value}</a>;
      default: return <Fragment key={index}>{item.value}</Fragment>;
    }
  });
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  return (
    <div className={`markdown${className ? ` ${className}` : ""}`}>
      {parseMarkdown(source).map((block, index) => {
        switch (block.type) {
          case "heading": {
            const Tag = (["h3", "h4", "h5"] as const)[block.level - 1];
            return <Tag key={index}><Inlines items={block.inline} /></Tag>;
          }
          case "quote": return <blockquote key={index}><Inlines items={block.inline} /></blockquote>;
          case "code": return <pre key={index}><code>{block.value}</code></pre>;
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return <Tag key={index}>{block.items.map((item, i) => <li key={i}><Inlines items={item} /></li>)}</Tag>;
          }
          default: return <p key={index}><Inlines items={block.inline} /></p>;
        }
      })}
    </div>
  );
}
