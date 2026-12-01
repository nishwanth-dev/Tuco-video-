import { useMemo, useState } from 'react';

// Picks the products a widget is shown on. Search by name, handle or Shopify product ID, tick products, or paste a whole list.
// Handles of products the store no longer lists (drafts, archived) are kept unless they are removed here.
const norm = (s) => String(s || '').toLowerCase().trim();
const idOf = (s) => { const m = String(s || '').trim().match(/^(?:gid:\/\/shopify\/product\/)?(\d{6,})$/i); return m ? m[1] : ''; };
const MAX = 200;

export default function ProductPicker({ value, onChange, prods, loading }) {
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(false);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const picked = (value || []).filter(Boolean);
  const set = new Set(picked);
  const known = useMemo(() => new Set(prods.map((p) => p.handle)), [prods]);
  const unknown = prods.length ? picked.filter((h) => !known.has(h)) : [];
  const t = norm(q), qid = idOf(q);
  let shown = prods.filter((p) => !t || norm(p.title).includes(t) || norm(p.handle).includes(t) || (qid && String(p.id) === qid) || (/^\d{4,}$/.test(t) && String(p.id).includes(t)));
  if (only) shown = shown.filter((p) => set.has(p.handle));
  // Never leave the list empty: an empty list would mean "All products" and close this picker.
  const emit = (list) => onChange(list.length ? list : ['']);
  const toggle = (h) => emit(set.has(h) ? picked.filter((x) => x !== h) : [...picked, h]);
  const addShown = () => emit([...picked, ...shown.map((p) => p.handle).filter((h) => !set.has(h))]);
  const clearShown = () => { const drop = new Set(shown.map((p) => p.handle)); emit(picked.filter((h) => !drop.has(h))); };
  const addPasted = () => {
    const toks = (/\n/.test(text) ? text.split(/\n/) : text.split(/[,;]/)).map((x) => x.trim()).filter(Boolean);
    const byHandle = new Map(prods.map((p) => [norm(p.handle), p])), byId = new Map(prods.map((p) => [String(p.id), p])), byTitle = new Map(prods.map((p) => [norm(p.title), p]));
    const found = [], missing = [];
    for (const tok of toks) { const p = (idOf(tok) && byId.get(idOf(tok))) || byHandle.get(norm(tok)) || byTitle.get(norm(tok)); if (p) found.push(p.handle); else missing.push(tok); }
    const add = [...new Set(found)].filter((h) => !set.has(h));
    if (add.length) emit([...picked, ...add]);
    const already = new Set(found).size - add.length;
    setNote(`${add.length} added${already ? `, ${already} already on the list` : ''}${missing.length ? `. Not found: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` and ${missing.length - 5} more` : ''}` : ''}.`);
    setText(missing.join('\n'));
  };
  return (
    <div className="ppick">
      <input className="vsearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products by name, handle or Shopify product ID" aria-label="Search products" />
      <div className="ppbar">
        <span className="ppcount">{picked.length} selected · {shown.length} shown</span>
        <button type="button" className="link" onClick={addShown} disabled={!shown.length}>Select all shown</button>
        <button type="button" className="link" onClick={clearShown} disabled={!shown.length}>Clear shown</button>
        <label className="chk"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only selected</label>
        <button type="button" className="link" onClick={() => setPaste(!paste)}>{paste ? 'Hide paste box' : 'Paste a list'}</button>
      </div>
      {picked.length > MAX && <p className="err small">Only the first {MAX} products are saved. Remove some to keep the rest.</p>}
      {paste && (
        <div className="ppaste">
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Paste Shopify product IDs, handles or exact names.\nOne per line, or separated by commas.'} aria-label="Paste products" />
          <div className="row end"><span className="muted small ppnote">{note}</span><button type="button" className="btn sm" onClick={addPasted} disabled={!text.trim()}>Add to list</button></div>
        </div>
      )}
      <div className="pplist" role="group" aria-label="Products">
        {loading && !prods.length ? <p className="muted small ppempty">Loading products…</p>
          : shown.length ? shown.map((p) => <label key={p.handle} className={'pp' + (set.has(p.handle) ? ' on' : '')}><input type="checkbox" checked={set.has(p.handle)} onChange={() => toggle(p.handle)} /><span>{p.title}</span><em>{p.handle}</em></label>)
          : <p className="muted small ppempty">No product matches.</p>}
      </div>
      {unknown.length > 0 && (
        <details className="ppunk">
          <summary>{unknown.length} selected product{unknown.length === 1 ? ' is' : 's are'} not in the store's current list (draft or archived). They stay on the list unless you remove them.</summary>
          {unknown.map((h) => <div key={h} className="pp on"><span>{h}</span><button type="button" className="link red" onClick={() => toggle(h)}>Remove</button></div>)}
        </details>
      )}
    </div>
  );
}
