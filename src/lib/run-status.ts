export type RunTone = "running" | "success" | "error" | "neutral";

export interface RunStatus {
  text: string;
  label: string;
  tone: RunTone;
  showsElapsed?: boolean;
}
