import { useEffect, useMemo, useRef, useState } from 'react';
import { saveSettings } from './api.js';
import { Field, Toggle, Scaled } from './ui.jsx';
import LayoutField from './LayoutField.jsx';
import { DEFAULTS } from '../worker/src/defaults.js';
import { NEW_LAYOUT } from './layoutSpec.js';

const SECTIONS = [
  ['brand', 'Brand Theme Settings', 'carousel'], ['tile', 'Product Tile Config', 'carousel'], ['carousel', 'Carousel Configuration', 'carousel'], ['stories', 'Stories Configuration', 'stories'],
  ['product', 'Product Page Configuration', 'gallery'], ['banner', 'Banner Configuration', 'banner'], ['slide', 'Slide Video Configuration', 'slide'], ['feature', 'Video Section Configuration', 'feature'], ['spotlight', 'Spotlight Configuration', 'spotlight'], ['oos', 'Out of Stock Configuration', 'carousel'],
];
const FITS = [['cover', 'Fill (crops edges)'], ['contain', 'Show whole video']];
const FOCI = [['center', 'Middle'], ['top', 'Top'], ['bottom', 'Bottom']];
const TILES = [['overlay', 'Overlay', 'Title and price over the video'], ['below', 'Info below', 'Name, price and an Add to cart button under the tile'], ['feed', 'Feed', 'Overlay with a button inside the tile'], ['minimal', 'Minimal', 'Just the video with a small price chip']];
const SAMPLE = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

