import { clsx, type ClassValue } from 'clsx';

/** Joins class names. Classes that contradict each other are not sorted out:
 * the later stylesheet rule wins, so do not pass two of a kind. */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
