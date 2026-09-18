import type { Intent } from "../models/Intent";

export interface PromptParser {
  parse(prompt: string): Intent;
}
