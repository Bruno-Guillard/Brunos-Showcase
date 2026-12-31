(() => {
  'use strict';

  const grid = document.getElementById('grid');
  const statusEl = document.getElementById('status');
  const emptyEl = document.getElementById('empty');
  const syncDot = document.getElementById('syncDot');
  const dialog = document.getElementById('detailDialog');
  const detailContent = document.getElementById('detailContent');
  const closeDetail = document.getElementById('closeDetail');

  let state = { items: [], photosByItem: new Map() };
  let currentSignature = '';
  let refreshInFlight = null;
  const photoUrls = new Map();

  const escapeHtml = value => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  const formatPrice = value => `${Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`;

  function signature(data) {
    return JSON.stringify({
      i: data.items.map(x => [x.id, x.updated_at, x.sort_order, x.listing_title, x.asking_price, x.description, x.sale_status]),
      p: data.photos.map(x => [x.item_id, x.storage_path, x.sort_order])
    });
  }

  function setSync(mode) {
    syncDot.classList.toggle('busy', mode === 'busy');
    syncDot.classList.toggle('error', mode === 'error');
    syncDot.title = mode === 'busy' ? 'Mise à jour…' : mode === 'error' ? 'Mise à jour impossible' : 'À jour';
  }

  // The server selects and orders the five most recent sales. Preserve that
  // order rather than sorting by updated_at (editing an old watch is not a sale).
  function visibleShowcaseItems(items = []) {
    const available = items.filter(item => item.sale_status === 'available');
    const sold = items.filter(item => item.sale_status === 'sold').slice(0, 5);
    return [...available, ...sold];
  }

  function visibleShowcaseData(data) {
    const items = visibleShowcaseItems(data.items || []);
    const ids = new Set(items.map(item => item.id));
    const photos = (data.photos || []).filter(p => ids.has(p.item_id));
    return { items, photos };
  }

  function groupPhotos(rows) {
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.item_id)) map.set(row.item_id, []);
      map.get(row.item_id).push(row);
    }
    for (const list of map.values()) {
      list.sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    }
    return map;
  }

  async function photoUrl(path) {
    if (!path) return null;
    if (photoUrls.has(path)) return photoUrls.get(path);
    const blob = await ShowcaseCloud.downloadPhoto(path);
    const url = URL.createObjectURL(blob);
    photoUrls.set(path, url);
    return url;
  }

  function cleanupPhotoUrls(photos) {
    const keep = new Set(photos.map(p => p.storage_path));
    for (const [path, url] of photoUrls.entries()) {
      if (!keep.has(path)) {
        URL.revokeObjectURL(url);
        photoUrls.delete(path);
      }
    }
  }

  function cardSkeleton(item) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'watchCard';
    card.dataset.id = item.id;
    card.dataset.saleStatus = item.sale_status;
    card.innerHTML = `
      <div class="thumbWrap"><div class="thumb placeholder"><span>⌚</span></div></div>
      <div class="cardName">${escapeHtml(item.listing_title || 'Montre')}</div>
      ${item.asking_price !== null && item.asking_price !== undefined ? `
        <div class="cardPriceRow">
          <div class="cardPrice">${formatPrice(item.asking_price)}</div>
          <span class="statusBadge ${item.sale_status === 'sold' ? 'sold' : 'available'}">${item.sale_status === 'sold' ? 'VENDU' : 'DISPO'}</span>
        </div>` : `
        <div class="cardPriceRow">
          <span class="statusBadge ${item.sale_status === 'sold' ? 'sold' : 'available'}">${item.sale_status === 'sold' ? 'VENDU' : 'DISPO'}</span>
        </div>`}
    `;
    card.addEventListener('click', () => openDetail(item.id));
    return card;
  }

  async function renderGrid() {
    grid.innerHTML = '';
    emptyEl.hidden = state.items.length !== 0;
    statusEl.hidden = true;

    // Keep exactly the server-selected and ordered items; the new sections
    // are presentation only, and do not change the public selection.
    const cards = [];
    for (const [saleStatus, title] of [['available','Montres disponibles'],['sold','Dernières vendues']]) {
      const items = state.items.filter(item => item.sale_status === saleStatus);
      if (!items.length) continue;
      const section = document.createElement('section');
      section.className = 'catalogSection';
      const heading = document.createElement('h2');
      heading.className = 'sectionTitle';
      heading.id = 'showcase-' + saleStatus;
      heading.textContent = title;
      section.setAttribute('aria-labelledby', heading.id);
      const group = document.createElement('div');
      group.className = 'watchGrid';
      section.appendChild(heading);
      section.appendChild(group);
      grid.appendChild(section);
      for (const item of items) {
        const card = cardSkeleton(item);
        group.appendChild(card);
        cards.push([item,card]);
      }
    }

    for (const [item,card] of cards) {
      const first = state.photosByItem.get(item.id)?.[0];
      if (!first) continue;
      try {
        const url = await photoUrl(first.storage_path);
        if (!card.isConnected) continue;
        const wrap = card.querySelector('.thumbWrap');
        wrap.innerHTML = `<img class="thumb" src="${url}" alt="${escapeHtml(item.listing_title || 'Montre')}" loading="lazy">`;
      } catch (_) {}
    }
  }

  async function openDetail(itemId) {
    const item = state.items.find(x => x.id === itemId);
    if (!item) return;
    const photos = state.photosByItem.get(itemId) || [];

    detailContent.dataset.itemId = item.id;
    detailContent.innerHTML = `
      <div class="detailHead">
        <div class="detailEyebrow">Bruno’s Showcase</div>
        <h2 id="detailTitle">${escapeHtml(item.listing_title || 'Montre')}</h2>
        ${item.asking_price !== null && item.asking_price !== undefined ? `
          <div class="detailPrice">
            <span>Prix</span>
            <strong>${formatPrice(item.asking_price)}</strong>
            <span class="statusBadge ${item.sale_status === 'sold' ? 'sold' : 'available'}">${item.sale_status === 'sold' ? 'VENDU' : 'DISPO'}</span>
          </div>` : `
          <div class="detailPrice"><span class="statusBadge ${item.sale_status === 'sold' ? 'sold' : 'available'}">${item.sale_status === 'sold' ? 'VENDU' : 'DISPO'}</span></div>`}
        ${item.sale_status === 'available' ? `<div class="watch-contact"><button type="button" class="chat-primary" id="askAboutWatch">Contacter Bruno</button><span class="chat-help">Achat sur Vinted, échange privé ici.</span></div>` : ''}
      </div>
      <div class="detailGallery" id="detailGallery">
        ${photos.length ? photos.map(() => '<div class="detailPhoto loading"></div>').join('') : '<div class="noPhoto">Aucune photo</div>'}
      </div>
      ${item.description ? `<div class="description">${escapeHtml(item.description).replaceAll('\n','<br>')}</div>` : ''}
    `;
    dialog.showModal();
    document.body.classList.add('modalOpen');
    detailContent.querySelector('#askAboutWatch')?.addEventListener('click',()=>{closeDialog();window.ShowcaseMessages.open(item);});

    const slots = [...detailContent.querySelectorAll('.detailPhoto')];
    await Promise.all(photos.map(async (p, i) => {
      try {
        const url = await photoUrl(p.storage_path);
        if (!slots[i]?.isConnected) return;
        slots[i].classList.remove('loading');
        slots[i].innerHTML = `<img src="${url}" alt="${escapeHtml(item.listing_title || 'Montre')} — photo ${i + 1}" loading="lazy">`;
      } catch (_) {
        if (slots[i]) slots[i].textContent = 'Photo indisponible';
      }
    }));
  }

  function closeDialog() {
    if (dialog.open) dialog.close();
    detailContent.innerHTML = '';
    delete detailContent.dataset.itemId;
    document.body.classList.remove('modalOpen');
  }
  closeDetail.addEventListener('click', closeDialog);
  dialog.addEventListener('click', e => { if (e.target === dialog) closeDialog(); });
  dialog.addEventListener('close', () => {if(!document.getElementById('messagesDialog')?.open)document.body.classList.remove('modalOpen');});

  async function refresh({ silent = false } = {}) {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      if (!silent) statusEl.hidden = false;
      setSync('busy');
      try {
        const data = visibleShowcaseData(await ShowcaseCloud.fetchShowcase());
        const nextSig = signature(data);
        if (nextSig !== currentSignature) {
          const nextPhotos = groupPhotos(data.photos);
          if (dialog.open) {
            const openId = detailContent.dataset.itemId;
            const prev = state.items.find(item => item.id === openId);
            const next = data.items.find(item => item.id === openId);
            const before = state.photosByItem.get(openId) || [];
            const after = nextPhotos.get(openId) || [];
            if (!next || JSON.stringify(prev) !== JSON.stringify(next) ||
                JSON.stringify(before) !== JSON.stringify(after)) closeDialog();
          }
          currentSignature = nextSig;
          state = { items: data.items, photosByItem: nextPhotos };
          cleanupPhotoUrls(data.photos);
          await renderGrid();
        } else if (!silent) {
          statusEl.hidden = true;
        }
        setSync('ok');
      } catch (err) {
        console.error(err);
        setSync('error');
        if (!state.items.length) {
          statusEl.hidden = false;
          statusEl.textContent = 'Impossible de charger la sélection pour le moment.';
        }
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }

  refresh();
  setInterval(() => refresh({ silent: true }), 20000);
  window.addEventListener('focus', () => refresh({ silent: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh({ silent: true });
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();
