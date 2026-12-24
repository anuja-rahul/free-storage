import { CodecError, decodePgn, encodeFile } from "./codec";
import type { JobRequest, JobMessage } from "./runJob";

const send = (message: JobMessage) => self.postMessage(message);
const onProgress = (done: number, total: number) => send({ type: "progress", done, total });

self.onmessage = async ({ data }: MessageEvent<JobRequest>) => {
  try {
    const result =
      data.type === "encode"
        ? await encodeFile(data.file, onProgress)
        : await decodePgn(data.text, onProgress);
    send({ type: "done", result });
  } catch (error) {
    if (!(error instanceof CodecError)) console.error(error);
    send({
      type: "error",
      message: error instanceof CodecError ? error.message : "Something went wrong while processing.",
    });
  }
};
