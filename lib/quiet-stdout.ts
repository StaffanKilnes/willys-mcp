/**
 * Over stdio, stdout carries the MCP messages, so a stray console.log breaks
 * the stream and the client logs a parse error for every line. Drop debug
 * output, or send it to stderr when WILLYS_DEBUG=1.
 *
 * Import this before anything that might log while it loads.
 */
export function quietStdout(debug: boolean, target: Console = console): void {
  const write = debug
    ? (...args: unknown[]) => target.error(...args)
    : () => {};
  target.log = write;
  target.info = write;
  target.debug = write;
}

quietStdout(process.env.WILLYS_DEBUG === "1");
