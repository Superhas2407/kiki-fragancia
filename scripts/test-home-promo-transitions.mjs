import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const home=readFileSync('src/pages/Landing.jsx','utf8')
const promo=readFileSync('src/components/BlackFridaySection.jsx','utf8')
const styles=readFileSync('src/index.css','utf8')
// The redesigned homepage uses in-flow navigation and promotional cards,
// rather than mounting a floating purchase CTA that could cover promotions.
assert.doesNotMatch(home,/landing-sticky-cta|showingPromos/)
assert.match(home,/<BlackFridaySection\s*\/>/)
assert.match(home,/<BestsellerRow\s*\/>\s*<BlackFridaySection\s*\/>\s*<NewLaunchBanner\s*\/>/)
assert.match(promo,/if\s*\(!promotions\.length\)\s*return null/)
assert.match(promo,/bf-section--banner/)
assert.match(promo,/bf-banner-link/)
assert.match(promo,/bf-section-intro/)
assert.match(promo,/to="\/tienda\?promos=1"/)
assert.match(promo,/banner\.mobileUrl/)
assert.match(styles,/\.bf-section--banner \{\s*padding-top: 0;/)
assert.match(styles,/\.bf-banner-image \{ height: auto; object-fit: contain; \}/)
assert.match(styles,/\.bf-section \.bf-offers \{\s*gap:/)
assert.match(styles,/\.bf-section \.bf-offer \{\s*min-height: 320px;/)
assert.match(styles,/@media \(max-width: 767px\)/)
assert.doesNotMatch(promo,/<img[^>]+logo/i)
console.log('Promo transition: no top gutter, no sticky CTA overlap, proper image aspect and responsive cards')
