'use strict';
(() => {
 let target = null, panel = null, search = null, list = null, active = -1;
 function close(restore = false) {
  const previous = target;
  if(previous)delete previous.dataset.dropdownOpen;
  panel?.remove(); panel = search = list = target = null; active = -1;
  if (restore && previous?.isConnected) previous.focus();
 }
 function position() {
  if (!target?.isConnected || !panel) { close(); return; }
  const rect = target.getBoundingClientRect(), gap = 6, availableBelow = innerHeight - rect.bottom - gap;
  const height = Math.min(320, Math.max(120, Math.max(availableBelow, rect.top - gap) - 10));
  panel.style.width = `${Math.min(Math.max(rect.width, 220), innerWidth - 20)}px`;
  panel.style.maxHeight = `${height}px`;
  panel.style.left = `${Math.max(10, Math.min(rect.left, innerWidth - panel.offsetWidth - 10))}px`;
  panel.style.top = `${availableBelow >= Math.min(panel.offsetHeight, height) ? rect.bottom + gap : Math.max(10, rect.top - panel.offsetHeight - gap)}px`;
 }
 function options() {
  if (target.tagName === 'SELECT') return Array.from(target.options).map((option, index) => ({label:option.textContent.trim(), value:option.value, disabled:option.disabled || option.parentElement?.disabled, index}));
  return Array.from(document.getElementById('account-options')?.options || []).map(option => ({label:option.value, value:option.value, disabled:option.disabled}));
 }
 function selectOption(option) {
  const control = target;
  if (!control || option.disabled) return;
  if (control.tagName === 'SELECT') {
   const changed = control.selectedIndex !== option.index;
   control.selectedIndex = option.index;
   close(true);
   if (changed) { control.dispatchEvent(new Event('input', {bubbles:true})); control.dispatchEvent(new Event('change', {bubbles:true})); }
   if(control.matches('#shipment-form [name=station_id]')&&control.value)control.form.elements.truck?.focus();
   control.dispatchEvent(new Event('apg-dropdown-selected',{bubbles:true}));
  } else {
   control.value = option.value; close(true);
   control.dispatchEvent(new Event('input', {bubbles:true})); control.dispatchEvent(new Event('change', {bubbles:true}));
  }
 }
 function draw() {
  if (!target || !list) return;
  const query = (search?.value || (target.tagName === 'INPUT' ? target.value : '')).trim().toLocaleLowerCase();
  const matching = options().filter(option => !query || option.label.toLocaleLowerCase().includes(query));
  list.replaceChildren(); active = -1;
  if (!matching.length) { const empty = document.createElement('div'); empty.className = 'themed-dropdown-empty'; empty.textContent = 'No matching options'; list.append(empty); }
  for (const option of matching) {
   const button = document.createElement('button'); button.type = 'button'; button.className = 'themed-dropdown-option'; button.textContent = option.label; button.disabled = option.disabled;
   if (target.tagName === 'SELECT' && target.selectedIndex === option.index) button.setAttribute('aria-current', 'true');
   button.addEventListener('click', () => selectOption(option)); list.append(button);
  }
  position();
 }
 function open(control) {
  close(); target = control; control.dataset.dropdownOpen = "true";
  panel = document.createElement('div'); panel.className = 'themed-dropdown';
  const host = control.closest('dialog[open]') || document.body; host.append(panel);
  if (control.tagName === 'SELECT' && control.options.length > 7) {
   search = document.createElement('input'); search.type = 'search'; search.className = 'themed-dropdown-search'; search.placeholder = 'Search options…'; search.setAttribute('aria-label', 'Search options'); panel.append(search); search.addEventListener('input', draw);
  }
  list = document.createElement('div'); list.className = 'themed-dropdown-list'; panel.append(list); draw();
  if(control.matches("#shipment-form [name=station_id]")){
   const first=list.querySelector("button:not(:disabled):not([aria-current=true])");
   if(first){active=Array.from(list.querySelectorAll("button:not(:disabled)")).indexOf(first);first.focus();}
  }else if (search) search.focus();
 }
 document.addEventListener('apg-open-dropdown', event => {
  if(event.target.matches('select:not(:disabled)'))open(event.target);
 });
 document.addEventListener('pointerdown', event => {
  const select = event.target.closest('select');
  if (select && !select.disabled && !select.multiple && select.size <= 1) { event.preventDefault(); if (target === select) close(true); else open(select); return; }
  if (panel && !panel.contains(event.target) && event.target !== target) close();
 }, true);
 document.addEventListener('keydown', event => {
  const select = event.target.closest('select');
  if (!panel && select && !select.disabled && !select.multiple && ['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)) { event.preventDefault(); open(select); return; }
  if (!panel || !(panel.contains(event.target) || event.target === target)) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
  if (event.key === 'Tab') { close(); return; }
  const buttons = Array.from(list.querySelectorAll('button:not(:disabled)'));
  if (['ArrowDown','ArrowUp'].includes(event.key) && buttons.length) { event.preventDefault(); active = (active + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length; buttons[active].focus(); }
  else if (event.key === 'Enter' && event.target === search && buttons.length) { event.preventDefault(); buttons[0].click(); }
 }, true);
 document.addEventListener('focusin', event => { if (event.target.matches('#voucher-form input[data-account-picker]')) open(event.target); });
 document.addEventListener('input', event => { if (event.target === target && target?.matches('input[data-account-picker]')) draw(); });
 document.addEventListener('scroll', event => { if (panel && !panel.contains(event.target)) position(); }, true);
 window.addEventListener('resize', position);
})();
