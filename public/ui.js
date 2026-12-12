export const $ = (id) => document.getElementById(id);
export const icon = (name) => `<svg aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});
export const pesos = (amount) => currency.format(amount);
export const count = (items) => Object.values(items).reduce((a, b) => a + b, 0);
export const pack = (p) => p.unit.split(' · ').at(-1);
export const label = (p) => p.name + ' · ' + pack(p);
export const photo = (p, lazy = false) =>
  `<img src="/photos/${p.sku}.webp" alt="" width="626" height="626" decoding="async" ${lazy ? 'loading="lazy"' : ''}>`;
export const stepper = (p, n, editable = false) => `<div class="stepper">
  <button type="button" data-sku="${p.sku}" data-delta="-1" aria-label="Quitar una unidad de ${label(p)}">${icon('minus')}</button>
  ${editable ? `<button type="button" aria-haspopup="dialog" data-quantity="${p.sku}" aria-label="Editar cantidad de ${label(p)}, ${n}">${n}${icon('edit')}</button>` : `<b>${n}</b>`}
  <button type="button" data-sku="${p.sku}" data-delta="1" aria-label="Sumar una unidad de ${label(p)}" ${n >= p.stock ? 'disabled' : ''}>${icon('plus')}</button></div>`;

export async function api(path, body, key) {
  const response = await fetch('/api/' + path, {
    signal: AbortSignal.timeout(12000),
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.message), { code: result.code });
  return result;
}

export function openDialog(id) {
  const modal = $(id);
  if (modal.open) return;
  document.querySelector('dialog[open]')?.close();
  modal.showModal();
  modal.scrollTop = 0;
  const section = modal.querySelector('.scroll-area');
  if (section) section.scrollTop = 0;
}
for (const button of document.querySelectorAll('[data-close]')) {
  button.innerHTML = icon('close');
  button.onclick = () => button.closest('dialog').close();
}
for (const modal of document.querySelectorAll('dialog')) {
  let outside = false;
  modal.addEventListener('close', () => {
    const box = modal.querySelector('#toast');
    if (box) {
      if (box.matches(':popover-open')) box.hidePopover();
      document.body.append(box);
    }
  });
  modal.onpointerdown = (e) => {
    outside = e.target === modal && !inside(e, modal);
  };
  modal.addEventListener('click', (e) => {
    if (modal.getAttribute('closedby') !== 'none' && outside && e.target === modal && !inside(e, modal))
      modal.close();
    outside = false;
  });
}
function inside(e, modal) {
  const box = modal.getBoundingClientRect();
  return e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
}
let toastTimer;
export function toast(message, action, onAction) {
  const box = $('toast');
  clearTimeout(toastTimer);
  if (box.matches(':popover-open')) box.hidePopover();
  // A modal makes the rest of the page inert, including an external undo button.
  (document.querySelector('dialog[open]') || document.body).append(box);
  const button = box.querySelector('button');
  box.querySelector('span').textContent = message;
  button.hidden = !action;
  button.textContent = action || '';
  button.onclick = () => {
    box.hidePopover();
    onAction?.();
  };
  box.showPopover();
  toastTimer = setTimeout(() => box.hidePopover(), action ? 6500 : 2600);
}

export function rememberFocus(area) {
  const target = document.activeElement;
  if (!area.contains(target)) return () => {};
  const { sku, delta, favorite, remove, detail } = target.dataset;
  if (detail)
    return () =>
      area.querySelector('[data-detail="' + CSS.escape(detail) + '"]')?.focus({ preventScroll: true });
  const id = sku || favorite || remove;
  if (!id) return () => {};
  return () => {
    const candidates = Array.from(area.querySelectorAll('button:not([disabled])'));
    const same = candidates.filter((b) => [b.dataset.sku, b.dataset.favorite, b.dataset.remove].includes(id));
    const replacement =
      same.find(
        (b) => b.dataset.delta === delta && b.dataset.favorite === favorite && b.dataset.remove === remove,
      ) ??
      same.find((b) => b.dataset.sku) ??
      same[0] ??
      candidates[0];
    replacement?.focus({ preventScroll: true });
  };
}

export function downloadCsv(filename, list) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(
    new Blob(['\uFEFF' + list.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