export default function Customizations({ settings, videos, loadSettings, setError }) {
  const [s, setS] = useState(settings);
  const [sec, setSec] = useState('brand');
  const [device, setDevice] = useState('mobile');
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const set = (k, v) => setS((o) => ({ ...o, [k]: v }));
  const setIn = (g, k, v) => setS((o) => ({ ...o, [g]: { ...o[g], [k]: v } }));
  // Puts the section being viewed back to the built-in defaults (still unsaved until Save changes).
  const ROOT_KEYS = { brand: ['brandColor', 'brandFont', 'border', 'showViews', 'shopNowText', 'showAtc', 'showPrice'], tile: ['tileType', 'cartAction'] };
  const resetSection = () => setS((o) => {
    const next = { ...o };
    if (ROOT_KEYS[sec]) ROOT_KEYS[sec].forEach((k) => { next[k] = DEFAULTS[k]; });
    else if (DEFAULTS[sec]) next[sec] = JSON.parse(JSON.stringify(DEFAULTS[sec]));
    return next;
  });
  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // Renders the shared layout rows for one section; an empty value stores null (use the built-in default).
  const layoutRows = (group) => NEW_LAYOUT[group].map((spec) => (
    <Field key={spec[1]} label={spec[2]} hint="Empty uses the built-in default"><LayoutField spec={spec} value={s[group][spec[1]]} emptyLabel="Default" onChange={(v) => setIn(group, spec[1], v === '' ? null : v)} /></Field>
  ));
  const save = async () => { setSaving(true); try { await saveSettings(s); await loadSettings(); } catch (e) { setError(e.message); } setSaving(false); };

  const previewType = SECTIONS.find((x) => x[0] === sec)[2];
  const previewVideos = useMemo(() => {
    const live = videos.filter((v) => v.status === 'live' && !v.archived).slice(0, 6);
    const base = live.length ? live : [1, 2, 3].map((i) => ({ id: 'sample' + i, title: 'Sample reel ' + i, url: SAMPLE, poster: '', products: [{ handle: 'sample', title: 'Kids Face Wash', price: '₹249', image: '' }], views: 1200 * i }));
    return base.map((v) => ({ ...v, products: v.products.length ? v.products : [{ handle: 'sample', title: 'Sample product', price: '₹249', image: '' }] }));
  }, [videos]);

  return (
    <div className="cust">
      <div className="cmenu">
        <h1>Customizations</h1><p className="sub">Control the look and feel of your shoppable videos</p>
        {SECTIONS.map(([id, label]) => <button key={id} className={'cnav' + (id === sec ? ' on' : '')} onClick={() => setSec(id)}>{label}</button>)}
      </div>
      <div className="cform">
        <div className="chead"><h2>{SECTIONS.find((x) => x[0] === sec)[1]}</h2><div className="row">{dirty && <span className="unsaved">Unsaved changes</span>}{dirty && <button className="btn ghost" disabled={saving} onClick={() => setS(settings)}>Discard changes</button>}<button className="btn" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving...' : dirty ? 'Save changes' : 'Saved'}</button></div></div>
        <p className="resetrow"><button type="button" className="link" disabled={saving} onClick={() => { if (confirm('Put this section back to the Loopy defaults? Nothing is saved until you press Save changes.')) resetSection(); }}>Reset this section to the Loopy defaults</button></p>
        {sec === 'brand' && <>
          <Field label="Brand Theme Color" hint="Sets the color of buttons and highlights"><Color v={s.brandColor} on={(v) => set('brandColor', v)} /></Field>
          <Field label="Brand Theme Font" hint="Use a font your theme already loads"><input value={s.brandFont} onChange={(e) => set('brandFont', e.target.value)} /></Field>
          <Field label="Theme border" hint="Rounded or squared corners"><Sel v={s.border} on={(v) => set('border', v)} opts={['round', 'square']} /></Field>
          <Field label="Show Video View Count" hint="Displays view count as an overlay"><Toggle on={s.showViews} onChange={(v) => set('showViews', v)} /></Field>
          <Field label="Shop Now button text"><input value={s.shopNowText} onChange={(e) => set('shopNowText', e.target.value)} /></Field>
          <Field label="Add To Cart button" hint="Show Add to cart on tiles and in the player"><Toggle on={s.showAtc} onChange={(v) => set('showAtc', v)} /></Field>
          <Field label="Show Product Price" hint="Under tiles and in the full video view"><Toggle on={s.showPrice} onChange={(v) => set('showPrice', v)} /></Field>
        </>}
        {sec === 'tile' && <>
          <Field label="Cart Icon Click Action" hint="Open the cart drawer, or go to the cart page"><Sel v={s.cartAction} on={(v) => set('cartAction', v)} opts={[['drawer', 'Open Cart Slider'], ['cart_page', 'Go to cart page']]} /></Field>
          <Field label="Product Tile Type" hint="Choose the tile you want to use"><div className="tiles">{TILES.map(([k, l, d]) => <button key={k} className={'tilepick' + (s.tileType === k ? ' on' : '')} onClick={() => set('tileType', k)}><b>{l}</b><span>{d}</span></button>)}</div></Field>
        </>}
        {sec === 'carousel' && <>
          <Field label="Brand Heading Color"><Color v={s.carousel.headingColor} on={(v) => setIn('carousel', 'headingColor', v)} /></Field>
          <Field label="Heading Font Name"><input value={s.carousel.headingFont} placeholder="Same as brand font" onChange={(e) => setIn('carousel', 'headingFont', e.target.value)} /></Field>
          <Field label="Carousel Title Font Weight"><Sel v={s.carousel.headingWeight} on={(v) => setIn('carousel', 'headingWeight', v)} opts={['400', '500', '600', '700', '800']} /></Field>
          <Field label="Video Ordering Format" hint="Order of the carousel videos"><Sel v={s.carousel.ordering} on={(v) => setIn('carousel', 'ordering', v)} opts={[['none', 'none'], ['newest', 'newest first'], ['shuffle', 'shuffle']]} /></Field>
          <Field label="Shuffle Batch Size" hint="Shuffles in batches of this many videos (0 = all)"><input type="number" min="0" value={s.carousel.shuffleBatch} onChange={(e) => setIn('carousel', 'shuffleBatch', Number(e.target.value))} /></Field>
          <Field label="Show Only Tagged Videos" hint="Only videos tagged with products"><Toggle on={s.carousel.onlyTagged} onChange={(v) => setIn('carousel', 'onlyTagged', v)} /></Field>
          <Field label="Product details text color" hint="Title and price below the tile"><Color v={s.carousel.detailsColor} on={(v) => setIn('carousel', 'detailsColor', v)} /></Field>
          <Field label="Show Add to Cart Button (below the tile)" hint='For the "Info below" tile'><Toggle on={s.carousel.showAtcBelow} onChange={(v) => setIn('carousel', 'showAtcBelow', v)} /></Field>
          <Field label="Show Add to Cart Button On Hover" hint='For the "Info below" tile'><Toggle on={s.carousel.showAtcHover} onChange={(v) => setIn('carousel', 'showAtcHover', v)} /></Field>
          <Field label="Feed tile button color"><Color v={s.carousel.feedAtcColor} on={(v) => setIn('carousel', 'feedAtcColor', v)} /></Field>
          <Field label="Feed tile button text color"><Color v={s.carousel.feedAtcTextColor} on={(v) => setIn('carousel', 'feedAtcTextColor', v)} /></Field>
          <Field label="Tile shape" hint="Shape of each video tile"><Sel v={s.carousel.tileAspect || '9/16'} on={(v) => setIn('carousel', 'tileAspect', v)} opts={[['9/16', 'Tall 9:16'], ['4/5', 'Portrait 4:5'], ['3/4', 'Portrait 3:4'], ['1/1', 'Square 1:1'], ['4/3', 'Landscape 4:3'], ['16/9', 'Wide 16:9']]} /></Field>
          <Field label="Tile width on desktop" hint="In pixels"><input type="number" min="100" max="600" value={s.carousel.tileWidthDesktop ?? 220} onChange={(e) => setIn('carousel', 'tileWidthDesktop', Number(e.target.value))} /></Field>
          <Field label="Tile width on mobile" hint="In pixels"><input type="number" min="80" max="400" value={s.carousel.tileWidthMobile ?? 160} onChange={(e) => setIn('carousel', 'tileWidthMobile', Number(e.target.value))} /></Field>
          <Field label="Video fit in tile, desktop" hint="Fill the tile (crops edges) or show the whole video"><Sel v={s.carousel.tileFitDesktop || s.carousel.tileFit || 'cover'} on={(v) => setIn('carousel', 'tileFitDesktop', v)} opts={[['cover', 'Fill (crop to fit)'], ['contain', 'Show whole video']]} /></Field>
          <Field label="Video fit in tile, mobile"><Sel v={s.carousel.tileFitMobile || s.carousel.tileFit || 'cover'} on={(v) => setIn('carousel', 'tileFitMobile', v)} opts={[['cover', 'Fill (crop to fit)'], ['contain', 'Show whole video']]} /></Field>
          <Field label="Thumbnail overlay image URL" hint="PNG/JPG shown on top of every thumbnail"><input value={s.carousel.overlayImage} placeholder="https://..." onChange={(e) => setIn('carousel', 'overlayImage', e.target.value)} /></Field>
          <Field label="Thumbnail overlay placement"><Sel v={s.carousel.overlayPlacement} on={(v) => setIn('carousel', 'overlayPlacement', v)} opts={['bottom-right', 'bottom-left', 'top-right', 'top-left']} /></Field>
          <Field label="Thumbnail overlay size (% of width)"><input type="number" min="1" max="100" value={s.carousel.overlaySize} onChange={(e) => setIn('carousel', 'overlaySize', Number(e.target.value))} /></Field>
          {layoutRows('carousel')}
        </>}
        {sec === 'stories' && <>
          <Field label="Stories Border Colors"><Color v={s.stories.borderColor} on={(v) => setIn('stories', 'borderColor', v)} /></Field>
          <Field label="Stories Title Font Color"><Color v={s.stories.titleColor} on={(v) => setIn('stories', 'titleColor', v)} /></Field>
          <Field label="Story Tile Size Factor" hint="1 = default size"><Num v={s.stories.sizeFactor} on={(v) => setIn('stories', 'sizeFactor', v)} /></Field>
          <Field label="Story Tiles Spacing Factor"><Num v={s.stories.spacing} on={(v) => setIn('stories', 'spacing', v)} /></Field>
          {layoutRows('stories')}
        </>}
        {sec === 'product' && <>
          <Field label="Ultra Minimize on Scroll" hint="Shrinks the floating video when the shopper scrolls"><Toggle on={s.product.ultraMinimize} onChange={(v) => setIn('product', 'ultraMinimize', v)} /></Field>
          <Field label="Show homepage videos in product page" hint="Used when the product has no tagged videos"><Toggle on={s.product.showHomepageVideos} onChange={(v) => setIn('product', 'showHomepageVideos', v)} /></Field>
        </>}
        {sec === 'banner' && <>
          <Field label="Is Banner Clickable" hint="Tapping opens the fullscreen player"><Toggle on={s.banner.clickable} onChange={(v) => setIn('banner', 'clickable', v)} /></Field>
          <Field label="Is Full Screen" hint="Banner fills the screen height"><Toggle on={s.banner.fullScreen} onChange={(v) => setIn('banner', 'fullScreen', v)} /></Field>
          <Field label="Show Call to Action"><Toggle on={s.banner.showCta} onChange={(v) => setIn('banner', 'showCta', v)} /></Field>
          <Field label="Show Navigation Dots"><Toggle on={s.banner.showDots} onChange={(v) => setIn('banner', 'showDots', v)} /></Field>
          {(() => {
            const ratioOpts = (list) => list;
            const WIDE = [['auto', 'Match the video (recommended)'], ['16/9', 'Wide 16:9'], ['21/9', 'Ultra-wide 21:9'], ['2/1', '2:1'], ['3/1', 'Panorama 3:1'], ['4/3', 'Landscape 4:3'], ['1/1', 'Square 1:1']];
            const TALL = [['auto', 'Match the video (recommended)'], ['9/16', 'Tall 9:16'], ['4/5', 'Portrait 4:5'], ['3/4', 'Portrait 3:4'], ['1/1', 'Square 1:1 (430 × 430)'], ['4/3', 'Landscape 4:3'], ['16/9', 'Wide 16:9']];
            const MODES = [['ratio', 'By shape'], ['fixed', 'Exact height']];
            const modeD = s.banner.heightModeDesktop || s.banner.heightMode || 'ratio';
            const modeM = s.banner.heightModeMobile || s.banner.heightMode || 'ratio';
            return <>
              <Field label="Banner on desktop" hint="Desktop and mobile are set separately. Pick a shape, or an exact height in pixels."><Sel v={modeD} on={(v) => setIn('banner', 'heightModeDesktop', v)} opts={MODES} /></Field>
              {modeD === 'ratio'
                ? <Field label="Desktop shape" hint="Used on wide screens"><Sel v={s.banner.aspectLandscape} on={(v) => setIn('banner', 'aspectLandscape', v)} opts={ratioOpts(WIDE)} /></Field>
                : <Field label="Desktop height" hint="In pixels"><input type="number" min="120" max="1400" value={s.banner.desktopHeight ?? 520} onChange={(e) => setIn('banner', 'desktopHeight', Number(e.target.value))} /></Field>}
              <Field label="Banner on phones" hint="Pick a shape (Square 1:1 gives 430 × 430 on a 430 px phone), or an exact height."><Sel v={modeM} on={(v) => setIn('banner', 'heightModeMobile', v)} opts={MODES} /></Field>
              {modeM === 'ratio'
                ? <Field label="Mobile shape" hint="Used on phones"><Sel v={s.banner.aspectPortrait} on={(v) => setIn('banner', 'aspectPortrait', v)} opts={ratioOpts(TALL)} /></Field>
                : <Field label="Mobile height" hint="In pixels"><input type="number" min="120" max="1200" value={s.banner.mobileHeight ?? 480} onChange={(e) => setIn('banner', 'mobileHeight', Number(e.target.value))} /></Field>}
              <Field label="Video fit on desktop" hint="Fill the banner (crops edges) or show the whole video with bars"><Sel v={s.banner.fitDesktop || s.banner.fit || 'cover'} on={(v) => setIn('banner', 'fitDesktop', v)} opts={FITS} /></Field>
              <Field label="Video fit on mobile"><Sel v={s.banner.fitMobile || s.banner.fit || 'cover'} on={(v) => setIn('banner', 'fitMobile', v)} opts={FITS} /></Field>
              <Field label="Part kept when cropping, desktop" hint="Only matters when the video is cropped"><Sel v={s.banner.focusDesktop || s.banner.focus || 'center'} on={(v) => setIn('banner', 'focusDesktop', v)} opts={FOCI} /></Field>
              <Field label="Part kept when cropping, mobile"><Sel v={s.banner.focusMobile || s.banner.focus || 'center'} on={(v) => setIn('banner', 'focusMobile', v)} opts={FOCI} /></Field>
            </>;
          })()}
          <Field label="Bar colour" hint="Shown when the whole video is visible"><Color v={s.banner.background || '#f3f3f3'} on={(v) => setIn('banner', 'background', v)} /></Field>
          {layoutRows('banner')}
        </>}
        {sec === 'slide' && <>
          <p className="muted small">A Slide video is one tall 9:16 video that fills the space your theme gives it. Fit and crop are shared with the Banner settings. Corners are set on each Slide video widget.</p>
          <Field label="Video fit on desktop" hint="Fill the slide (crops edges) or show the whole video with bars"><Sel v={s.banner.fitDesktop || s.banner.fit || 'cover'} on={(v) => setIn('banner', 'fitDesktop', v)} opts={FITS} /></Field>
          <Field label="Video fit on mobile"><Sel v={s.banner.fitMobile || s.banner.fit || 'cover'} on={(v) => setIn('banner', 'fitMobile', v)} opts={FITS} /></Field>
          <Field label="Part kept when cropping, desktop"><Sel v={s.banner.focusDesktop || s.banner.focus || 'center'} on={(v) => setIn('banner', 'focusDesktop', v)} opts={FOCI} /></Field>
          <Field label="Part kept when cropping, mobile"><Sel v={s.banner.focusMobile || s.banner.focus || 'center'} on={(v) => setIn('banner', 'focusMobile', v)} opts={FOCI} /></Field>
          <Field label="Bar colour" hint="Shown when the whole video is visible"><Color v={s.banner.background || '#f3f3f3'} on={(v) => setIn('banner', 'background', v)} /></Field>
        </>}
        {sec === 'feature' && <>
          <p className="muted small">For a section you designed in your theme (heading, background and layout live there). Loopy only supplies the video and its size. The preview shows an example heading beside it. Create one under Homepage, Collection Pages or Pages, paste its widget ID into your section, and change any of this for just that widget in its Appearance panel.</p>
          <Field label="Video shape on desktop"><Sel v={s.feature.shapeDesktop} on={(v) => setIn('feature', 'shapeDesktop', v)} opts={[['auto', 'Match the video (recommended)'], ['5/6', 'Portrait 5:6'], ['4/5', 'Portrait 4:5'], ['3/4', 'Portrait 3:4'], ['1/1', 'Square'], ['4/3', 'Landscape 4:3'], ['16/9', 'Wide 16:9']]} /></Field>
          <Field label="Video shape on phones"><Sel v={s.feature.shapeMobile} on={(v) => setIn('feature', 'shapeMobile', v)} opts={[['auto', 'Match the video (recommended)'], ['4/5', 'Portrait 4:5'], ['5/6', 'Portrait 5:6'], ['3/4', 'Portrait 3:4'], ['1/1', 'Square'], ['4/3', 'Landscape 4:3'], ['16/9', 'Wide 16:9']]} /></Field>
          {layoutRows('feature')}
        </>}
        {sec === 'spotlight' && <>
          <Field label="Enable Spotlight videos" hint="Founder intros, sale announcements, moment marketing"><Toggle on={s.spotlight.enabled} onChange={(v) => setIn('spotlight', 'enabled', v)} /></Field>
          <Field label="Ultraminimize on Scroll"><Toggle on={s.spotlight.ultraMinimize} onChange={(v) => setIn('spotlight', 'ultraMinimize', v)} /></Field>
          <Field label="Open with sound" hint="When a shopper taps the Spotlight, the full-screen video starts with sound on (the small corner video stays muted)"><Toggle on={s.spotlight.soundOnOpen ?? true} onChange={(v) => setIn('spotlight', 'soundOnOpen', v)} /></Field>
          <Field label="Show volume slider" hint="Lets shoppers change the volume inside the player. Off by default. Not shown on iPhones"><Toggle on={s.spotlight.showVolume ?? false} onChange={(v) => setIn('spotlight', 'showVolume', v)} /></Field>
          <Field label="Starting volume" hint="Percent, 0 to 100. Shoppers can change it with the slider. iPhones always use the phone's own volume"><input type="number" min="0" max="100" value={s.spotlight.openVolume ?? 35} onChange={(e) => setIn('spotlight', 'openVolume', Math.min(100, Math.max(0, Number(e.target.value) || 0)))} /></Field>
          <Field label="Position" hint="Which corner of the screen"><Sel v={s.spotlight.position} on={(v) => setIn('spotlight', 'position', v)} opts={['left', 'right']} /></Field>
          <Field label="Size Factor"><Num v={s.spotlight.sizeFactor} on={(v) => setIn('spotlight', 'sizeFactor', v)} /></Field>
          <Field label="Distance from bottom on mobile" hint="Pixels. Raise it so the video clears your bottom menu bar"><input type="number" min="0" max="300" value={s.spotlight.bottomOffsetMobile ?? 84} onChange={(e) => setIn('spotlight', 'bottomOffsetMobile', Number(e.target.value))} /></Field>
          <Field label="Distance from bottom on desktop" hint="Pixels"><input type="number" min="0" max="300" value={s.spotlight.bottomOffsetDesktop ?? 20} onChange={(e) => setIn('spotlight', 'bottomOffsetDesktop', Number(e.target.value))} /></Field>
          {layoutRows('spotlight')}
        </>}
        {sec === 'oos' && <>
          <Field label="Show Videos When All Products Are Out of Stock" hint="Display videos for out-of-stock products"><Toggle on={s.oos.showWhenAllOut} onChange={(v) => setIn('oos', 'showWhenAllOut', v)} /></Field>
          <Field label="Show Product Tile For Out of Stock Products"><Toggle on={s.oos.showTile} onChange={(v) => setIn('oos', 'showTile', v)} /></Field>
          <Field label="Show Sold Out Label" hint="Shows a 'Sold out' label on out-of-stock videos"><Toggle on={s.oos.soldOutLabel} onChange={(v) => setIn('oos', 'soldOutLabel', v)} /></Field>
        </>}
      </div>
      <div className="cprev">
        <div className="phead"><b>Widget Preview</b><div className="seg"><button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button><button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button></div></div>
        <div className={'frame ' + device}>{device === 'desktop' ? <Scaled><Preview type={previewType} settings={s} videos={previewVideos} device={device} /></Scaled> : <Preview type={previewType} settings={s} videos={previewVideos} device={device} />}</div>
      </div>
    </div>
  );
}

// Renders the real store widget with the unsaved settings so the preview matches the store.
function Preview({ type, settings, videos, device }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.TucoVideo) return;
    window.TucoVideo.render(el, { settings, widget: { id: 'preview', type, heading: 'Watch & shop' }, videos }, { preview: true, device });
  }, [type, settings, videos, device]);
  return <div ref={ref} />;
}

const Sel = ({ v, on, opts }) => <select value={v} onChange={(e) => on(e.target.value)}>{opts.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}</select>;
const Num = ({ v, on }) => <input type="number" step="0.1" min="0.4" max="3" value={v} onChange={(e) => on(Number(e.target.value))} />;
const Color = ({ v, on }) => <div className="colr"><input value={v} onChange={(e) => on(e.target.value)} /><input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'} onChange={(e) => on(e.target.value)} /></div>;
