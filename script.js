const motionOff = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const categories = {
  arabe: { title: 'Árabe' }, nicho: { title: 'Nicho' }, disenador: { title: 'Diseñador' },
  frescos: { title: 'Frescos' }, florales: { title: 'Florales' }
};
const prices = { 30: 30000, 50: 42000, 100: 55000 };
const products = window.FRANCIE_PRODUCTS || [];
const WHATSAPP_NUMBER = '573213682774';
const familyTerms = {
  gourmand: ['dulce','vainilla','avainillado','caramelo','coco','frutal','afrutado','tropical','manzana','cereza','chicle','miel','dátil','café','cacao','chocolate','almendra','nuez','champán','vodka','sandía'],
  amaderado: ['amaderado','maderoso','madera','sándalo','cedro','oud','cuero'],
  floral: ['floral','rosa','rosas','violeta','violetta','jazmín','azahar'],
  citricos: ['cítrico','cítricos','bergamota','yuzu','neroli'],
  aromatico: ['aromático','herbal','hierbas','lavanda','musgo'],
  especiado: ['especiado','especias','canela','azafrán','pimienta'],
  acuatico: ['acuático','marino','sal'], ambarado: ['ámbar','ambarado','oriental','orientales','tabaco']
};
const familyLabels = { gourmand: 'dulce / gourmand', amaderado: 'amaderado', floral: 'floral', citricos: 'cítrico', aromatico: 'aromático', especiado: 'especiado', acuatico: 'acuático', ambarado: 'oriental / ambarado' };
const filters = { gender: '', type: '', category: '', family: '' };
const selectedSizes = new Map();
const cart = new Map();
let discoveryGender = "";
let toastTimer;
let pendingWhatsAppUrl = '';
const normalize = value => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const money = value => `$ ${Number(value).toLocaleString('es-CO')}`;

