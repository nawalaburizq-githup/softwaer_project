import { Component, signal } from '@angular/core';
const themes = [
  ['olive', 'زيتي', '#4d5a2c'],
  ['orange', 'برتقالي', '#b85509'],
  ['gray', 'رمادي', '#55544f'],
];
const selected = signal('olive');
function apply(id: string) {
  const [key, , color] = themes.find((t) => t[0] === id) ?? themes[0];
  selected.set(key);
  document.documentElement.dataset['theme'] = key;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color);
  try {
    localStorage.setItem('mk5_theme', JSON.stringify(key));
  } catch {}
}
try {
  apply(JSON.parse(localStorage.getItem('mk5_theme') || 'null'));
} catch {
  apply('olive');
}
@Component({
  selector: 'um-theme',
  template: `<div class="swatches">
    @for (t of themes; track t[0]) {
      <button
        class="sw"
        [class.on]="current() === t[0]"
        [attr.aria-pressed]="current() === t[0]"
        (click)="apply(t[0])"
      >
        <i [style.background]="t[2]"></i>{{ t[1] }}
      </button>
    }
  </div>`,
})
export class Theme {
  themes = themes;
  current = selected;
  apply = apply;
}
