/**
 * Markdown-lite for exercise text: `**bold**`, `` `inline code` `` and newlines.
 * The challenge problem and hints are authored with exactly these three things,
 * so a full markdown renderer would be overkill.
 */
export function ExerciseMarkdown({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={`whitespace-pre-line ${className}`}>
      {text.split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g).map((chunk, i) => {
        if (chunk.startsWith("**") && chunk.endsWith("**")) {
          return <strong key={i}>{chunk.slice(2, -2)}</strong>;
        }
        if (chunk.startsWith("`") && chunk.endsWith("`")) {
          return (
            <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[12.5px]">
              {chunk.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{chunk}</span>;
      })}
    </div>
  );
}
