// Where each part of one sound begins, a question and then its answers, so that the one being said can be ringed
// (follow-up 2, SOT 4.7). The voice pauses between the parts, but now and then inside one, too.
// Area: family

const LOOK = 0.02; // seconds

/** The pauses of a sound: 0.2 seconds or more under 3 % of its loudest, not the silence before the first word. */
export function pausesIn(samples, rate) {
  const step = Math.round(rate * LOOK);
  const loud = [];
  for (let i = 0; i < samples.length; i += step) {
    let most = 0;
    for (let k = i; k < Math.min(i + step, samples.length); k += 4) most = Math.max(most, Math.abs(samples[k]));
    loud.push(most);
  }
  const quiet = 0.03 * loud.reduce((a, b) => Math.max(a, b), 0);
  const found = [];
  let from = null;
  loud.forEach((level, n) => {
    if (level < quiet) from ??= n;
    else {
      if (from > 0 && n - from >= 10) found.push({ from: from * LOOK, to: n * LOOK });
      from = null;
    }
  });
  return found;
}

/**
 * The second at which each part begins: of all the pauses, those that fit best to how long each part is in letters
 * (`lengths`). Null when there are fewer pauses than parts: then nothing is ringed.
 */
export function beginnings(samples, rate, lengths) {
  const pauses = pausesIn(samples, rate);
  const whole = samples.length / rate;
  const spoken = whole - pauses.reduce((sum, { from, to }) => sum + to - from, 0);
  const letters = lengths.reduce((a, b) => a + b, 0);
  let best = { cost: Infinity, starts: null };
  const go = (part, start, first, cost, starts) => {
    const far = (end) => Math.abs(Math.log(Math.max(end - start, 0.1) / ((spoken * lengths[part]) / letters)));
    if (part === lengths.length - 1) {
      if (cost + far(whole) < best.cost) best = { cost: cost + far(whole), starts };
      return;
    }
    for (let n = first; n < pauses.length; n++) {
      const { from, to } = pauses[n];
      go(part + 1, to, n + 1, cost + far(from) - (to - from), [...starts, to]);
    }
  };
  go(0, 0, 0, 0, [0]);
  return best.starts;
}
