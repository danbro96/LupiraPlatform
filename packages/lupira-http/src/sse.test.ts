import { describe, expect, it } from 'vitest';
import { readSse, type SseFrame } from './sse.ts';

const bytes = (s: string) => new TextEncoder().encode(s);

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

async function collect(body: ReadableStream<Uint8Array>, signal?: AbortSignal): Promise<SseFrame[]> {
  const frames: SseFrame[] = [];
  for await (const frame of readSse(body, signal)) frames.push(frame);
  return frames;
}

describe('readSse', () => {
  it('reassembles lines and multibyte characters split across chunks', async () => {
    const all = bytes('event: changed\ndata: {"name":"Räksmörgås"}\n\n');
    const chunks = [all.slice(0, 3), all.slice(3, 15), all.slice(15, 32), all.slice(32)];
    expect(await collect(streamOf(chunks))).toEqual([{ event: 'changed', data: '{"name":"Räksmörgås"}' }]);
  });

  it('accepts CRLF, CR and LF line ends, including a CRLF split across chunks', async () => {
    const chunks = [bytes('data: a\r'), bytes('\n\r\ndata: b\r\rdata: c\n\n')];
    expect(await collect(streamOf(chunks))).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
      { event: 'message', data: 'c' },
    ]);
  });

  it('joins multi-line data and ignores comments, retry and unknown fields', async () => {
    const text = ': keep-alive\nretry: 1000\nfoo: bar\nevent: chat\ndata: one\ndata:two\ndata\n\n';
    expect(await collect(streamOf([bytes(text)]))).toEqual([{ event: 'chat', data: 'one\ntwo\n' }]);
  });

  it('skips a blank line with no data and carries the last id forward', async () => {
    const text = 'event: lost\n\nid: 7\ndata: a\n\ndata: b\n\n';
    expect(await collect(streamOf([bytes(text)]))).toEqual([
      { event: 'message', data: 'a', id: '7' },
      { event: 'message', data: 'b', id: '7' },
    ]);
  });

  it('drops a trailing frame that never got its blank line', async () => {
    expect(await collect(streamOf([bytes('data: done\n\ndata: cut')]))).toEqual([{ event: 'message', data: 'done' }]);
  });

  it('ends and cancels the body when the signal aborts mid-read', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(bytes('data: a\n\n')),
      cancel: () => {
        cancelled = true;
      },
    });
    const abort = new AbortController();
    const frames: SseFrame[] = [];
    for await (const frame of readSse(body, abort.signal)) {
      frames.push(frame);
      setTimeout(() => abort.abort(), 5);
    }
    expect(frames).toEqual([{ event: 'message', data: 'a' }]);
    expect(cancelled).toBe(true);
  });

  it('cancels the body when the consumer stops early', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(bytes('data: a\n\ndata: b\n\n')),
      cancel: () => {
        cancelled = true;
      },
    });
    for await (const frame of readSse(body)) {
      expect(frame.data).toBe('a');
      break;
    }
    expect(cancelled).toBe(true);
  });
});
