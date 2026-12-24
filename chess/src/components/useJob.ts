import { useCallback, useEffect, useRef, useState } from "react";

export type JobState<T> =
  | { status: "idle" }
  | { status: "running"; done: number; total: number }
  | { status: "done"; result: T }
  | { status: "error"; message: string };

type Work<T> = (onProgress: (done: number, total: number) => void, signal: AbortSignal) => Promise<T>;

/** Tracks one job at a time; starting another or unmounting drops the previous one. */
export function useJob<T>() {
  const [state, setState] = useState<JobState<T>>({ status: "idle" });
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  const start = useCallback(async (work: Work<T>) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const update = (next: JobState<T>) => {
      if (!controller.signal.aborted) setState(next);
    };
    update({ status: "running", done: 0, total: 0 });
    try {
      const result = await work(
        (done, total) => update({ status: "running", done, total }),
        controller.signal,
      );
      update({ status: "done", result });
    } catch (error) {
      update({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }, []);

  return { state, start };
}
