// Random number generator with seed support (Mulberry32)
export function createRandom(seed = Date.now()) {
  let s = seed >>> 0;
  return {
    next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    nextInt(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    nextFloat(min, max) {
      return this.next() * (max - min) + min;
    },
    pick(array) {
      return array[Math.floor(this.next() * array.length)];
    },
    weightedPick(items, weightFn) {
      const total = items.reduce((sum, item) => sum + weightFn(item), 0);
      let r = this.next() * total;
      for (const item of items) {
        r -= weightFn(item);
        if (r <= 0) return item;
      }
      return items[items.length - 1];
    },
  };
}