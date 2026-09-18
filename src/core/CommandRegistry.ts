import type { IntentAction } from "../models/Intent";

export interface CommandDefinition {
  verbs: string[];
  target?: string;
  action: IntentAction;
}

export class CommandRegistry {
  private readonly definitions: CommandDefinition[] = [];

  public registerCommand(definition: CommandDefinition): void {
    this.definitions.push({
      ...definition,
      verbs: definition.verbs.map((verb) => verb.toLowerCase())
    });
  }

  public findMatchingDefinition(prompt: string): CommandDefinition | undefined {
    const normalized = prompt.toLowerCase();
    const tokens = normalized.split(/\s+/);

    const candidates = this.definitions.filter((definition) => {
      const verbMatch = definition.verbs.some((verb) => tokens.includes(verb) || normalized.startsWith(verb));
      const targetMatch = !definition.target || normalized.includes(definition.target.toLowerCase());
      return verbMatch && targetMatch;
    });

    if (candidates.length === 0) {
      return undefined;
    }

    return candidates.sort((left, right) => {
      const leftSpecificity = left.target ? left.target.length : 0;
      const rightSpecificity = right.target ? right.target.length : 0;
      return rightSpecificity - leftSpecificity;
    })[0];
  }

  public list(): CommandDefinition[] {
    return [...this.definitions];
  }
}
