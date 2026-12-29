// How long the picture that is being made has taken so far. Work that can wait asks here first, so that several things that happen at once spread over the next pictures.
let t0 = 0;
export const begin = () => (t0 = performance.now());
export const spent = () => performance.now() - t0;
