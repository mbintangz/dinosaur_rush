export type Gesture = 'swipe-lr' | 'swipe-up' | 'swipe-down' | 'tap' | 'hold' | null;

export interface TutorialPrompt {
  show(text: string, gesture: Gesture, keys?: string): void;
  hide(): void;
}

const ARROW: Record<Exclude<Gesture, null>, string> = {
  'swipe-lr': '⬅️ ➡️',
  'swipe-up': '⬆️',
  'swipe-down': '⬇️',
  tap: '',
  hold: '',
};

/** Teks besar + ikon tangan beranimasi CSS: kebaca tanpa suara, anak 5 th paham. */
export function createTutorialPrompt(root: HTMLElement): TutorialPrompt {
  return {
    show(text, gesture, keys) {
      root.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'tp-text';
      t.textContent = text;
      root.append(t);
      if (gesture) {
        const g = document.createElement('div');
        g.className = `tp-gesture g-${gesture}`;
        g.innerHTML = `<span class="hand">👆</span><span class="arrow">${ARROW[gesture]}</span>`;
        root.append(g);
      }
      if (keys) {
        const k = document.createElement('div');
        k.className = 'tp-keys';
        k.textContent = keys;
        root.append(k);
      }
      root.classList.add('show');
    },
    hide() {
      root.classList.remove('show');
    },
  };
}
