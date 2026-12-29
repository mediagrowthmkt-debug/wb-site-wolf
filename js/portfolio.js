/* Wolf Carpenters - Portfolio (modelo Innov, identidade Wolf) experience (3 levels)
   Level 1: Categories (services)
   Level 2: Projects of a service, filterable by region
   Level 3: Project detail - Before / During / After, focused on the final result
   Data-driven from <script id="pf-data">. Self-contained: does not depend on main.js. */
(function () {
  var dataEl = document.getElementById('pf-data');
  var app = document.getElementById('pf-app');
  if (!dataEl || !app) return;
  // Resolve caminhos absolutos ("/assets/..") do JSON para a base real onde o site
  // esta montado (raiz OU subpath do GitHub Pages), derivada do proprio <script>.
  function fixAssetPaths(root){
    var s = document.querySelector('script[src*="js/portfolio.js"]'), base = '/';
    if(s){ var i = s.src.indexOf('js/portfolio.js'); if(i>=0) base = s.src.slice(0, i); }
    function walk(o){
      if(typeof o === 'string'){ return o.indexOf('/images/')===0 ? base + o.slice(1) : o; }
      if(Array.isArray(o)){ for(var i=0;i<o.length;i++) o[i]=walk(o[i]); return o; }
      if(o && typeof o==='object'){ for(var k in o) o[k]=walk(o[k]); return o; }
      return o;
    }
    return walk(root);
  }
  var DATA;
  try { DATA = fixAssetPaths(JSON.parse(dataEl.textContent)); } catch (e) { return; }
  var CATS = DATA.cats || [];
  var BYCAT = {};
  CATS.forEach(function (c) { BYCAT[c.slug] = c; });
  function uHome() { return '/portfolio/'; }
  function uCat(c) { return '/portfolio/' + (c.path || c.slug) + '/'; }
  function uProj(c, p) { return uCat(c) + p.slug + '/'; }

  var ICONS = {
    kitchen: '<path d="M3 10 12 3l9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
    bath: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M8 9v11M13 9v11"/>',
    home: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    deck: '<path d="M3 20h18M6 20v-6M10 20v-6M14 20v-6M18 20v-6M3 14h18l-2-4H5l-2 4z"/>',
    cab: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M8 7h1M14 7h1"/>',
    trim: '<path d="M3 8l13 13 5-5L8 3 3 8z"/><path d="M7 7l2 2M11 5l2 2M15 9l2 2M9 11l2 2"/>',
    stairs: '<path d="M3 21V17h5v-4h5V9h5V5h3"/>',
    ext: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    floor: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M8 9v11M13 9v11"/>'
  };
  function icon(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[k] || ICONS.home) + '</svg>';
  }
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>';
  var CHEV_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
  var CHEV_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';

  /* Sticky navigation bar: prominent back button + breadcrumb (+ optional project stepper).
     Always visible on service/project views so navigation is one tap away on mobile and desktop. */
  function navBar(o) {
    var back = o.backHref != null
      ? '<a class="pf2-nav-back" href="' + o.backHref + '">' + CHEV_L + '<span>' + esc(o.backLabel) + '</span></a>'
      : '';
    return '<div class="pf2-nav">' + back +
      '<nav class="pf2-crumb">' + o.crumb + '</nav>' +
      (o.stepper || '') + '</div>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------------- lightbox (self-contained) ---------------- */
  var GROUPS = [];           // photo groups for the current view
  function grp(photos) { GROUPS.push(photos.slice()); return GROUPS.length - 1; }
  function shot(gi, i, src, cls, alt) {
    if (src && typeof src === 'object' && src.video) {
      return '<button class="pf2-shot is-video ' + (cls || '') + '" data-g="' + gi + '" data-i="' + i + '" aria-label="Play video">' +
        '<img src="' + esc(src.poster || '') + '" loading="lazy" alt="' + esc(alt || '') + '"><span class="pf2-play" aria-hidden="true"></span></button>';
    }
    return '<button class="pf2-shot ' + (cls || '') + '" data-g="' + gi + '" data-i="' + i + '" aria-label="Open photo">' +
      '<img src="' + esc(src) + '" loading="lazy" alt="' + esc(alt || '') + '"><span class="pf2-zoom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></span></button>';
  }

  var lb = document.createElement('div');
  lb.className = 'pf2-lb';
  lb.innerHTML =
    '<button class="pf2-lb-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
    '<button class="pf2-lb-nav pf2-lb-prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button>' +
    '<span class="pf2-lb-stage"><img class="pf2-lb-img" alt=""></span>' +
    '<video class="pf2-lb-video" controls playsinline preload="metadata" style="display:none"></video>' +
    '<button class="pf2-lb-nav pf2-lb-next" aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>' +
    '<div class="pf2-lb-counter"></div>';
  document.body.appendChild(lb);
  var lbImg = lb.querySelector('.pf2-lb-img');
  var lbVid = lb.querySelector('.pf2-lb-video');
  var lbCounter = lb.querySelector('.pf2-lb-counter');
  var lbList = [], lbIdx = 0;
  function lbShow(i) {
    if (!lbList.length) return;
    lbIdx = (i + lbList.length) % lbList.length;
    var item = lbList[lbIdx];
    if (item && typeof item === 'object' && item.video) {
      lbImg.style.display = 'none';
      lbImg.removeAttribute('src');
      lbVid.style.display = '';
      lbVid.src = item.video;
      if (item.poster) lbVid.poster = item.poster;
      try { lbVid.currentTime = 0; var pr = lbVid.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    } else {
      try { lbVid.pause(); } catch (e) {}
      lbVid.removeAttribute('src'); lbVid.load();
      lbVid.style.display = 'none';
      lbImg.style.display = '';
      lbImg.src = (item && item.src) ? item.src : item;
    }
    lbCounter.textContent = (lbIdx + 1) + ' / ' + lbList.length;
    lb.querySelector('.pf2-lb-prev').style.display = lbList.length > 1 ? '' : 'none';
    lb.querySelector('.pf2-lb-next').style.display = lbList.length > 1 ? '' : 'none';
    lbCounter.style.display = lbList.length > 1 ? '' : 'none';
  }
  function lbOpen(list, start) { lbList = list || []; lb.classList.add('open'); document.body.classList.add('pf2-lb-on'); lbShow(start || 0); }
  function lbClose() { lb.classList.remove('open'); document.body.classList.remove('pf2-lb-on'); try { lbVid.pause(); } catch (e) {} }
  lb.querySelector('.pf2-lb-close').addEventListener('click', lbClose);
  lb.querySelector('.pf2-lb-prev').addEventListener('click', function () { lbShow(lbIdx - 1); });
  lb.querySelector('.pf2-lb-next').addEventListener('click', function () { lbShow(lbIdx + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lbClose();
    else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
    else if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
  });
  function wireShots() {
    app.querySelectorAll('.pf2-shot').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = GROUPS[+b.getAttribute('data-g')] || [];
        lbOpen(g, +b.getAttribute('data-i'));
      });
    });
  }

  /* ---------------- views ---------------- */
  function paint(html, title, level) {
    app.innerHTML = html;
    document.body.setAttribute('data-pf', level || 'home');
    wireShots();
    if (typeof wireTiles === 'function') wireTiles();
  }

  /* grade v4 liquid glass (24-12-26): só foto + título + seta */
  var HOME_COVER = { 'kitchen-remodeling': '/images/portfolio/navy-kitchen-newton-ma/navy-kitchen-newton-ma-after-1.webp?v=20261201c' };
  var TILE_ARR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  function wireTiles() {
    if (!window.matchMedia || !window.matchMedia('(hover:hover)').matches) return;
    app.querySelectorAll('.pf2-tile').forEach(function (t) {
      var g = t.querySelector('.pf2-glass'), raf = 0;
      if (!g) return;
      t.addEventListener('pointermove', function (e) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0; var r = g.getBoundingClientRect();
          g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
          g.style.setProperty('--my', (e.clientY - r.top) + 'px');
        });
      });
    });
  }
  function viewHome() {
    GROUPS = [];
    var cards = CATS.map(function (c) {
      var n = c.count + ' project' + (c.count === 1 ? '' : 's');
      var cover = HOME_COVER[c.path || c.slug] ? fixAssetPaths(HOME_COVER[c.path || c.slug]) : c.cover;
      return '<a class="pf2-tile" href="' + uCat(c) + '" aria-label="' + esc(c.title) + ', ' + n + '">' +
        '<img src="' + esc(cover) + '" loading="lazy" decoding="async" alt="' + esc(c.title) + ' projects by Wolf Carpenters">' +
        '<span class="pf2-pill">' + n + '</span>' +
        '<span class="pf2-glass"><span class="pf2-gt">' + esc(c.title) + '</span><span class="pf2-circ">' + TILE_ARR + '</span></span></a>';
    }).join('');
    paint(
      '<div class="pf2-cats pf2-tiles">' + cards + '</div>',
      'Portfolio | Wolf Carpenters',
      'home'
    );
  }

  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  function catHero(c, regions) {
    var pts = (c.points || []).map(function (t) { return '<li>' + CHECK + '<span>' + esc(t) + '</span></li>'; }).join('');
    return '<div class="pf2-chero">' +
      '<div class="pf2-chero-media"><img src="' + esc(c.cover) + '" alt="' + esc(c.title) + ' by Wolf Carpenters"></div>' +
      '<div class="pf2-chero-body"><div class="eyebrow">' + c.count + ' project' + (c.count === 1 ? '' : 's') + ' &middot; ' + regions.length + ' town' + (regions.length === 1 ? '' : 's') + '</div>' +
      '<h2>' + esc(c.title) + '</h2><p class="lead">' + esc(c.tag) + '. Every job here was done by our in-house crew, no subcontractors.</p>' +
      '<ul class="pf2-points">' + pts + '</ul>' +
      '<div class="pf2-chero-cta"><a class="btn btn--gold" href="#lead" data-leadsite-open>Get a free quote</a>' +
      (c.link ? '<a class="pf2-svc" href="' + esc(c.link) + '">About this service ' + ARROW + '</a>' : '') + '</div></div></div>';
  }
  function catMosaic(c) {
    var lists = c.projects.map(function (p) {
      var st = p.stages || [], out = [];
      st.slice().reverse().forEach(function (x, si) {
        (x.photos || []).forEach(function (ph, i) { if (typeof ph === 'string' && !(si === 0 && i === 0)) out.push(ph); });
      });
      return out;
    });
    var pick = [], seen = {}, r = 0, any = true;
    while (pick.length < 9 && any) {
      any = false;
      lists.forEach(function (l) { if (pick.length < 9 && l[r]) { any = true; if (!seen[l[r]]) { seen[l[r]] = 1; pick.push(l[r]); } } });
      r++;
    }
    if (pick.length < 5) return '';
    pick = pick.slice(0, pick.length >= 9 ? 9 : 5);
    var gi = grp(pick);
    return '<div class="pf2-sec-head"><div class="eyebrow">On the job</div><h3>More photos from our ' + esc(c.title.toLowerCase()) + ' jobs</h3></div>' +
      '<div class="pf2-mosaic">' + pick.map(function (src, i) { return shot(gi, i, src, i === 0 ? 'big' : ''); }).join('') + '</div>';
  }
  function catSteps() {
    var S = [['Free estimate', 'We visit, listen to what you want and measure the space.'],
             ['Clear plan', 'You get a clear scope and estimate before any work starts.'],
             ['Our crew builds', 'The same in-house team works on your project from start to finish.'],
             ['Final walkthrough', 'We go over every detail with you before we call it done.']];
    return '<div class="pf2-sec-head"><div class="eyebrow">How it works</div><h3>From first visit to final walkthrough</h3></div>' +
      '<ol class="pf2-steps4">' + S.map(function (x, i) { return '<li><span class="n">' + (i + 1) + '</span><b>' + x[0] + '</b><p>' + x[1] + '</p></li>'; }).join('') + '</ol>';
  }
  var STAR = '<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
  function catReviews(c) {
    var stars = STAR + STAR + STAR + STAR + STAR;
    var svc = esc((c.title || 'project').toLowerCase());
    return '<div class="pf2-sec-head"><div class="eyebrow">Reviews</div><h3>Don\'t take our word for it</h3>' +
      '<p class="pf2-rev-lead">Homeowners across the North Shore trust our crew with their ' + svc + '. Read what they say, then decide.</p></div>' +
      (c.reviews && c.reviews.length ? '<div class="pf2-quotes">' + c.reviews.map(function (r) {
        return '<figure class="pf2-quote"><span class="pf2-rev-stars">' + stars + '</span><blockquote>' + esc(r.text) + '</blockquote>' +
          '<figcaption><b>' + esc(r.author) + '</b><span>Google review</span></figcaption></figure>';
      }).join('') + '</div>' : '') +
      '<div class="pf2-rev">' +
        '<a class="pf2-rev-main" href="https://maps.app.goo.gl/LNopETPziYvBu3cY8" target="_blank" rel="noopener">' +
          '<span class="pf2-rev-src">Google</span>' +
          '<span class="pf2-rev-score">5.0</span><span class="pf2-rev-stars">' + stars + '</span>' +
          '<span class="pf2-rev-txt">60+ five-star reviews from real clients</span>' +
          '<span class="pf2-link">Read our Google reviews ' + ARROW + '</span></a>' +
        '<a class="pf2-rev-card" href="https://www.yelp.com/biz/wolf-carpenters-peabody" target="_blank" rel="noopener">' +
          '<span class="pf2-rev-src">Yelp</span><span class="pf2-rev-txt">See what neighbors in Peabody and the North Shore say about us</span>' +
          '<span class="pf2-link">Read our Yelp reviews ' + ARROW + '</span></a>' +
        '<div class="pf2-rev-card pf2-rev-bbb"><img src="images/badges/bbb-accredited-a-plus.webp" alt="BBB Accredited Business, A+ rating">' +
          '<span class="pf2-rev-txt">BBB Accredited Business with an A+ rating</span></div>' +
      '</div>';
  }

  function catAbout(c) {
    if (!c.about || !c.about.length) return '';
    return '<div class="pf2-sec-head"><div class="eyebrow">About the service</div><h3>' + esc(c.title) + ' by our in-house crew</h3></div>' +
      '<div class="pf2-about-svc">' + c.about.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
  }
  function catFaq(c) {
    if (!c.faq || !c.faq.length) return '';
    return '<div class="pf2-sec-head"><div class="eyebrow">FAQ</div><h3>' + esc(c.title) + ' questions</h3></div>' +
      '<div class="pf2-faq">' + c.faq.map(function (f, i) {
        return '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>';
      }).join('') + '</div>';
  }

  function catCta(c) {
    return '<div class="pf2-ccta"><div><h3>' + esc(c.cta || 'Ready to start your project?') + '</h3>' +
      '<p>Tell us about your home and get a free, no-obligation estimate from our team.</p></div>' +
      '<a class="btn btn--dark" href="#lead" data-leadsite-open>Get a free quote</a></div>';
  }

  function viewCategory(slug) {
    GROUPS = [];
    var c = BYCAT[slug];
    if (!c) return viewHome();
    var regions = [];
    c.projects.forEach(function (p) { if (/, MA$/.test(p.city) && regions.indexOf(p.city) < 0) regions.push(p.city); });
    var chips = ['<button class="pf2-chip active" data-region="all">All towns</button>']
      .concat(regions.map(function (r) { return '<button class="pf2-chip" data-region="' + esc(r) + '">' + esc(r) + '</button>'; })).join('');
    var grid = c.projects.map(function (p) {
      var kind = p.kind === 'process'
        ? '<span class="pf2-kind proc">' + p.stages.filter(function (s) { return s.photos && s.photos.length; }).map(function (s) { return esc(s.label || s.key); }).join(' · ') + '</span>'
        : '<span class="pf2-kind">Finished result</span>';
      return '<a class="pf2-proj pf2-tile pf2-ptile" data-region="' + esc(p.city) + '" href=\"' + uProj(c, p) + '\" aria-label="' + esc(p.name) + ', ' + esc(p.city) + '">' +
        '<img src="' + esc(p.cover) + '" loading="lazy" decoding="async" alt="' + esc(p.name) + ' in ' + esc(p.city) + '">' +
        '<span class="pf2-pill">' + esc(p.city) + '</span>' + kind +
        '<span class="pf2-glass"><span class="pf2-gt">' + esc(p.name) + '</span><span class="pf2-circ">' + TILE_ARR + '</span></span></a>';
    }).join('');
    paint(
      navBar({
        backHref: uHome(), backLabel: 'All services',
        crumb: '<a href="' + uHome() + '">Portfolio</a><span>›</span><b>' + esc(c.title) + '</b>'
      }) +
      catHero(c, regions) +
      '<div class="pf2-sec-head"><div class="eyebrow">Projects</div><h3>Pick a project to see how it was done</h3></div>' +
      '<div class="pf2-chips">' + chips + '</div>' +
      '<div class="pf2-grid' + (c.projects.length <= 2 ? ' two' : '') + '">' + grid + '</div>' +
      catAbout(c) + catSteps() + catReviews(c) + catFaq(c) + catCta(c) +
      '<div class="pf2-backrow"><a class="pf2-back" href="' + uHome() + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg> All services</a></div>',
      c.title + ' Portfolio | Wolf Carpenters',
      'cat'
    );
    // region filter (client-side, no hash change)
    var chipEls = app.querySelectorAll('.pf2-chip');
    var projEls = app.querySelectorAll('.pf2-proj');
    chipEls.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chipEls.forEach(function (x) { x.classList.remove('active'); });
        chip.classList.add('active');
        var r = chip.getAttribute('data-region');
        projEls.forEach(function (el) {
          el.style.display = (r === 'all' || el.getAttribute('data-region') === r) ? '' : 'none';
        });
      });
    });
  }

  function resultBlock(photos, text, alt) {
    var gi = grp(photos);
    var thumbs = photos.slice(1).map(function (src, i) { return shot(gi, i + 1, src, 'sm', alt + ', after photo ' + (i + 2)); }).join('');
    return '<div class="pf2-result">' +
      '<div class="pf2-result-media">' + shot(gi, 0, photos[0], 'big', alt + ', finished result') + '<span class="pf2-result-tag">Finished result</span></div>' +
      '<div class="pf2-result-body"><div class="eyebrow">The result</div>' +
      '<h3>The finished project</h3><p>' + esc(text) + '</p>' +
      (thumbs ? '<div class="pf2-thumbs">' + thumbs + '</div>' : '') +
      '<a class="btn btn--gold" href="#lead" data-leadsite-open>Get a result like this ' + ARROW + '</a></div></div>';
  }

  function projAbout(c, p) {
    var story = (p.story || []).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
    var scope = (p.scope || []).map(function (t) { return '<li>' + CHECK + '<span>' + esc(t) + '</span></li>'; }).join('');
    var links = '';
    if (p.cityLinks && p.cityLinks.length) {
      links = '<div class="pf2-area"><b>Serving ' + esc(p.city.replace(/, MA$/, '')) + '</b>' +
        p.cityLinks.map(function (l) { return '<a href="' + esc(l.href) + '">' + esc(l.label) + ' ' + ARROW + '</a>'; }).join('') + '</div>';
    }
    if (!story && !scope && !links) return '';
    return '<div class="pf2-about">' +
      '<div class="pf2-about-text"><div class="eyebrow">About this project</div>' + story +
      (c.link ? '<p><a class="pf2-svc" href="' + esc(c.link) + '">More about our ' + esc(c.title.toLowerCase()) + ' service ' + ARROW + '</a></p>' : '') + '</div>' +
      '<aside class="pf2-about-box">' + (scope ? '<div class="eyebrow">What we did</div><ul class="pf2-points">' + scope + '</ul>' : '') + links + '</aside></div>';
  }

  function viewProject(slug, pslug) {
    GROUPS = [];
    var c = BYCAT[slug];
    if (!c) return viewHome();
    var idx = -1;
    c.projects.forEach(function (p, i) { if (p.slug === pslug) idx = i; });
    if (idx < 0) return viewCategory(slug);
    var p = c.projects[idx];
    var prev = c.projects[(idx - 1 + c.projects.length) % c.projects.length];
    var next = c.projects[(idx + 1) % c.projects.length];

    // finished-result gallery = the after/final photos + (when present) the project video as a tile
    function withVideo(photos) {
      var media = (photos || []).slice();
      if (p.video) media.push({ video: p.video.src, poster: p.video.poster });
      return media;
    }

    var body = '';
    if (p.kind === 'process') {
      // steps: before + during, then the finished result as the hero
      var steps = p.stages.filter(function (s) { return s.key !== 'after'; });
      var after = p.stages.filter(function (s) { return s.key === 'after'; })[0] || p.stages[p.stages.length - 1];
      var stepsHtml = steps.map(function (s, n) {
        var gi = grp(s.photos);
        var shots = s.photos.map(function (src, i) { return shot(gi, i, src, '', p.name + ', ' + p.city + ', ' + String(s.label || s.key).toLowerCase() + ' photo ' + (i + 1)); }).join('');
        return '<div class="pf2-step">' +
          '<div class="pf2-step-mark"><span>' + (n + 1) + '</span></div>' +
          '<div class="pf2-step-body"><div class="pf2-step-label is-' + esc(s.key) + '">' + esc(s.label) + '</div>' +
          '<p>' + esc(s.text) + '</p><div class="pf2-shots">' + shots + '</div></div></div>';
      }).join('');
      body = (steps.length ? '<div class="pf2-timeline"><div class="pf2-timeline-head"><span class="pf2-step-tag">The process</span>' +
        '<h3>From first measurement to finished result</h3></div>' + stepsHtml + '</div>' : '') +
        resultBlock(withVideo(after.photos), after.text, p.name + ' in ' + p.city);
    } else {
      body = resultBlock(withVideo(p.final.photos), p.final.text, p.name + ' in ' + p.city);
    }

    var stepper = c.projects.length > 1
      ? '<div class="pf2-stepper">' +
          '<a class="pf2-stepper-arrow" href=\"' + uProj(c, prev) + '\" aria-label="Previous project">' + CHEV_L + '</a>' +
          '<span class="pf2-stepper-count"><b>' + (idx + 1) + '</b> / ' + c.projects.length + '</span>' +
          '<a class="pf2-stepper-arrow" href=\"' + uProj(c, next) + '\" aria-label="Next project">' + CHEV_R + '</a>' +
        '</div>'
      : '';

    paint(
      navBar({
        backHref: uCat(c), backLabel: 'All ' + c.title,
        crumb: '<a href="' + uHome() + '">Portfolio</a><span>›</span><a href="' + uCat(c) + '">' + esc(c.title) + '</a><span>›</span><b>' + esc(p.name) + '</b>',
        stepper: stepper
      }) +
      '<div class="pf2-detail-head"><div class="pf2-detail-meta"><span class="pf2-badge dark">' + esc(p.city) + '</span>' +
      '<a class="pf2-tag" href="' + uCat(c) + '">' + esc(c.title) + '</a></div>' +
      '<h2>' + esc(p.name) + '</h2><p class="lead">' + esc(p.summary) + '</p></div>' +
      projAbout(c, p) +
      body +
      '<div class="pf2-projnav">' +
      '<a class="pf2-projnav-btn" href=\"' + uProj(c, prev) + '\"><span>Previous</span><b>' + esc(prev.name) + '</b></a>' +
      '<a class="pf2-back" href="' + uCat(c) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg> All ' + esc(c.title) + '</a>' +
      '<a class="pf2-projnav-btn right" href=\"' + uProj(c, next) + '\"><span>Next</span><b>' + esc(next.name) + '</b></a>' +
      '</div>',
      p.name + ' - ' + p.city + ' | Wolf Carpenters',
      'proj'
    );
  }

  /* ---------------- router (real URLs; legacy #/s/.. links redirect) ---------------- */
  var lh = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (lh[0] === 's' && lh[1] && BYCAT[lh[1]]) {
    var lc = BYCAT[lh[1]], lp = null;
    if (lh[2] === 'p') lc.projects.forEach(function (p) { if (p.slug === lh[3]) lp = p; });
    location.replace(lp ? uProj(lc, lp) : uCat(lc));
    return;
  }
  var view = app.getAttribute('data-view') || 'home';
  if (view === 'proj') viewProject(app.getAttribute('data-cat'), app.getAttribute('data-proj'));
  else if (view === 'cat') viewCategory(app.getAttribute('data-cat'));
  else viewHome();
})();
