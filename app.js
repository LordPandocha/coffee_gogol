const intro = document.getElementById('site-intro');
if (document.documentElement.classList.contains('intro-pending') && intro) {
  intro.setAttribute('aria-hidden', 'false');
  const introLogo = intro.querySelector('.intro-logo');
  let introFinished = false;
  const finishIntro = () => {
    if (introFinished) return;
    introFinished = true;
    if (!document.documentElement.classList.contains('intro-pending')) return;
    document.documentElement.classList.remove('intro-pending');
    document.documentElement.classList.remove('intro-exiting');
    intro.setAttribute('aria-hidden', 'true');
    intro.remove();
  };
  const startExit = () => {
    document.documentElement.classList.add('intro-exiting');
    intro.classList.add('is-leaving');
    window.setTimeout(finishIntro, 760);
  };
  const flyLogoToHeader = () => {
    if (!document.documentElement.classList.contains('intro-pending') || !introLogo) return startExit();
    const headerLogo = document.querySelector('.header .brand-image');
    const headerImage = headerLogo?.querySelector('img');
    if (!headerLogo || !headerImage || !introLogo.animate) return startExit();

    const from = introLogo.getBoundingClientRect();
    const to = headerLogo.getBoundingClientRect();
    const flyer = introLogo.cloneNode(true);
    flyer.classList.add('intro-logo-flight');
    Object.assign(flyer.style, {
      position: 'fixed', left: `${from.left}px`, top: `${from.top}px`,
      width: `${from.width}px`, height: `${from.height}px`, margin: '0',
      opacity: '1', clipPath: 'none', animation: 'none', transform: 'none',
      filter: 'drop-shadow(0 0 32px #e9af6865) drop-shadow(0 0 75px #b7763453)',
      zIndex: '1002', pointerEvents: 'none',
    });
    intro.append(flyer);
    introLogo.style.opacity = '0';
    headerImage.style.opacity = '0';
    document.documentElement.classList.add('intro-exiting');

    const flight = flyer.animate([
      { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, transform: 'rotate(0deg)' },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, transform: 'rotate(360deg)' },
    ], { duration: 1320, easing: 'cubic-bezier(.22,.78,.2,1)', fill: 'forwards' });
    flight.finished.then(() => {
      headerImage.style.opacity = '';
      startExit();
    }).catch(startExit);
  };
  window.setTimeout(flyLogoToHeader, 5650);
} else if (intro) {
  intro.remove();
}
const toggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.navigation');
toggle?.addEventListener('click', () => {
  const isOpen = navigation.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
});
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  navigation.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Открыть меню');
}));
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
} else {
  document.querySelectorAll('.reveal').forEach(element => element.classList.add('is-visible'));
}
const menuItems = [
  { name: 'Эспрессо', category: 'coffee', caption: 'Коротко и насыщенно', tone: 'espresso', mark: 'Э' },
  { name: 'Капучино', category: 'coffee', caption: 'Мягкий кофейный ритм', tone: 'cappuccino', mark: 'К' },
  { name: 'Латте', category: 'coffee', caption: 'Когда хочется нежнее', tone: 'latte', mark: 'Л' },
  { name: 'Флэт уайт', category: 'coffee', caption: 'Кофе в главной роли', tone: 'flat', mark: 'Ф' },
  { name: 'Айс латте', category: 'other', caption: 'Прохлада с характером', tone: 'ice', mark: 'А' },
  { name: 'Какао', category: 'other', caption: 'Тёплый и уютный', tone: 'cocoa', mark: 'К' },
  { name: 'Чай', category: 'other', caption: 'Время замедлиться', tone: 'tea', mark: 'Ч' },
  { name: 'Круассан', category: 'food', caption: 'К кофе и разговору', tone: 'croissant', mark: 'К' },
  { name: 'Десерт', category: 'food', caption: 'Маленький повод остаться', tone: 'dessert', mark: 'Д' }
];
const grid = document.getElementById('dish-grid');
const search = document.getElementById('menu-search');
const empty = document.getElementById('menu-empty');
let category = 'all';
function renderMenu() {
  const query = search.value.trim().toLocaleLowerCase('ru');
  const visible = menuItems.filter(item => (category === 'all' || item.category === category) && (item.name.toLocaleLowerCase('ru').includes(query) || item.caption.toLocaleLowerCase('ru').includes(query)));
  grid.replaceChildren(...visible.map(item => {
    const card = document.createElement('button');
    card.className = 'dish-card';
    card.type = 'button';
    card.setAttribute('aria-label', 'Подробнее: ' + item.name);
    card.innerHTML = '<div class="dish-visual tone-' + item.tone + '"><span class="dish-mark" aria-hidden="true">' + item.mark + '</span><span class="dish-visual-label">ГОГОЛЬ / МЕНЮ</span></div><div class="dish-info"><span>' + (item.category === 'coffee' ? 'КОФЕ' : item.category === 'other' ? 'НАПИТКИ' : 'К КОФЕ') + '</span><h3>' + item.name + '</h3><p>' + item.caption + '</p></div>';
    card.addEventListener('click', () => {
      document.getElementById('dish-detail').innerHTML = '<div class="dish-visual tone-' + item.tone + '"><span class="dish-mark">' + item.mark + '</span></div><div class="dish-info"><h3>' + item.name + '</h3><p>' + item.caption + '</p><small>Позиция для примера · наличие и цену уточняй в Instagram</small></div>';
      document.getElementById('dish-dialog').showModal();
    });
    return card;
  }));
  empty.hidden = visible.length > 0;
}
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  document.querySelectorAll('.filter').forEach(filter => {
    const active = filter === button;
    filter.classList.toggle('active', active);
    filter.setAttribute('aria-pressed', String(active));
  });
  renderMenu();
}));
search.addEventListener('input', renderMenu);
renderMenu();
const dishDialog = document.getElementById('dish-dialog');
document.querySelector('.dish-close')?.addEventListener('click', () => dishDialog.close());
dishDialog?.addEventListener('click', event => { if (event.target === dishDialog) dishDialog.close(); });
