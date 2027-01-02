self.onmessage = async (event: MessageEvent<string>) => {
  try {
    const stream = new Blob([event.data]).stream().pipeThrough(new CompressionStream("gzip"));
    const compressed = await new Response(stream).arrayBuffer();
    self.postMessage(compressed, { transfer: [compressed] });
  } catch {
    self.postMessage(null);
  }
};
