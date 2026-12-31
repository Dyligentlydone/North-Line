'use strict';
/* Generates services/<slug>.html for every service in services-data.js.
   Run: node build-services.js */
const fs = require('node:fs');
const path = require('node:path');
const { SITE, PHONE_DISPLAY, PHONE_TEL, EMAIL, SERVICES } = require('./services-data');

const OUT = path.join(__dirname, 'services');
fs.mkdirSync(OUT, { recursive: true });

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const imgSrc = (id, w) => `../assets/img/${id}-${w}.webp`;
const imgTag = (id, alt, w = 800, cls = '') => `
      <img ${cls ? `class="${cls}" ` : ''}src="${imgSrc(id, w)}" srcset="${imgSrc(id, 480)} 600w, ${imgSrc(id, 800)} 1000w, ${imgSrc(id, 1600)} 1600w" sizes="(max-width:900px) 92vw, 46vw" loading="lazy" alt="${esc(alt)}">`;

const SPRITE = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></symbol>
    <symbol id="i-phone" viewBox="0 0 24 24"><path d="M6.6 10.8c1.5 2.9 3.7 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.4 2.4.6 3.7.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.8 21 3 13.2 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.7.1.3 0 .7-.2 1l-2.3 2.1z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 11h11.2l-4.9-4.9L12.7 4.7 20 12l-7.3 7.3-1.4-1.4 4.9-4.9H5z"/></symbol>
    <symbol id="i-arrow-ur" viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></symbol>
    <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-7-5.8-7-11a7 7 0 1 1 14 0c0 5.2-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/></symbol>
    <symbol id="i-msg" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-8 8c-1.4 0-2.8-.4-4-1l-5 1.4L5.4 16A8 8 0 1 1 21 12z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 2l8 3.5v5.2c0 5.1-3.4 9.4-8 11.3-4.6-1.9-8-6.2-8-11.3V5.5z"/><path d="M8.8 11.8l2.3 2.3 4.2-4.2"/></symbol>
    <symbol id="i-pickets" viewBox="0 0 48 24">
      <path d="M2 10h44v3H2zM2 16h44v3H2z" opacity=".55"/>
      <path d="M6 4l3-3 3 3v18H6zM15 4l3-3 3 3v18h-6zM24 4l3-3 3 3v18h-6zM33 4l3-3 3 3v18h-6z"/>
    </symbol>
  </defs>
</svg>`;

const HEADER = `
<header class="site-head is-solid" data-head>
  <div class="wrap head-in">
    <a class="brand" href="../index.html" aria-label="North Line Property Services — home">
      <svg class="brand-mark" viewBox="0 0 48 24" aria-hidden="true"><use href="#i-pickets"/></svg>
      <span class="brand-word">North<em>Line</em><small>Property Services</small></span>
    </a>
    <nav class="head-nav" aria-label="Primary">
      <a href="../index.html#services">Services</a>
      <a href="../index.html#work">Work</a>
      <a href="../index.html#reviews">Reviews</a>
      <a href="../index.html#about">About</a>
      <a href="../index.html#faq">FAQ</a>
    </nav>
    <div class="head-cta">
      <a class="head-phone" href="tel:${PHONE_TEL}"><svg aria-hidden="true"><use href="#i-phone"/></svg><span>${PHONE_DISPLAY}</span></a>
      <a class="btn btn-solid btn-sm" href="../index.html#quote">Free quote<svg aria-hidden="true"><use href="#i-arrow-ur"/></svg></a>
      <button class="burger" data-menu-open aria-label="Open menu"><span></span><span></span></button>
    </div>
  </div>
</header>

