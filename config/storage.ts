const GIGABYTE = 1024 ** 3;

// Proxy and render jobs wait (and retry) rather than fill the disk completely
export const MIN_FREE_DISK_BYTES = 2 * GIGABYTE;
export const LOW_DISK_WARNING_BYTES = 5 * GIGABYTE;
