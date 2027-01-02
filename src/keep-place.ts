import { flushSync } from 'react-dom';

/**
 * In one column the list lies above the question. When it goes or comes, the page
 * scrolls along, so that what one reads stays where it is. CSS can't do that: WebKit
 * doesn't scroll along by itself (overflow-anchor), and Chrome not if the page ends
 * before the place it was at. At the top of the page nothing scrolls, and beside each
 * other, in a wider window, the page never does.
 */
export function keepPlace(change: () => void) {
  // Not all of main: the line with the sender above it gets higher or lower with the list.
  const question = document.querySelector('main [data-page]');
  const before =
    question && scrollY > 0 ? question.getBoundingClientRect().top : null;
  flushSync(change);
  if (before !== null)
    scrollBy({
      top: question!.getBoundingClientRect().top - before,
      behavior: 'instant',
    });
}
