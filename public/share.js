import { $ } from './ui.js';
import { listFragment } from './quick-order.js';

export function shareList(items) {
  const field = $('list-url');
  const status = $('copy-status');
  status.textContent = '';
  // Start at the origin so that queries, product pages and private checkout
  // fields cannot enter the link. The fragment stays in the browser.
  field.value = location.origin + '/' + listFragment(items);
  $('share').showModal();
  field.onclick = () => field.select();
  $('copy-list').onclick = async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = 'Enlace copiado.';
    } catch {
      field.focus();
      field.select();
      status.textContent = 'Copiá el enlace seleccionado para compartir la lista.';
    }
  };
}
