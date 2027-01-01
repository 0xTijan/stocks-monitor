import { ScriptMistake } from "@/lib/evaluator";

/** A message, and the line of the script it is about with the wrong part marked */
export default function Mistake({ error, onShow }: { error: Error; onShow?: () => void }) {
  const parts = error instanceof ScriptMistake ? error.parts : null;
  const line = parts && (
    <code className="block overflow-x-auto whitespace-pre font-mono text-xs leading-6 text-muted">
      {parts[0].trimStart()}<mark className="rounded-sm bg-down/25 px-0.5 text-ink underline decoration-down decoration-wavy underline-offset-4">{parts[1]}</mark>{parts[2]}
    </code>
  );
  return (
    <div className="min-w-0">
      <p>{error.message}</p>
      {line && (onShow ? <button type="button" onClick={onShow} className="mt-1 block max-w-full text-left">{line}</button> : <div className="mt-1">{line}</div>)}
    </div>
  );
}