<div class="mmenu" data-menu aria-hidden="true">
  <div class="mmenu-head">
    <span class="eyebrow">Menu</span>
    <button class="mmenu-x" data-menu-close aria-label="Close menu"><svg><use href="#i-plus"/></svg></button>
  </div>
  <nav class="mmenu-nav" aria-label="Mobile">
    <a href="../index.html#services"><i>01</i>Services</a>
    <a href="../index.html#work"><i>02</i>Work</a>
    <a href="../index.html#reviews"><i>03</i>Reviews</a>
    <a href="../index.html#about"><i>04</i>About</a>
    <a href="../index.html#faq"><i>05</i>FAQ</a>
    <a href="../index.html#quote"><i>06</i>Get a quote</a>
  </nav>
  <div class="mmenu-foot">
    <a href="tel:${PHONE_TEL}" class="btn btn-solid">Call ${PHONE_DISPLAY}</a>
    <a href="sms:${PHONE_TEL}" class="btn btn-ghost">Text us</a>
  </div>
</div>`;

const FOOTER = `
<footer class="site-foot">
  <div class="wrap foot-grid">
    <div class="foot-brand">
      <div class="foot-logo"><img src="../assets/img/logo.png" alt="North Line Property Services logo" width="220"></div>
      <p>Fencing &amp; property services for Grand Rapids and West Michigan. Licensed residential builder · fully insured.</p>
      <div class="foot-contact">
        <a href="tel:${PHONE_TEL}"><svg><use href="#i-phone"/></svg>${PHONE_DISPLAY}</a>
        <a href="mailto:${EMAIL}"><svg><use href="#i-msg"/></svg>${EMAIL}</a>
        <span><svg><use href="#i-pin"/></svg>Grand Rapids, MI</span>
      </div>
    </div>
    <nav class="foot-col" aria-label="Services">
      <h4>Services</h4>
      ${SERVICES.map(s => `<a href="${s.slug}.html">${esc(s.nav)}</a>`).join('')}
    </nav>
    <nav class="foot-col" aria-label="Company">
      <h4>Company</h4>
      <a href="../index.html#work">Recent work</a><a href="../index.html#reviews">Reviews</a><a href="../index.html#about">About</a><a href="../index.html#faq">FAQ</a><a href="../index.html#quote">Free quote</a>
      <h4 class="foot-sub">Hours</h4>
      <p class="foot-hours">Mon–Fri<br>9:00am – 5:00pm<br><span>Text anytime</span></p>
    </nav>
    <div class="foot-col" aria-label="Service areas">
      <h4>Service Areas</h4>
      <span class="foot-town">Grand Rapids, MI</span><span class="foot-town">Wyoming, MI</span><span class="foot-town">Kentwood, MI</span><span class="foot-town">Holland, MI</span><span class="foot-town">Forest Hills, MI</span><span class="foot-town">Walker, MI</span><span class="foot-town">Allendale, MI</span><span class="foot-town">Jenison, MI</span><span class="foot-town">Grandville, MI</span>
    </div>
  </div>
  <div class="wrap foot-base">
    <span>© <span data-year>2026</span> North Line Property Services · All rights reserved</span>
    <a href="https://search.google.com/local/writereview?placeid=ChIJn_ISPSvIpKIRIUHGvGl0B8E" target="_blank" rel="noopener">Leave us a review<svg><use href="#i-arrow-ur"/></svg></a>
  </div>
