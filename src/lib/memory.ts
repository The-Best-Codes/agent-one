export const MAX_MEMORY_CHARS = 10_000;

export function memoryToText(memory: string[]): string {
  return memory.join("\n");
}

export function textToMemory(text: string): string[] {
  return text ? text.split(/\r?\n/) : [];
}
