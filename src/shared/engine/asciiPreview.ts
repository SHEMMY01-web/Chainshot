import { GRID_SIZE } from './mask.js';

export const ASCII_GRID_SIZE = 16;

/**
 * Generates a compact 16x16 ASCII visualization of an unfolded 256x256 silhouette.
 * '██' represents filled paper, '  ' or '··' represents void.
 */
export function renderAsciiPreview(
  mask256: Uint8Array,
  options: { title?: string; dotEmpty?: boolean } = {}
): string {
  const { title, dotEmpty = true } = options;
  const block = GRID_SIZE / ASCII_GRID_SIZE; // 16x16 pixels per block
  const fillChar = '██';
  const emptyChar = dotEmpty ? '··' : '  ';

  let output = '';
  if (title) {
    output += `┌─ ${title} ${'─'.repeat(Math.max(0, ASCII_GRID_SIZE * 2 - title.length - 4))}┐\n`;
  } else {
    output += `┌${'──'.repeat(ASCII_GRID_SIZE)}┐\n`;
  }

  for (let ay = 0; ay < ASCII_GRID_SIZE; ay++) {
    output += '│';
    for (let ax = 0; ax < ASCII_GRID_SIZE; ax++) {
      let count = 0;
      const startX = ax * block;
      const startY = ay * block;

      for (let dy = 0; dy < block; dy++) {
        for (let dx = 0; dx < block; dx++) {
          if (mask256[(startY + dy) * GRID_SIZE + (startX + dx)]! > 0) {
            count++;
          }
        }
      }

      // If at least 25% of the block (64/256) is paper, show as filled
      output += count >= 64 ? fillChar : emptyChar;
    }
    output += '│\n';
  }

  output += `└${'──'.repeat(ASCII_GRID_SIZE)}┘`;
  return output;
}