function matches(product) {
  if (filters.gender && product.gender !== filters.gender && !(filters.gender !== 'unisex' && product.gender === 'unisex')) return false;
  if (filters.type && product.type !== filters.type) return false;
  if (filters.category && !product.tags.includes(filters.category)) return false;
  if (filters.family) {
    const terms = familyTerms[filters.family] || [];
    const notes = (product.families || product.notes).map(note => normalize(note));
    if (!terms.some(term => notes.includes(normalize(term)))) return false;
  }
  return true;
}
function botanicalMark() {
  return '<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M12 120C55 88 46 43 91 9M31 103c-3-18-13-26-24-28 0 12 7 23 24 28Zm13-25c0-16 10-25 20-28 1 12-6 22-20 28Zm9-24c-2-14-10-20-19-22 0 10 6 18 19 22Zm10-18c1-14 11-21 20-22-1 11-7 18-20 22Z"/></svg>';
}
function addToCart(product, size = 50) {
  if (!product) return;
  const key = `${product.id}:${size}`;
  const current = cart.get(key);
  cart.set(key, { productId: product.id, size, quantity: (current?.quantity || 0) + 1 });
  renderCart();
  showToast(`${product.name} · ${size} ml añadido a la bolsa`);
}
function renderCart() {
  const count = [...cart.values()].reduce((sum, item) => sum + item.quantity, 0);
  const total = [...cart.values()].reduce((sum, item) => sum + prices[item.size] * item.quantity, 0);
  document.querySelector('.bag-count').textContent = count;
  document.getElementById('cart-total').textContent = money(total);
  const host = document.getElementById('cart-items');
  const entries = [...cart.entries()];
  document.getElementById('cart-summary').textContent = count ? `${count} ${count === 1 ? 'fragancia' : 'fragancias'} en tu bolsa.` : 'Tus fragancias, listas para acompañarte.';
  document.getElementById('cart-checkout').disabled = !count;
  host.innerHTML = entries.length ? entries.map(([key, item]) => {
    const product = products.find(entry => entry.id === item.productId);
    if (!product) return '';
    return `<article class="cart-item"><div class="cart-item-image">${product.photo ? `<img src="${product.photo.src}" alt="" loading="lazy">` : botanicalMark()}</div><div class="cart-item-copy"><span>${product.brand}</span><h3>${product.name}</h3><p>${item.size} ml · ${money(prices[item.size])}</p><div class="cart-quantity"><button type="button" data-cart-qty="-1" data-cart-key="${key}" aria-label="Quitar una unidad de ${product.name}">−</button><span>${item.quantity}</span><button type="button" data-cart-qty="1" data-cart-key="${key}" aria-label="Añadir una unidad de ${product.name}">+</button></div></div><strong class="cart-line-total">${money(prices[item.size] * item.quantity)}</strong><button class="cart-remove" type="button" data-cart-remove="${key}" aria-label="Eliminar ${product.name}">×</button></article>`;
  }).join('') : '<div class="cart-empty"><span>✳</span><h3>Tu bolsa está esperando.</h3><p>Explora la colección y guarda las fragancias que te llamen.</p></div>';
}
function productArtwork(product, className = '') {
  return product.photo
    ? `<img class="${className}" src="${product.photo.src}" alt="${product.photo.alt}" loading="lazy" decoding="async">`
    : `<span class="${className} product-artwork-placeholder">${botanicalMark()}</span>`;
}
function renderCatalog() {
  const visible = products.filter(matches);
  const grid = document.getElementById('fragancias');
  document.getElementById('result-count').textContent = visible.length;
  document.getElementById('empty-state').hidden = visible.length > 0;
  const contextParts = [];
  if (discoveryGender) contextParts.push(`PARA ${discoveryGender.toUpperCase()}`);
  if (filters.category) contextParts.push(categories[filters.category].title.toUpperCase());
  if (filters.type) contextParts.push(`TIPO ${categories[filters.type]?.title || filters.type.toUpperCase()}`);
  if (filters.family) contextParts.push(familyLabels[filters.family].toUpperCase());
  document.getElementById('catalog-context').textContent = contextParts.join(' · ') || 'COLECCIÓN COMPLETA';
  grid.innerHTML = visible.map((product, index) => {
    const size = selectedSizes.get(product.id) || 50;
    const photoText = product.photo ? '' : 'Fotografía oficial pendiente';
    const imageMarkup = product.photo
      ? `<img src="${product.photo.src}" alt="${product.photo.alt}" loading="lazy" decoding="async">`
      : botanicalMark();
    const genderLabel = product.gender === 'hombre' ? 'Masculino' : product.gender === 'mujer' ? 'Femenino' : 'Unisex';
    return `<article class="product-card" style="--i:${index}" id="product-${product.id}" data-product="${product.id}">
      <div class="product-photo" aria-label="${photoText || `Fotografía oficial de ${product.name}`} para ${product.name}">${imageMarkup}${photoText ? `<span class="photo-status">${photoText}</span>` : ''}</div>
      <div class="product-meta"><span>${product.brand}</span><span>${genderLabel} · ${product.categoryLabel}</span></div>
      <h3>${product.name}</h3><p class="product-notes">${product.families.join(' · ')}</p>
      <div class="size-picker" role="group" aria-label="Tamaños disponibles para ${product.name}">${[30,50,100].map(option => `<button class="size-option" type="button" data-size="${option}" aria-pressed="${option === size}">${option} ml</button>`).join('')}</div>
      <div class="product-purchase"><span class="product-price">${money(prices[size])}</span><button class="add-button" type="button" aria-label="Añadir ${product.name} de ${size} ml a la bolsa">＋</button></div>
    </article>`;
  }).join('');
  if (window.gsap && window.ScrollTrigger && !motionOff) {
    window.gsap.fromTo(grid.querySelectorAll('.product-card'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: .55, stagger: .045, ease: 'power2.out', clearProps: 'all' });
    window.ScrollTrigger.refresh();
  }
}
document.getElementById('fragancias').addEventListener('click', event => {
  const card = event.target.closest('[data-product]');
  if (!card) return;
  const product = products.find(item => item.id === card.dataset.product);
  const sizeButton = event.target.closest('.size-option');
  if (sizeButton) {
    const size = Number(sizeButton.dataset.size);
    selectedSizes.set(product.id, size);
    card.querySelectorAll('.size-option').forEach(button => button.setAttribute('aria-pressed', String(button === sizeButton)));
    card.querySelector('.product-price').textContent = money(prices[size]);
    card.querySelector('.add-button').setAttribute('aria-label', `Añadir ${product.name} de ${size} ml a la bolsa`);
    return;
  }
  if (event.target.closest('.add-button')) {
    addToCart(product, selectedSizes.get(product.id) || 50);
  }
});
document.getElementById('cart-open').addEventListener('click', () => document.getElementById('cart-dialog').showModal());
document.getElementById('cart-close').addEventListener('click', () => document.getElementById('cart-dialog').close());
document.getElementById('cart-items').addEventListener('click', event => {
  const remove = event.target.closest('[data-cart-remove]');
  if (remove) cart.delete(remove.dataset.cartRemove);
  const quantity = event.target.closest('[data-cart-qty]');
  if (quantity) {
    const key = quantity.dataset.cartKey;
    const item = cart.get(key);
    if (item) {
      item.quantity += Number(quantity.dataset.cartQty);
      if (item.quantity <= 0) cart.delete(key);
      else cart.set(key, item);
    }
  }
  renderCart();
});
document.getElementById('cart-checkout').addEventListener('click', () => {
  const lines = [...cart.values()].map(item => {
    const product = products.find(entry => entry.id === item.productId);
    return product ? `• ${item.quantity} × ${product.name} (${item.size} ml) — ${money(prices[item.size] * item.quantity)}` : '';
  }).filter(Boolean);
  if (!lines.length) return;
  const total = [...cart.values()].reduce((sum, item) => sum + prices[item.size] * item.quantity, 0);
  const message = `Hola, quiero hacer este pedido en FRANCIÉ:\n\n${lines.join('\n')}\n\nTotal estimado: ${money(total)}\n¿Me confirman disponibilidad y envío?`;
  const recipient = WHATSAPP_NUMBER.replace(/\D/g, '');
  pendingWhatsAppUrl = `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
  document.getElementById('cart-dialog').close();
  window.open(pendingWhatsAppUrl, '_blank', 'noopener,noreferrer');
  document.getElementById('order-success-total').textContent = money(total);
  document.getElementById('order-success-dialog').showModal();
});
document.getElementById('order-success-whatsapp').addEventListener('click', () => {
  if (pendingWhatsAppUrl) window.open(pendingWhatsAppUrl, '_blank', 'noopener,noreferrer');
});
document.querySelectorAll('[data-order-success-close]').forEach(button => button.addEventListener('click', () => document.getElementById('order-success-dialog').close()));
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

const questions = [
  { key: 'gender', title: '¿Para quién buscas una fragancia?', options: [['hombre','Masculino'],['mujer','Femenino'],['unisex','Unisex']] },
  { key: 'intention', title: '¿Qué quieres transmitir con tu fragancia?', options: [['elegancia','Elegancia'],['sensualidad','Sensualidad'],['poder','Poder'],['misterio','Misterio'],['frescura','Frescura'],['exclusividad','Exclusividad'],['romanticismo','Romanticismo']] },
  { key: 'avoid', title: '¿Qué aromas prefieres evitar?', options: [['dulces','Demasiado dulces'],['florales','Florales'],['fuertes','Fuertes'],['ahumados','Ahumados'],['especiados','Especiados'],['ninguno','Ninguno']] },
  { key: 'occasion', title: '¿Para qué ocasión la imaginas?', options: [['diario','Día a día'],['trabajo','Trabajo'],['noche','Noche'],['especial','Una ocasión especial']] },
  { key: 'intensity', title: '¿Qué intensidad prefieres?', options: [['suave','Suave'],['media','Media'],['intensa','Intensa']] },
  { key: 'budget', title: '¿Qué tamaño y precio prefieres?', options: [['30000','30 ml · $30.000'],['42000','50 ml · $42.000'],['55000','100 ml · $55.000']] }
];
const answers = {};
let finderIndex = 0;
let finderComplete = false;
const questionHost = document.getElementById('finder-question');
function renderFinder() {
  const dialog = document.getElementById('finder-dialog');
  dialog.classList.toggle('is-complete', finderComplete);
  dialog.setAttribute('aria-label', finderComplete ? 'Perfumes recomendados' : 'Tu esencia, tu historia');
  const progressLabel = document.getElementById('finder-step-label');
  const progress = document.getElementById('finder-progress-fill');
  const back = document.getElementById('finder-back');
  if (finderComplete) {
    progressLabel.textContent = 'TU SELECCIÓN'; progress.style.width = '100%'; back.disabled = false;
    questionHost.innerHTML = renderRecommendations();
    dialog.scrollTop = 0;
    return;
  }
  const question = questions[finderIndex];
  progressLabel.textContent = `PASO 0${finderIndex + 1} / 06`;
  progress.style.width = `${((finderIndex + 1) / questions.length) * 100}%`;
  back.disabled = finderIndex === 0;
  questionHost.innerHTML = `<div class="finder-question"><h3>${question.title}</h3><div class="finder-options">${question.options.map(([value,label]) => `<button type="button" data-answer="${value}" aria-pressed="${answers[question.key] === value}">${label}</button>`).join('')}</div></div>`;
  dialog.scrollTop = 0;
}
questionHost.addEventListener('click', event => {
  const button = event.target.closest('[data-answer]');
  if (!button || finderComplete) return;
  answers[questions[finderIndex].key] = button.dataset.answer;
  if (finderIndex === questions.length - 1) finderComplete = true;
  else finderIndex += 1;
  renderFinder();
});
function beginFinder(reset = true) {
  if (reset) {
    Object.keys(answers).forEach(key => delete answers[key]);
    finderIndex = 0;
    finderComplete = false;
    renderFinder();
  }
  document.getElementById('finder-dialog').showModal();
}
document.getElementById('start-discovery').addEventListener('click', () => beginFinder());
document.querySelector('.main-nav a[href="#finder"]')?.addEventListener('click', event => { event.preventDefault(); beginFinder(); });
document.getElementById('finder-back').addEventListener('click', () => {
  if (finderComplete) { finderComplete = false; finderIndex = questions.length - 1; }
  else if (finderIndex > 0) finderIndex -= 1;
  renderFinder();
});
function renderRecommendations() {
  const intentionProfiles = {
    elegancia: { families: ['amaderado','aromatico'] },
    sensualidad: { families: ['ambarado','gourmand'] },
    poder: { families: ['amaderado','especiado'] },
    misterio: { families: ['ambarado','especiado'] },
    frescura: { families: ['citricos','acuatico'], tags: ['frescos'] },
    exclusividad: { categories: ['nicho'] },
    romanticismo: { families: ['floral'], tags: ['florales'] }
  };
  const avoidProfiles = {
    dulces: { families: ['dulce','vainilla','avainillado','caramelo','miel','cacao','café','chocolate','coco'] },
    florales: { families: familyTerms.floral },
    fuertes: { families: ['oud','cuero','tabaco','ámbar','ambarado','oriental','especiado'] },
    ahumados: { families: ['ahumado','humo','incienso','tabaco'] },
    especiados: { families: familyTerms.especiado }
  };
  const profile = intentionProfiles[answers.intention] || {};
  const wantedTerms = (profile.families || []).flatMap(key => familyTerms[key] || []).map(normalize);
  const avoidTerms = (avoidProfiles[answers.avoid]?.families || []).map(normalize);
  const maxBudget = Number(answers.budget || 800000);
  discoveryGender = answers.gender || '';
  filters.category = '';
  filters.family = '';
  filters.gender = answers.gender || '';
  filters.type = '';
  renderCatalog();
  const affordable = products.map(product => {
    const size = [30, 50, 100].filter(option => prices[option] <= maxBudget).at(-1);
    const families = (product.families || product.notes || []).map(normalize);
    const matchingNotes = (product.families || product.notes || []).filter(note => wantedTerms.includes(normalize(note)));
    const avoided = avoidTerms.some(term => families.includes(term));
    const tagScore = (profile.tags || []).filter(tag => product.tags.includes(tag)).length;
    const categoryScore = (profile.categories || []).includes(product.category) ? 2 : 0;
    return { product, size, matchingNotes, score: matchingNotes.length + tagScore + categoryScore, avoided };
  }).filter(item => item.size && matches(item.product) && !item.avoided).sort((a,b) => b.score - a.score).slice(0,3);
  const cards = affordable.map(({product,size,matchingNotes}, index) => `<article class="recommendation cinematic-card" style="--card-index:${index};--card-delay:${index * .28}s">
    <div class="cinematic-visual">${productArtwork(product, 'cinematic-product-image')}<span class="cinematic-number">0${index + 1}</span><i class="cinematic-spark" aria-hidden="true"></i></div>
    <div class="cinematic-copy"><span class="kicker">${product.categoryLabel.toUpperCase()}</span><h3>${product.name}</h3><p>${matchingNotes.length ? `Notas destacadas: ${matchingNotes.join(' · ')}` : `Notas: ${product.notes.join(' · ')}`}</p><div class="cinematic-price"><span>${size} ml</span><strong>${money(prices[size])}</strong></div><div class="cinematic-actions"><button type="button" data-recommendation-action="catalog" data-product-id="${product.id}">Ver perfume <span>↗</span></button><button type="button" data-recommendation-action="details" data-product-id="${product.id}" data-recommendation-size="${size}" data-matching-notes="${encodeURIComponent(matchingNotes.join(' · '))}">Ver detalle</button></div></div>
  </article>`).join('');
  return `<div class="recommendation-heading"><span class="kicker">FRANCIÉ · TU PERFIL OLFATIVO</span><h3>Una selección<br><em>para ti.</em></h3><p>${affordable.length ? `${affordable.length} fragancias elegidas para acompañar tu búsqueda.` : 'No encontramos coincidencias exactas. Puedes volver y probar otra combinación.'}</p></div><div class="cinematic-results" aria-label="Perfumes recomendados">${cards || '<p class="cinematic-empty">Regresa a tus respuestas para descubrir otras fragancias.</p>'}</div>`;
}
let detailProductId = '';
function showProductDetails(productId, matchingNotes = null) {
  const product = products.find(item => item.id === productId);
  if (!product) return;
  detailProductId = productId;
  const dialog = document.getElementById('product-detail-dialog');
  dialog.setAttribute('aria-label', `Detalles de ${product.name}`);
  const genderLabel = { hombre: 'Masculino', mujer: 'Femenino', unisex: 'Unisex' }[product.gender] || '';
  const familyLabelsForProduct = (product.families || []).slice(0, 3);
  document.getElementById('product-detail-category').textContent = [genderLabel, product.categoryLabel, ...familyLabelsForProduct].filter(Boolean).join(' · ');
  document.getElementById('product-detail-title').textContent = product.name;
  const brand = document.getElementById('product-detail-brand');
  brand.textContent = product.brand && product.brand !== 'No especificada' ? product.brand : '';
  brand.hidden = !brand.textContent;
  document.getElementById('product-detail-notes').textContent = `Notas: ${product.notes.join(' · ')}`;
  const personalPanel = document.getElementById('product-detail-personal');
  personalPanel.hidden = matchingNotes === null;
  if (matchingNotes !== null) {
    const notes = matchingNotes ? decodeURIComponent(matchingNotes).split(' · ').filter(Boolean) : [];
    document.getElementById('product-detail-match').textContent = notes.length
      ? `Sus notas registradas coinciden con tu búsqueda: ${notes.join(' · ')}.`
      : 'Esta fragancia quedó entre tus recomendaciones por el perfil, el género y el presupuesto que elegiste.';
    const profileLabels = ['intention', 'avoid', 'occasion', 'intensity', 'budget'].map(key => {
      const question = questions.find(item => item.key === key);
      return question?.options.find(([value]) => value === answers[key])?.[1];
    }).filter(Boolean);
    document.getElementById('product-detail-profile').textContent = profileLabels.join(' · ');
  }
  document.getElementById('product-detail-visual').innerHTML = productArtwork(product, 'detail-product-image');
  const currentSize = selectedSizes.get(productId) || 50;
  document.getElementById('detail-sizes').innerHTML = [30, 50, 100].map(size => `<button type="button" data-detail-size="${size}" aria-pressed="${currentSize === size}">${size} ml</button>`).join('');
  document.getElementById('product-detail-price').textContent = money(prices[currentSize]);
  dialog.showModal();
}
document.getElementById('product-detail-add').addEventListener('click', () => {
  const product = products.find(item => item.id === detailProductId);
  const size = selectedSizes.get(detailProductId) || 50;
  addToCart(product, size);
});
function openCatalogProduct(productId) {
  const product = products.find(item => item.id === productId);
  if (!product) return;
  filters.category = '';
  filters.family = '';
  filters.gender = '';
  filters.type = product.category;
  renderCatalog();
  const detailDialog = document.getElementById('product-detail-dialog');
  const finderDialog = document.getElementById('finder-dialog');
  if (detailDialog.open) detailDialog.close();
  if (finderDialog.open) finderDialog.close();
  window.setTimeout(() => document.getElementById(`product-${productId}`)?.scrollIntoView({ behavior: motionOff ? 'auto' : 'smooth', block: 'center' }), 140);
}
questionHost.addEventListener('click', event => {
  const button = event.target.closest('[data-recommendation-action]');
  if (!button) return;
  if (button.dataset.recommendationAction === 'details') {
    selectedSizes.set(button.dataset.productId, Number(button.dataset.recommendationSize));
    showProductDetails(button.dataset.productId, button.dataset.matchingNotes || '');
  }
  else openCatalogProduct(button.dataset.productId);
});
document.getElementById('finder-close').addEventListener('click', () => document.getElementById('finder-dialog').close());
document.getElementById('product-detail-close').addEventListener('click', () => document.getElementById('product-detail-dialog').close());
document.getElementById('detail-sizes').addEventListener('click', event => {
  const button = event.target.closest('[data-detail-size]');
  if (!button || !detailProductId) return;
  const size = Number(button.dataset.detailSize);
  selectedSizes.set(detailProductId, size);
  document.querySelectorAll('#detail-sizes [data-detail-size]').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
  document.getElementById('product-detail-price').textContent = money(prices[size]);
});
document.getElementById('product-detail-catalog').addEventListener('click', () => openCatalogProduct(detailProductId));
renderFinder();
renderCatalog();
renderCart();

const dailyHeroProducts = products.filter(product => product.photo?.src);
let heroFeaturedProduct = null;
function localDayIndex(date, count) {
  if (!count) return 0;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return ((day % count) + count) % count;
}
function updateDailyHero() {
  if (!dailyHeroProducts.length) return;
  const today = new Date();
  const dayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const nextProduct = dailyHeroProducts[localDayIndex(today, dailyHeroProducts.length)];
  const changed = heroFeaturedProduct !== null && heroFeaturedProduct.id !== nextProduct.id;
  heroFeaturedProduct = nextProduct;
  const heroImage = document.getElementById('hero-perfume-image');
  const heroButton = document.getElementById('hero-product-open');
  heroImage.alt = `${nextProduct.name} de ${nextProduct.brand}`;
  heroButton.dataset.featuredDay = dayKey;
  document.getElementById('hero-perfume-name').textContent = nextProduct.name;
  document.getElementById('hero-perfume-brand').textContent = nextProduct.brand;
  heroButton.setAttribute('aria-label', `Ver ${nextProduct.name} de ${nextProduct.brand}`);
  if (heroImage.getAttribute('src') !== nextProduct.photo.src) {
    heroImage.onload = () => {
      if (!changed || motionOff) return;
      heroImage.classList.remove('daily-arrival');
      void heroImage.offsetWidth;
      heroImage.classList.add('daily-arrival');
    };
    heroImage.src = nextProduct.photo.src;
  }
}
if (dailyHeroProducts.length) {
  updateDailyHero();
  document.getElementById('hero-product-open').addEventListener('click', () => showProductDetails(heroFeaturedProduct.id));
  const refreshWhenDateChanges = () => {
    updateDailyHero();
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    window.setTimeout(refreshWhenDateChanges, Math.max(1000, midnight.getTime() - now.getTime()));
  };
  refreshWhenDateChanges();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateDailyHero(); });
  window.addEventListener('focus', updateDailyHero);
  const heroProduct = document.getElementById('hero-product');
  heroProduct.addEventListener('pointermove', event => {
    if (motionOff || event.pointerType === 'touch') return;
    const bounds = heroProduct.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    heroProduct.style.setProperty('--tilt-x', `${-y * 7}deg`);
    heroProduct.style.setProperty('--tilt-y', `${x * 9}deg`);
  });
  heroProduct.addEventListener('pointerleave', () => {
    heroProduct.style.setProperty('--tilt-x', '0deg');
    heroProduct.style.setProperty('--tilt-y', '0deg');
  });
}

function setStoryProduct(index, animate = true) {
  const featured = products[index];
  if (!featured) return;
  const image = document.getElementById('story-perfume-image');
  image.src = featured.photo?.src || '';
  image.alt = featured.photo?.alt || `${featured.name} de ${featured.brand}`;
  document.getElementById('story-product-name').textContent = featured.name;
  if (animate && !motionOff && window.gsap) {
    window.gsap.fromTo(image, { autoAlpha: 0, y: 18, scale: .94, rotate: -2 }, { autoAlpha: 1, y: 0, scale: 1, rotate: 0, duration: .7, ease: 'power2.out', clearProps: 'transform' });
  }
}
const storyObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    document.querySelectorAll('.story-step').forEach(step => step.classList.toggle('is-current', step === entry.target));
    setStoryProduct(Number(entry.target.dataset.story));
  });
}, { threshold: .55 }) : null;
document.querySelectorAll('.story-step').forEach(step => storyObserver?.observe(step));
setStoryProduct(0, false);

function setupMotion() {
  if (motionOff) return;
  document.documentElement.classList.add('js-ready');
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.from('.hero-copy .mask-line > span', { yPercent: 115, duration: 1.05, stagger: .13, ease: 'power3.out', delay: .15 });
    gsap.from('.hero-product', { autoAlpha: 0, scale: .9, y: 24, duration: 1.25, ease: 'power2.out', delay: .25 });
    gsap.fromTo('.hero-perfume-image', { autoAlpha: 0, y: 42, scale: .86, rotate: -5 }, { autoAlpha: 1, y: 0, scale: 1, rotate: 0, duration: 1.35, ease: 'power3.out', delay: .35 });
    gsap.from('.hero-orbit', { scale: .75, autoAlpha: 0, duration: 1.6, stagger: .15, ease: 'power2.out', delay: .35 });
    gsap.utils.toArray('.reveal').forEach(element => gsap.fromTo(element, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: .8, ease: 'power2.out', scrollTrigger: { trigger: element, start: 'top 86%', once: true } }));
    gsap.to('.botanical-one', { yPercent: -24, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .7 } });
    gsap.to('.hero-perfume-image', { yPercent: -9, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .8 } });
    gsap.to('.story-photo-placeholder', { scale: 1.12, ease: 'none', scrollTrigger: { trigger: '.story-layout', start: 'top bottom', end: 'bottom top', scrub: .7 } });
    
  } else {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), { threshold: .12 });
    document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
  }
}
setupMotion();