</footer>`;

const ldJson = s => {
  const canonical = `${SITE}/services/${s.slug}.html`;
  return `
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Service",
  "serviceType": ${JSON.stringify(s.name)},
  "name": ${JSON.stringify(s.name + ' — North Line Property Services')},
  "description": ${JSON.stringify(s.short)},
  "url": ${JSON.stringify(canonical)},
  "provider": {
    "@type": "HomeAndConstructionBusiness",
    "name": "North Line Property Services",
    "telephone": "${PHONE_TEL}",
    "url": "${SITE}/",
    "address": { "@type": "PostalAddress", "addressLocality": "Grand Rapids", "addressRegion": "MI", "addressCountry": "US" },
    "aggregateRating": { "@type": "AggregateRating", "ratingValue": "5.0", "reviewCount": "50" }
  },
  "areaServed": ["Grand Rapids","Wyoming","Kentwood","Holland","Forest Hills","Walker","Allendale","Jenison","Grandville"]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE}/" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "${SITE}/index.html#services" },
    { "@type": "ListItem", "position": 3, "name": ${JSON.stringify(s.nav)}, "item": ${JSON.stringify(canonical)} }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [${s.faqs.map(([q, a]) => `
    { "@type": "Question", "name": ${JSON.stringify(q)}, "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(a)} } }`).join(',')}
  ]
}
</script>`;
};

const page = (s, i) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(s.name)} in Grand Rapids, MI — North Line Property Services</title>
<meta name="description" content="${esc(s.desc)}">
<meta name="theme-color" content="#101a13">
<link rel="canonical" href="${SITE}/services/${s.slug}.html">
<meta property="og:title" content="${esc(s.name)} in Grand Rapids — North Line Property Services">
<meta property="og:description" content="${esc(s.short)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/services/${s.slug}.html">
<meta property="og:image" content="${SITE}/assets/img/${s.img}-1600.webp">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="icon" href="../favicon.ico" sizes="48x32 32x32 16x16">
<link rel="preload" href="../assets/fonts/archivo-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/img/${s.img}-800.webp" as="image" fetchpriority="high">
<link rel="stylesheet" href="../css/styles.css">
<link rel="stylesheet" href="../css/service.css">
${ldJson(s)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${SPRITE}
${HEADER}
<main id="main">

<!-- ============ PAGE HERO ============ -->
<section class="sp-hero">
  <div class="wrap sp-hero-grid">
    <div class="sp-hero-copy">
      <nav class="crumbs" aria-label="Breadcrumb" data-reveal>
        <a href="../index.html">Home</a><i>/</i><a href="../index.html#services">Services</a><i>/</i><span>${esc(s.nav)}</span>
      </nav>
      <p class="eyebrow eyebrow-inv" data-reveal>${String(i + 1).padStart(2, '0')} — North Line service</p>
      <h1 class="sp-title" data-reveal>${esc(s.titleA)} <em>${esc(s.titleEm)}</em></h1>
      <p class="sp-sub" data-reveal>${esc(s.short)}</p>
      <div class="sp-actions" data-reveal>
        <a class="btn btn-solid btn-lg" href="../index.html?svc=${encodeURIComponent(s.name)}#quote">Get a free quote<svg aria-hidden="true"><use href="#i-arrow-ur"/></svg></a>
        <a class="btn btn-ghost-inv btn-lg" href="tel:${PHONE_TEL}"><svg aria-hidden="true"><use href="#i-phone"/></svg>${PHONE_DISPLAY}</a>
      </div>
      <ul class="sp-meta" data-reveal>
        <li><span class="stars"><svg><use href="#i-star"/></svg><svg><use href="#i-star"/></svg><svg><use href="#i-star"/></svg><svg><use href="#i-star"/></svg><svg><use href="#i-star"/></svg></span><b>5.0</b> · 50+ reviews</li>
        <li><svg aria-hidden="true"><use href="#i-shield"/></svg>Licensed &amp; insured</li>
        <li><svg aria-hidden="true"><use href="#i-pin"/></svg>Grand Rapids + 8 more</li>
      </ul>
    </div>
    <figure class="sp-hero-media" data-reveal>
      ${imgTag(s.img, s.imgAlt)}
      <figcaption>${esc(s.priceNote)}</figcaption>
    </figure>
  </div>
</section>

<!-- ============ INCLUDED ============ -->
<section class="sp-sec">
  <div class="wrap">
    <p class="eyebrow" data-reveal>What's included</p>
    <h2 class="sec-title" data-reveal>Every detail, <em>handled.</em></h2>
    <div class="inc-grid">
      ${s.includes.map(([t, d]) => `
      <div class="inc" data-reveal>
        <svg class="inc-ico"><use href="#i-check"/></svg>
        <div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>
      </div>`).join('')}
    </div>
  </div>
</section>

<!-- ============ OPTIONS ============ -->
<section class="sp-sec sp-sec-alt">
  <div class="wrap">
    <p class="eyebrow" data-reveal>Options</p>
    <h2 class="sec-title" data-reveal>Pick your <em>flavor.</em></h2>
    <div class="opt-grid">
      ${s.options.map(([t, d], oi) => `
      <div class="opt" data-reveal>
        <i>${String(oi + 1).padStart(2, '0')}</i>
        <h3>${esc(t)}</h3><p>${esc(d)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>

<!-- ============ LOCAL NOTE ============ -->
<section class="sp-local">
  <div class="wrap sp-local-in">
    <svg class="sp-local-mark"><use href="#i-pickets"/></svg>
    <div>
      <p class="eyebrow eyebrow-inv" data-reveal>Built for West Michigan</p>
      <p class="sp-local-text" data-reveal>${esc(s.local)}</p>
    </div>
  </div>
</section>

<!-- ============ FAQ ============ -->
<section class="sp-sec">
  <div class="wrap faq-grid">
    <div class="faq-side">
      <p class="eyebrow" data-reveal>FAQ</p>
      <h2 class="sec-title" data-reveal>Straight <em>answers.</em></h2>
      <p class="faq-sub" data-reveal>Something else? Text is fastest — <a class="link-line" href="sms:${PHONE_TEL}">${PHONE_DISPLAY}</a>.</p>
    </div>
    <div class="faq-list" data-reveal>
      ${s.faqs.map(([q, a], fi) => `
      <details class="qa"${fi === 0 ? ' open' : ''}>
        <summary>${esc(q)}<span class="qa-ico"><svg><use href="#i-plus"/></svg></span></summary>
        <div class="qa-body"><p>${esc(a)}</p></div>
      </details>`).join('')}
    </div>
  </div>
</section>

<!-- ============ CTA ============ -->
<section class="sp-cta">
  <div class="wrap sp-cta-in">
    <div>
      <p class="eyebrow eyebrow-inv" data-reveal>Free quote</p>
      <h2 class="sp-cta-title" data-reveal>Let's get it <em>on the books.</em></h2>
      <p class="sp-cta-sub" data-reveal>Call, text, or send the request form — photos of the project always help us quote faster.</p>
    </div>
    <div class="sp-cta-actions" data-reveal>
      <a class="btn btn-amber btn-lg" href="../index.html?svc=${encodeURIComponent(s.name)}#quote">Request this service<svg><use href="#i-msg"/></svg></a>
      <a class="btn btn-ghost-inv btn-lg" href="tel:${PHONE_TEL}"><svg><use href="#i-phone"/></svg>Call ${PHONE_DISPLAY}</a>
      <a class="btn btn-ghost-inv btn-lg" href="sms:${PHONE_TEL}"><svg><use href="#i-msg"/></svg>Text a photo</a>
    </div>
  </div>
</section>

<!-- ============ RELATED ============ -->
<section class="sp-sec">
  <div class="wrap">
    <p class="eyebrow" data-reveal>Keep looking</p>
    <h2 class="sec-title" data-reveal>Related <em>services.</em></h2>
    <div class="rel-grid">
      ${s.related.map(rs => { const r = SERVICES.find(x => x.slug === rs); return `
      <a class="rel" href="${r.slug}.html" data-reveal>
        <div class="rel-img"><img src="${imgSrc(r.img, 800)}" loading="lazy" alt="${esc(r.imgAlt)}"></div>
        <div class="rel-body"><h3>${esc(r.name)}</h3><p>${esc(r.short)}</p><span class="link-line">See service<svg><use href="#i-arrow"/></svg></span></div>
      </a>`; }).join('')}
    </div>
  </div>
</section>

</main>
${FOOTER}

<div class="mbar" aria-hidden="true">
  <a href="tel:${PHONE_TEL}" class="mbar-btn"><svg><use href="#i-phone"/></svg>Call</a>
  <a href="../index.html?svc=${encodeURIComponent(s.name)}#quote" class="mbar-btn mbar-cta">Free quote<svg><use href="#i-arrow-ur"/></svg></a>
</div>

<script src="../js/service.js" defer></script>
</body>
</html>
`;

for (const [i, s] of SERVICES.entries()) {
  fs.writeFileSync(path.join(OUT, `${s.slug}.html`), page(s, i));
  console.log(`built services/${s.slug}.html`);
}
console.log(`\n${SERVICES.length} service pages generated.`);
