import { UIWaves, type UIWavesOptions, type UIWavesEvents } from "./core/UIWaves";

export { UIWaves as UIWaves, type UIWavesOptions, type UIWavesEvents };

const globalUIWaves = {
  init: (options: UIWavesOptions) => UIWaves.init(options)
};

export const init = globalUIWaves.init;

if (typeof window !== "undefined") {
  (window as unknown as { UIWaves?: typeof globalUIWaves }).UIWaves = globalUIWaves;
}

export default globalUIWaves;
