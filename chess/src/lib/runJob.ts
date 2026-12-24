import type { DecodeReport, Progress, StoredFile } from "./codec";

export type JobRequest = { type: "encode"; file: StoredFile } | { type: "decode"; text: string };
export type JobMessage =
  | { type: "progress"; done: number; total: number }
  | { type: "done"; result: string[] | DecodeReport }
  | { type: "error"; message: string };

type ResultOf<R extends JobRequest> = R["type"] extends "encode" ? string[] : DecodeReport;

/** Runs one job in its own worker. Aborting the signal stops it; the promise then never settles. */
export function runJob<R extends JobRequest>(
  request: R,
  onProgress: Progress,
  signal: AbortSignal,
): Promise<ResultOf<R>> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./codec.worker.ts", import.meta.url), { type: "module" });
    signal.addEventListener("abort", () => worker.terminate());
    worker.onmessage = ({ data }: MessageEvent<JobMessage>) => {
      if (data.type === "progress") return onProgress(data.done, data.total);
      worker.terminate();
      if (data.type === "done") resolve(data.result as ResultOf<R>);
      else reject(new Error(data.message));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("The background worker could not start. Reload the page and try again."));
    };
    worker.postMessage(request);
  });
}
