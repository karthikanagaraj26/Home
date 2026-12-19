import { RECIPES, genPixels } from './recipes.js';

// Generates one procedural texture set off the main thread.
self.onmessage = (e) => {
  const { id, name, size } = e.data;
  const { color, rb } = genPixels(size, RECIPES[name].fn);
  self.postMessage({ id, name, size, color, rb }, [color.buffer, rb.buffer]);
};
