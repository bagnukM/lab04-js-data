/* =========================================================
   catalog.js — асинхронний каталог даних (Практична робота ПР4)
   Відповідальність: завантаження JSON через fetch(), рендеринг
   карток, пошук, фільтр, сортування, обране та деталі елемента.
   ========================================================= */

document.addEventListener('DOMContentLoaded', initCatalogPage);

const FAVORITES_KEY = 'catalogFavorites';
const PAGE_SIZE = 6;          // скільки карток показувати спочатку / за крок

// Стан сторінки каталогу
const state = {
  allItems: [],   // усі завантажені дані
  filtered: [],   // дані після пошуку/фільтра/сортування
  shown: PAGE_SIZE,
};

async function initCatalogPage() {
  const catalog = document.querySelector('[data-catalog]');
  if (!catalog) return; // на інших сторінках каталогу немає — виходимо

  try {
    showLoading(true);
    state.allItems = await loadItems();
    showLoading(false);
    initControls();
    initDetailsModal();
    applyFilters();
  } catch (error) {
    showLoading(false);
    showError(error.message);
  }
}

/* ---- 2. Асинхронне завантаження даних ---- */
async function loadItems() {
  const response = await fetch('../data/items.json');
  if (!response.ok) throw new Error('Не вдалося завантажити дані каталогу.');
  return response.json();
}

/* ---- 3. Стани інтерфейсу ---- */
function showLoading(isOn) {
  const el = document.getElementById('loadingState');
  if (el) el.hidden = !isOn;
}
function showError(msg) {
  const el = document.getElementById('errorState');
  const catalog = document.getElementById('catalog');
  if (el) { el.textContent = '⚠ ' + msg; el.hidden = false; }
  if (catalog) catalog.hidden = true;
}
function showEmpty(isOn) {
  const el = document.getElementById('emptyState');
  if (el) el.hidden = !isOn;
}

/* ---- 5–7. Пошук + фільтр + сортування (працюють разом) ---- */
function filterItems(items, query, category) {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesQuery =
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);
    const matchesCategory = category === 'all' || item.category === category;
    return matchesQuery && matchesCategory;
  });
}

function sortItems(items, sortBy) {
  const copy = [...items]; // не мутуємо вихідний масив
  switch (sortBy) {
    case 'title-asc':  copy.sort((a, b) => a.title.localeCompare(b.title)); break;
    case 'title-desc': copy.sort((a, b) => b.title.localeCompare(a.title)); break;
    case 'rating-desc': copy.sort((a, b) => b.rating - a.rating); break;
    case 'price-asc':  copy.sort((a, b) => a.price - b.price); break;
    default: break; // 'default' — без сортування
  }
  return copy;
}

// Збирає поточні значення контролів і перебудовує список
function applyFilters() {
  const query = document.getElementById('searchInput').value;
  const category = document.getElementById('categoryFilter').value;
  const sortBy = document.getElementById('sortSelect').value;
  const favOnly = document.getElementById('favOnly').checked;

  let result = filterItems(state.allItems, query, category);
  if (favOnly) {
    const favs = readFavorites();
    result = result.filter((item) => favs.includes(item.id));
  }
  result = sortItems(result, sortBy);

  state.filtered = result;
  state.shown = PAGE_SIZE; // після зміни фільтра показуємо першу порцію
  renderCatalog();
}

/* ---- 4 + 9. Рендеринг карток із пагінацією «Показати ще» ---- */
function renderCatalog() {
  const catalog = document.getElementById('catalog');
  catalog.hidden = false;
  catalog.innerHTML = '';

  const visible = state.filtered.slice(0, state.shown);
  showEmpty(state.filtered.length === 0);

  visible.forEach((item) => catalog.appendChild(createCard(item)));

  // Кнопка «Показати ще» — лише якщо лишилися ще елементи
  const loadMore = document.getElementById('loadMore');
  loadMore.hidden = state.shown >= state.filtered.length;
}

// Будуємо одну картку через createElement
function createCard(item) {
  const favs = readFavorites();
  const isFav = favs.includes(item.id);

  const card = document.createElement('article');
  card.className = 'service-card card catalog-card';

  const badge = item.featured ? '<span class="badge">★ Рекомендовано</span>' : '';
  card.innerHTML = `
    <div class="card-top">
      <span class="category-tag">${item.category}</span>
      ${badge}
    </div>
    <h3>${item.title}</h3>
    <p class="meta">${item.level} • ★ ${item.rating} • ${item.price ? item.price + ' грн' : 'Безкоштовно'}</p>
    <p class="desc">${item.description}</p>
    <div class="card-actions">
      <button class="details-btn" data-id="${item.id}">Детальніше</button>
      <button class="fav-btn ${isFav ? 'is-fav' : ''}" data-id="${item.id}" aria-label="В обране">
        ${isFav ? '★' : '☆'}
      </button>
    </div>
  `;

  // Кнопка деталей -> модальне вікно
  card.querySelector('.details-btn').addEventListener('click', () => openDetails(item));
  // Кнопка обраного
  card.querySelector('.fav-btn').addEventListener('click', () => toggleFavorite(item.id));

  return card;
}

/* ---- Контроли: пошук, фільтр, сортування, «лише обране», «показати ще» ---- */
function initControls() {
  document.getElementById('searchInput').addEventListener('input', applyFilters);
  document.getElementById('categoryFilter').addEventListener('change', applyFilters);
  document.getElementById('sortSelect').addEventListener('change', applyFilters);
  document.getElementById('favOnly').addEventListener('change', applyFilters);

  document.getElementById('loadMore').addEventListener('click', () => {
    state.shown += PAGE_SIZE;
    renderCatalog();
  });
}

/* ---- 8. Обране в localStorage ---- */
function readFavorites() {
  return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
}
function saveFavorites(ids) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
}
function toggleFavorite(id) {
  const favs = readFavorites();
  const index = favs.indexOf(id);
  if (index === -1) favs.push(id);
  else favs.splice(index, 1);
  saveFavorites(favs);
  applyFilters(); // перемальовуємо, щоб оновити стан зірочок / «лише обране»
}

/* ---- 10. Модальне вікно деталей ---- */
function initDetailsModal() {
  const modal = document.getElementById('detailsModal');
  if (!modal) return;
  modal.addEventListener('click', (event) => {
    if (event.target.hasAttribute('data-close')) modal.hidden = true;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') modal.hidden = true;
  });
}

function openDetails(item) {
  const modal = document.getElementById('detailsModal');
  const content = document.getElementById('detailsContent');
  if (!modal || !content) return;

  // Деталі формуються з вибраного об’єкта, а не зашиті в HTML
  content.innerHTML = `
    <h2>${item.title}</h2>
    <p class="meta">Категорія: ${item.category} • Рівень: ${item.level}</p>
    <p><strong>Рейтинг:</strong> ★ ${item.rating}</p>
    <p><strong>Вартість:</strong> ${item.price ? item.price + ' грн' : 'Безкоштовно'}</p>
    <p>${item.description}</p>
  `;
  modal.hidden = false;
}
