// SESSION 154: link previews for shared bhajans.
// vercel.json routes requests for "/?b=<id>" coming from link-preview
// crawlers (WhatsApp, iMessage, Telegram, Facebook, X …) here. We answer
// with a tiny HTML page whose Open Graph tags describe THAT bhajan, so the
// chat shows its title and first lines instead of the generic site card.
// Humans never see this page (their user-agent is not matched); if one
// does, the script below sends them on to the app.

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'sankirtan-app-ebc18';
const WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyDTfTsY4NH2jjN-Sb_5rmFRNSrB6y4sJMA';
const SITE = 'https://sankirtan.app';
const CARD = `${SITE}/sankirtan-og-card.png?v=2`;

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const str = (f) => (f && typeof f.stringValue === 'string' ? f.stringValue : '');

const page = ({ title, description, url, image }) => `<!doctype html>
<html lang="hi"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Sankirtan">
<meta property="og:locale" content="hi_IN">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="noindex">
</head><body>
<p><a href="${esc(url)}">${esc(title)}</a></p>
<script>location.replace(${JSON.stringify(url)});</script>
</body></html>`;

module.exports = async (req, res) => {
  const id = String((req.query && req.query.b) || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  const generic = {
    title: 'संकीर्तन — भजन से भगवान तक',
    description: 'Bhajans, aartis, chalisas & kathas in Hindi/Marwari. Live Mode for jagrans, record your singing, works offline. Free, no ads.',
    url: id ? `${SITE}/?b=${id}` : SITE,
    image: CARD
  };
  if (!id) return res.status(200).send(page(generic));
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/publicBhajans/${encodeURIComponent(id)}?key=${encodeURIComponent(WEB_API_KEY)}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return res.status(200).send(page(generic));
    const doc = await r.json();
    const f = doc.fields || {};
    const title = str(f.title).trim();
    if (!title) return res.status(200).send(page(generic));
    const meta = [str(f.deity), str(f.category)].filter(Boolean).join(' · ');
    const lyrics = str(f.lyrics).replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
    let preview = '';
    for (const l of lyrics) { if ((preview + ' ' + l).length > 150) break; preview = (preview ? preview + ' / ' : '') + l; }
    if (!preview && lyrics[0]) preview = lyrics[0].slice(0, 150);
    const description = [preview, meta ? `(${meta})` : '', '· Sankirtan'].filter(Boolean).join(' ');
    return res.status(200).send(page({ title: `${title} — भजन`, description, url: `${SITE}/?b=${id}`, image: CARD }));
  } catch (e) {
    return res.status(200).send(page(generic));
  }
};
