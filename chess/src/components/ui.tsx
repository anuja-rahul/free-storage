import { type ReactNode, useState } from "react";

export const buttonClass =
  "rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:opacity-90 disabled:opacity-50";
export const quietButtonClass =
  "rounded-md border border-line px-4 py-2 font-medium hover:bg-panel disabled:opacity-50";

export function download(name: string, parts: BlobPart[], type: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function DropZone(props: {
  title: string;
  hint: string;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length) props.onFiles(files);
      }}
      className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed px-6 py-12 text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${
        over ? "border-accent bg-panel" : "border-line hover:border-accent"
      }`}
    >
      <span className="text-lg font-medium">{props.title}</span>
      <span className="text-sm text-muted">{props.hint}</span>
      <input
        type="file"
        className="sr-only"
        accept={props.accept}
        multiple={props.multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ""; // lets the same file be chosen again
          if (files.length) props.onFiles(files);
        }}
      />
    </label>
  );
}

export function ProgressBar({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div className="flex flex-col gap-2">
      <p>
        {label}
        {total > 0 && ` ${done} of ${total}`}
      </p>
      <progress className="h-2 w-full accent-accent" value={done} max={total || 1} aria-label={label} />
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md border border-danger px-4 py-3 text-danger">
      {children}
    </p>
  );
}

/** Games laid out like a chessboard, one numbered square per game. */
export function GameGrid({ total, square }: { total: number; square: (index: number, shade: string) => ReactNode }) {
  return (
    <ol className="grid w-full max-w-md grid-cols-10 overflow-hidden rounded-md text-sm tabular-nums">
      {Array.from({ length: total }, (_, i) => (
        <li key={i} className="aspect-square">
          {square(i, (Math.floor(i / 10) + i) % 2 ? "bg-square-dark" : "bg-square-light")}
        </li>
      ))}
    </ol>
  );
}
