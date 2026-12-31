(() => {
  'use strict';

  const SUPABASE_URL = 'https://busesheskvlgpuewlskj.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_H1S2zvSN61JJ1nzl8-jOww_8JuynSJP';
  const BUCKET = 'folio-photos';

  const headers = {
    apikey: PUBLISHABLE_KEY,
    Authorization: `Bearer ${PUBLISHABLE_KEY}`,
    'Content-Type': 'application/json'
  };

  async function rpc(name, args = {}, array = true) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
      cache: 'no-store'
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const msg = data?.message || data?.hint || data?.error || `Erreur ${response.status}`;
      throw new Error(msg);
    }
    return array ? (Array.isArray(data) ? data : []) : data;
  }

  const encodePath = path => String(path).split('/').map(encodeURIComponent).join('/');

  async function downloadPhoto(path) {
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${encodePath(path)}`, {
      method: 'GET',
      headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}` },
      cache: 'no-store'
    });
    if (!response.ok) throw new Error(`Photo inaccessible (${response.status})`);
    return await response.blob();
  }

  window.ShowcaseCloud = {
    async fetchShowcase() {
      const [items, photos] = await Promise.all([
        rpc('folio_showcase_items_v3'),
        rpc('folio_showcase_photos_v2')
      ]);
      return { items, photos };
    },
    chat: (action, token, args = {}) => rpc('showcase_chat_guest_v1', { ...args, p_action:action, p_token:token }, false),
    downloadPhoto
  };
})();
