// A checkers piece for the TV and the phones: its player's token. A king carries a crown.
import { h, token } from '../../kit/pieces.js';

// cell: null or [who, king]
export const piece = (P, cell) => (cell ? [token(P[cell[0]].token, P[cell[0]].name), cell[1] ? h('b', { class: 'ck-crown', 'aria-hidden': 'true' }) : null] : null);
