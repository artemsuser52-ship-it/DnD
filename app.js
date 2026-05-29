// ==================== STATE & GLOBALS ====================

let currentUser = null;
let currentMode = 'edit'; // 'edit' or 'play'
let currentTheme = 'default';
let diceHistory = [];

let state = {
  charName: '',
  playerName: '',
  race: '',
  class: '',
  level: 1,
  background: '',
  alignment: 'Истинно нейтральный',
  age: '',
  height: '',
  weight: '',
  eyeColor: '',
  hairColor: '',
  skinColor: '',
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  skillProficiencies: {},
  ac: 10,
  initiative: 0,
  speed: 30,
  maxHp: 10,
  currentHp: 10,
  tempHp: 0,
  hitDice: 'd10',
  hitDiceTotal: 1,
  hitDiceUsed: 0,
  gold: 0,
  platinum: 0,
  silver: 0,
  copper: 0,
  inventory: [],
  spells: [],
  spellcastingAbility: 'int',
  personalityTraits: '',
  ideals: '',
  bonds: '',
  flaws: '',
  additionalNotes: ''
};

// ==================== UTILITY FUNCTIONS ====================

const getMod = (score) => Math.floor((score - 10) / 2);
const getProfBonus = (level) => Math.floor((level - 1) / 4) + 2;
const formatBonus = (num) => (num >= 0 ? '+' : '') + num;

function rollDice(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

function showNotification(message, type = 'info') {
  // Simple alert for now, can be upgraded to custom notifications
  alert(message);
}

// ==================== AUTH SYSTEM ====================

function initAuth() {
  const authTabs = document.querySelectorAll('[data-auth-tab]');
  const authForms = document.querySelectorAll('.auth-form');

  authTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.authTab;
      authTabs.forEach(t => t.classList.remove('active'));
      authForms.forEach(f => f.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(target === 'login' ? 'loginForm' : 'registerForm').classList.add('active');
    });
  });

  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
}

function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  const users = JSON.parse(localStorage.getItem('dnd_users') || '{}');
  
  if (users[username] && users[username].password === password) {
    currentUser = username;
    showApp();
    loadCharacter();
    loadTheme();
    showNotification(`✅ Добро пожаловать, ${username}!`);
  } else {
    showNotification('❌ Неверное имя пользователя или пароль!');
  }
}

function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('regUsername').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const passwordConfirm = document.getElementById('regPasswordConfirm').value;

  if (password !== passwordConfirm) {
    showNotification('❌ Пароли не совпадают!');
    return;
  }

  const users = JSON.parse(localStorage.getItem('dnd_users') || '{}');
  
  if (users[username]) {
    showNotification('❌ Пользователь с таким именем уже существует!');
    return;
  }

  users[username] = { password, email, createdAt: new Date().toISOString() };
  localStorage.setItem('dnd_users', JSON.stringify(users));

  showNotification('✅ Регистрация успешна! Теперь войдите в систему.');
  document.querySelector('[data-auth-tab="login"]').click();
  document.getElementById('loginUsername').value = username;
}

function handleLogout() {
  if (confirm('🚪 Вы уверены, что хотите выйти?')) {
    currentUser = null;
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('appContainer').classList.remove('active');
    
    document.getElementById('loginForm').reset();
    document.getElementById('registerForm').reset();
  }
}

function showApp() {
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('appContainer').classList.add('active');
  document.getElementById('currentUser').textContent = currentUser;
}

// ==================== MODE SWITCHING ====================

function initModeSwitch() {
  const modeBtns = document.querySelectorAll('.mode-btn');

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      switchMode(mode);
    });
  });
}

function switchMode(mode) {
  currentMode = mode;
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  modeBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // Update navigation tabs visibility
  const navTabs = document.getElementById('navTabs');
  navTabs.className = `nav-tabs show-${mode}`;

  // Disable/enable inputs based on mode
  const editInputs = document.querySelectorAll(
    '#page-info input, #page-info select, ' +
    '#page-abilities input, ' +
    '#page-skills input, ' +
    '#page-combat-edit input, #page-combat-edit select, ' +
    '#page-inventory input, ' +
    '#page-spells-edit input, #page-spells-edit select, ' +
    '#page-notes textarea'
  );
  
  editInputs.forEach(input => {
    input.disabled = (mode === 'play');
  });

  // Switch to appropriate first page
  if (mode === 'edit') {
    switchPage('info');
  } else {
    switchPage('dashboard');
    updatePlayMode();
  }
}

function updatePlayMode() {
  // Update dashboard
  document.getElementById('dashLevel').textContent = state.level;
  document.getElementById('dashAC').textContent = state.ac;
  document.getElementById('dashInitiative').textContent = formatBonus(getMod(state.abilities.dex));
  document.getElementById('dashSpeed').textContent = state.speed;
  document.getElementById('dashProf').textContent = formatBonus(getProfBonus(state.level));

  // Update combat page
  updateHpBar();
  document.getElementById('combatAC').textContent = state.ac;
  document.getElementById('combatInitiative').textContent = formatBonus(getMod(state.abilities.dex));
  document.getElementById('combatSpeed').textContent = state.speed;
  document.getElementById('combatTempHp').textContent = state.tempHp;
  
  const hitDiceAvailable = state.hitDiceTotal - state.hitDiceUsed;
  document.getElementById('hitDiceAvailable').textContent = hitDiceAvailable;
  document.getElementById('hitDiceType').textContent = state.hitDice;

  // Update inventory display (play mode)
  const inventoryListPlay = document.getElementById('inventoryListPlay');
  inventoryListPlay.innerHTML = '';
  state.inventory.forEach(item => {
    const li = document.createElement('li');
    li.innerHTML = `<span><i class="fa-solid fa-box"></i> ${item.name} <strong>×${item.qty}</strong></span>`;
    inventoryListPlay.appendChild(li);
  });

  // Update spells display (play mode)
  const spellsListPlay = document.getElementById('spellsListPlay');
  spellsListPlay.innerHTML = '';
  state.spells.forEach(spell => {
    const li = document.createElement('li');
    li.innerHTML = `<span><i class="fa-solid fa-wand-magic-sparkles"></i> <strong>${spell.name}</strong> <em>(${spell.level})</em></span>`;
    spellsListPlay.appendChild(li);
  });
}

// ==================== HP MANAGEMENT ====================

function updateHpBar() {
  const current = state.currentHp;
  const max = state.maxHp;
  const percent = Math.max(0, Math.min(100, (current / max) * 100));
  
  document.getElementById('hpDisplay').textContent = `${current} / ${max}`;
  document.getElementById('hpBarFill').style.width = percent + '%';
  document.getElementById('hpBarFill').textContent = Math.round(percent) + '%';
  
  // Change color based on HP percentage
  const hpBar = document.getElementById('hpBarFill');
  if (percent > 50) {
    hpBar.style.background = 'linear-gradient(90deg, #28a745, #20c997)';
  } else if (percent > 25) {
    hpBar.style.background = 'linear-gradient(90deg, #ffc107, #fd7e14)';
  } else {
    hpBar.style.background = 'linear-gradient(90deg, #dc3545, #c82333)';
  }
}

function initCombatControls() {
  document.getElementById('healBtn').addEventListener('click', () => {
    const amount = parseInt(document.getElementById('hpChangeInput').value) || 0;
    if (amount > 0) {
      state.currentHp = Math.min(state.maxHp, state.currentHp + amount);
      updateHpBar();
      updateAll();
      document.getElementById('hpChangeInput').value = '';
      showNotification(`💚 Восстановлено ${amount} ОЗ`);
    }
  });

  document.getElementById('damageBtn').addEventListener('click', () => {
    const amount = parseInt(document.getElementById('hpChangeInput').value) || 0;
    if (amount > 0) {
      // First reduce temp HP
      if (state.tempHp > 0) {
        if (amount <= state.tempHp) {
          state.tempHp -= amount;
          showNotification(`🛡️ Поглощено ${amount} урона временными ОЗ`);
        } else {
          const remaining = amount - state.tempHp;
          state.tempHp = 0;
          state.currentHp = Math.max(0, state.currentHp - remaining);
          showNotification(`🛡️ Временные ОЗ исчерпаны, получено ${remaining} урона`);
        }
      } else {
        state.currentHp = Math.max(0, state.currentHp - amount);
        showNotification(`💔 Получено ${amount} урона`);
      }
      updateHpBar();
      updateAll();
      document.getElementById('hpChangeInput').value = '';
    }
  });

  document.getElementById('tempHpBtn').addEventListener('click', () => {
    const amount = parseInt(document.getElementById('hpChangeInput').value) || 0;
    if (amount > 0) {
      state.tempHp = Math.max(state.tempHp, amount); // Temp HP doesn't stack
      updateAll();
      document.getElementById('hpChangeInput').value = '';
      showNotification(`🛡️ Получено ${amount} временных ОЗ`);
    }
  });

  document.getElementById('useHitDiceBtn').addEventListener('click', () => {
    const available = state.hitDiceTotal - state.hitDiceUsed;
    if (available > 0) {
      const diceType = parseInt(state.hitDice.substring(1));
      const roll = rollDice(diceType);
      const conMod = getMod(state.abilities.con);
      const healing = Math.max(1, roll + conMod);
      
      state.currentHp = Math.min(state.maxHp, state.currentHp + healing);
      state.hitDiceUsed++;
      
      showNotification(`🎲 Бросок кости хитов!\nВыпало: ${roll} + ${conMod} (Тел) = ${healing} ОЗ восстановлено`);
      updateHpBar();
      updateAll();
      updatePlayMode();
    } else {
      showNotification('❌ У вас не осталось костей хитов!');
    }
  });
}

// ==================== NAVIGATION ====================

function initNavigation() {
  const tabs = document.querySelectorAll('.nav-tab');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetPage = tab.dataset.page;
      switchPage(targetPage);
    });
  });
}

function switchPage(pageId) {
  const tabs = document.querySelectorAll('.nav-tab');
  const pages = document.querySelectorAll('.page');
  
  tabs.forEach(t => t.classList.remove('active'));
  pages.forEach(p => p.classList.remove('active'));
  
  const targetTab = document.querySelector(`.nav-tab[data-page="${pageId}"]`);
  const targetPage = document.getElementById(`page-${pageId}`);
  
  if (targetTab) targetTab.classList.add('active');
  if (targetPage) targetPage.classList.add('active');

  // Update shop gold display when opening shop
  if (pageId === 'shop') {
    document.getElementById('shopGoldDisplay').textContent = state.gold;
  }
}

// ==================== RENDER FUNCTIONS ====================

function renderAbilities() {
  const container = document.getElementById('abilitiesContainer');
  container.innerHTML = '';

  Object.keys(ABILITIES).forEach(key => {
    const score = state.abilities[key];
    const mod = getMod(score);
    
    const card = document.createElement('div');
    card.className = 'ability-card';
    card.innerHTML = `
      <div class="ability-name">${ABILITIES[key]}</div>
      <input type="number" class="ability-input" data-ability="${key}" value="${score}" min="1" max="30">
      <div class="ability-modifier">${formatBonus(mod)}</div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll('.ability-input').forEach(input => {
    input.addEventListener('change', (e) => {
      const ability = e.target.dataset.ability;
      let value = parseInt(e.target.value) || 10;
      value = Math.max(1, Math.min(30, value));
      state.abilities[ability] = value;
      e.target.value = value;
      updateAll();
    });
  });
}

function renderSkills() {
  const container = document.getElementById('skillsContainer');
  container.innerHTML = '';
  const pb = getProfBonus(state.level);

  SKILLS.forEach(skill => {
    const abilityMod = getMod(state.abilities[skill.ability]);
    const isProficient = state.skillProficiencies[skill.name] || false;
    const bonus = abilityMod + (isProficient ? pb : 0);

    const item = document.createElement('div');
    item.className = 'skill-item';
    item.innerHTML = `
      <input type="checkbox" class="skill-checkbox" data-skill="${skill.name}" ${isProficient ? 'checked' : ''}>
      <span class="skill-name">${skill.name}</span>
      <span class="skill-bonus">${formatBonus(bonus)}</span>
    `;
    container.appendChild(item);
  });

  container.querySelectorAll('.skill-checkbox').forEach(cb => {
    cb.addEventListener('change', (e) => {
      state.skillProficiencies[e.target.dataset.skill] = e.target.checked;
      renderSkills();
    });
  });
}

function renderInventory() {
  const list = document.getElementById('inventoryList');
  list.innerHTML = '';

  state.inventory.forEach((item, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span><i class="fa-solid fa-box"></i> ${item.name} <strong>×${item.qty}</strong></span>
      <button class="btn btn-danger btn-sm" data-remove="${index}">
        <i class="fa-solid fa-trash"></i>
      </button>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(e.target.closest('button').dataset.remove);
      state.inventory.splice(index, 1);
      renderInventory();
    });
  });
}

function renderSpells() {
  const list = document.getElementById('spellsList');
  list.innerHTML = '';

  state.spells.forEach((spell, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span><i class="fa-solid fa-wand-magic-sparkles"></i> <strong>${spell.name}</strong> <em>(${spell.level})</em></span>
      <button class="btn btn-danger btn-sm" data-remove="${index}">
        <i class="fa-solid fa-trash"></i>
      </button>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(e.target.closest('button').dataset.remove);
      state.spells.splice(index, 1);
      renderSpells();
    });
  });
}

function updateDerived() {
  const pb = getProfBonus(state.level);
  document.getElementById('profBonus').value = formatBonus(pb);

  const dexMod = getMod(state.abilities.dex);
  document.getElementById('initiative').textContent = formatBonus(dexMod);

  const spellAbility = state.spellcastingAbility;
  const spellMod = getMod(state.abilities[spellAbility]);
  const spellSaveDC = 8 + pb + spellMod;
  const spellAttack = pb + spellMod;
  
  document.getElementById('spellSaveDC').textContent = spellSaveDC;
  document.getElementById('spellAttackBonus').textContent = formatBonus(spellAttack);

  const charName = state.charName || 'Новый персонаж';
  document.getElementById('charNameDisplay').innerHTML = `<i class="fa-solid fa-user-shield"></i> ${charName}`;

  // Update currency displays
  document.getElementById('displayPlatinum').textContent = state.platinum;
  document.getElementById('displayGold').textContent = state.gold;
  document.getElementById('displaySilver').textContent = state.silver;
  document.getElementById('displayCopper').textContent = state.copper;
}

function updateAll() {
  renderAbilities();
  renderSkills();
  renderInventory();
  renderSpells();
  updateDerived();
  
  if (currentMode === 'play') {
    updatePlayMode();
  }
}

// ==================== SHOP ====================

function initShop() {
  const container = document.getElementById('shopItems');
  const categoryBtns = document.querySelectorAll('.category-btn');
  
  let currentCategory = 'all';

  function renderShop() {
    container.innerHTML = '';
    
    const filteredItems = ITEMS_CATALOG.filter(item => {
      if (currentCategory === 'all') return true;
      return item.category === currentCategory;
    });

    filteredItems.forEach(item => {
      const card = document.createElement('div');
      card.className = 'catalog-item';
      
      const rarityClass = `rarity-${item.rarity}`;
      
      card.innerHTML = `
        <div class="catalog-item-header">
          <div class="catalog-item-title">
            <i class="fa-solid fa-${getCategoryIcon(item.category)}"></i> ${item.name}
          </div>
          <div class="catalog-item-badge">${getCategoryName(item.category)}</div>
        </div>
        <div class="catalog-item-rarity ${rarityClass}">${getRarityName(item.rarity)}</div>
        <div class="catalog-item-desc">${item.description}</div>
        <div class="catalog-item-stats"><strong>${item.stats}</strong></div>
        ${item.properties ? `<div class="tags">${item.properties.map(p => `<span class="tag tag-property">${p}</span>`).join('')}</div>` : ''}
        <div class="catalog-item-price">
          <i class="fa-solid fa-coins"></i> ${item.price} зм
        </div>
        <div class="catalog-item-actions">
          <button class="btn btn-success btn-sm" data-buy='${JSON.stringify(item)}'>
            <i class="fa-solid fa-cart-shopping"></i> Купить
          </button>
        </div>
      `;
      container.appendChild(card);
    });

    container.querySelectorAll('[data-buy]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = JSON.parse(e.target.closest('button').dataset.buy);
        buyItem(item);
      });
    });
  }

  categoryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      currentCategory = btn.dataset.category;
      categoryBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderShop();
    });
  });

  renderShop();
}

function getCategoryIcon(category) {
  const icons = {
    weapons: 'sword',
    armor: 'shield-halved',
    potions: 'flask',
    'magic-items': 'wand-sparkles',
    tools: 'wrench',
    misc: 'box'
  };
  return icons[category] || 'box';
}

function getCategoryName(category) {
  const names = {
    weapons: 'Оружие',
    armor: 'Доспехи',
    potions: 'Зелье',
    'magic-items': 'Магический',
    tools: 'Инструмент',
    misc: 'Разное'
  };
  return names[category] || category;
}

function getRarityName(rarity) {
  const names = {
    common: 'Обычный',
    uncommon: 'Необычный',
    rare: 'Редкий',
    'very-rare': 'Очень редкий',
    legendary: 'Легендарный'
  };
  return names[rarity] || rarity;
}

function buyItem(item) {
  if (state.gold >= item.price) {
    state.gold -= item.price;
    
    const existing = state.inventory.find(i => i.name === item.name);
    if (existing) {
      existing.qty += 1;
    } else {
      state.inventory.push({ name: item.name, qty: 1 });
    }
    
    renderInventory();
    updateDerived();
    document.getElementById('shopGoldDisplay').textContent = state.gold;
    document.getElementById('gold').value = state.gold;
    
    showNotification(`✅ Вы купили: ${item.name} за ${item.price} зм`);
  } else {
    showNotification(`❌ Недостаточно золота! Нужно: ${item.price} зм, у вас: ${state.gold} зм`);
  }
}

// ==================== ITEM CATALOG ====================

function initItemCatalog() {
  const container = document.getElementById('itemCatalogContainer');
  const categoryFilter = document.getElementById('itemCategoryFilter');
  const rarityFilter = document.getElementById('itemRarityFilter');
  const searchInput = document.getElementById('itemSearchInput');

  function renderCatalog() {
    const category = categoryFilter.value;
    const rarity = rarityFilter.value;
    const search = searchInput.value.toLowerCase();

    const filtered = ITEMS_CATALOG.filter(item => {
      if (category !== 'all' && item.category !== category) return false;
      if (rarity !== 'all' && item.rarity !== rarity) return false;
      if (search && !item.name.toLowerCase().includes(search) && !item.description.toLowerCase().includes(search)) return false;
      return true;
    });

    container.innerHTML = '';

    if (filtered.length === 0) {
      container.innerHTML = '<p style="text-align: center; padding: 2rem; color: var(--text-light);">Предметы не найдены</p>';
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = 'catalog-item';
      
      const rarityClass = `rarity-${item.rarity}`;
      
      card.innerHTML = `
        <div class="catalog-item-header">
          <div class="catalog-item-title">
            <i class="fa-solid fa-${getCategoryIcon(item.category)}"></i> ${item.name}
          </div>
          <div class="catalog-item-badge">${getCategoryName(item.category)}</div>
        </div>
        <div class="catalog-item-rarity ${rarityClass}">${getRarityName(item.rarity)}</div>
        <div class="catalog-item-desc">${item.description}</div>
        <div class="catalog-item-stats">
          <strong><i class="fa-solid fa-chart-bar"></i> ${item.stats}</strong>
        </div>
        ${item.properties ? `<div class="tags">${item.properties.map(p => `<span class="tag tag-property">${p}</span>`).join('')}</div>` : ''}
        ${item.weight ? `<p style="margin-top: 0.5rem; font-size: 0.85rem; color: var(--text-light);"><i class="fa-solid fa-weight-hanging"></i> Вес: ${item.weight}</p>` : ''}
        <div class="catalog-item-price">
          <i class="fa-solid fa-coins"></i> ${item.price} зм
        </div>
        <div class="catalog-item-actions">
          <button class="btn btn-info btn-sm" data-add-to-inv='${JSON.stringify({name: item.name, qty: 1})}'>
            <i class="fa-solid fa-plus"></i> В инвентарь
          </button>
        </div>
      `;
      container.appendChild(card);
    });

    container.querySelectorAll('[data-add-to-inv]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = JSON.parse(e.target.closest('button').dataset.addToInv);
        addToInventory(item);
      });
    });
  }

  categoryFilter.addEventListener('change', renderCatalog);
  rarityFilter.addEventListener('change', renderCatalog);
  searchInput.addEventListener('input', renderCatalog);

  renderCatalog();
}

function addToInventory(item) {
  const existing = state.inventory.find(i => i.name === item.name);
  if (existing) {
    existing.qty += item.qty;
  } else {
    state.inventory.push(item);
  }
  renderInventory();
  showNotification(`✅ ${item.name} добавлен в инвентарь`);
}

// ==================== SPELL CATALOG ====================

function initSpellCatalog() {
  const container = document.getElementById('spellCatalogContainer');
  const levelFilter = document.getElementById('spellLevelFilter');
  const schoolFilter = document.getElementById('spellSchoolFilter');
  const searchInput = document.getElementById('spellSearchInput');

  function renderSpellCatalog() {
    const level = levelFilter.value;
    const school = schoolFilter.value;
    const search = searchInput.value.toLowerCase();

    const filtered = SPELLS_CATALOG.filter(spell => {
      if (level !== 'all' && spell.level.toString() !== level) return false;
      if (school !== 'all' && spell.school !== school) return false;
      if (search && !spell.name.toLowerCase().includes(search) && !spell.description.toLowerCase().includes(search)) return false;
      return true;
    });

    container.innerHTML = '';

    if (filtered.length === 0) {
      container.innerHTML = '<p style="text-align: center; padding: 2rem; color: var(--text-light);">Заклинания не найдены</p>';
      return;
    }

    filtered.forEach(spell => {
      const card = document.createElement('div');
      card.className = 'spell-card';
      card.innerHTML = `
        <div class="spell-header">
          <div class="spell-name">
            <i class="fa-solid fa-sparkles"></i> ${spell.name}
          </div>
          <div class="spell-level">${spell.level === 0 ? 'Заговор' : spell.level + ' ур.'}</div>
        </div>
        <div class="spell-meta">
          <div class="spell-meta-item">
            <i class="fa-solid fa-graduation-cap"></i>
            <span><span class="spell-meta-label">Школа:</span> ${spell.school}</span>
          </div>
          <div class="spell-meta-item">
            <i class="fa-solid fa-clock"></i>
            <span><span class="spell-meta-label">Время:</span> ${spell.castingTime}</span>
          </div>
          <div class="spell-meta-item">
            <i class="fa-solid fa-ruler"></i>
            <span><span class="spell-meta-label">Дистанция:</span> ${spell.range}</span>
          </div>
          <div class="spell-meta-item">
            <i class="fa-solid fa-hand-sparkles"></i>
            <span><span class="spell-meta-label">Компоненты:</span> ${spell.components}</span>
          </div>
          <div class="spell-meta-item">
            <i class="fa-solid fa-hourglass"></i>
            <span><span class="spell-meta-label">Длительность:</span> ${spell.duration}</span>
          </div>
          <div class="spell-meta-item">
            <i class="fa-solid fa-users"></i>
            <span><span class="spell-meta-label">Классы:</span> ${spell.classes.join(', ')}</span>
          </div>
        </div>
        <div class="spell-desc">${spell.description}</div>
        <button class="btn btn-success btn-sm" data-add-spell='${JSON.stringify({ name: spell.name, level: spell.level === 0 ? 'Заговор' : spell.level })}'>
          <i class="fa-solid fa-plus"></i> Добавить в заклинания
        </button>
      `;
      container.appendChild(card);
    });

    container.querySelectorAll('[data-add-spell]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const spell = JSON.parse(e.target.closest('button').dataset.addSpell);
        addSpellToCharacter(spell);
      });
    });
  }

  levelFilter.addEventListener('change', renderSpellCatalog);
  schoolFilter.addEventListener('change', renderSpellCatalog);
  searchInput.addEventListener('input', renderSpellCatalog);

  renderSpellCatalog();
}

function addSpellToCharacter(spell) {
  const exists = state.spells.find(s => s.name === spell.name);
  if (exists) {
    showNotification('⚠️ Это заклинание уже в вашем списке!');
    return;
  }

  state.spells.push(spell);
  renderSpells();
  showNotification(`✅ Заклинание "${spell.name}" добавлено!`);
}

// ==================== DICE ROLLER ====================

function initDiceRoller() {
  const diceBtns = document.querySelectorAll('[data-dice]');
  const resultDiv = document.getElementById('diceResult');
  const historyDiv = document.getElementById('diceHistory');
  const countInput = document.getElementById('diceCount');
  const modInput = document.getElementById('diceModifier');
  const clearBtn = document.getElementById('clearDiceBtn');

  diceBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const sides = parseInt(btn.dataset.dice);
      const count = parseInt(countInput.value) || 1;
      const modifier = parseInt(modInput.value) || 0;

      let rolls = [];
      let total = modifier;

      for (let i = 0; i < count; i++) {
        const roll = rollDice(sides);
        rolls.push(roll);
        total += roll;
      }

      const rollText = `${count}d${sides}${modifier >= 0 ? '+' : ''}${modifier !== 0 ? modifier : ''}`;
      const resultText = `${rollText} = [${rolls.join(', ')}]${modifier !== 0 ? ' ' + formatBonus(modifier) : ''} = <strong>${total}</strong>`;

      resultDiv.innerHTML = `<i class="fa-solid fa-dice-d20"></i> ${total}`;
      
      const historyItem = document.createElement('div');
      historyItem.className = 'dice-history-item';
      historyItem.innerHTML = resultText;
      historyDiv.appendChild(historyItem);

      historyDiv.scrollTop = historyDiv.scrollHeight;

      diceHistory.push({ roll: rollText, result: total, timestamp: new Date().toLocaleTimeString() });
    });
  });

  clearBtn.addEventListener('click', () => {
    diceHistory = [];
    historyDiv.innerHTML = '<strong><i class="fa-solid fa-clock-rotate-left"></i> История бросков:</strong>';
    resultDiv.innerHTML = '<i class="fa-solid fa-dice-d20"></i> Сделайте бросок';
  });
}

// ==================== INPUT SYNC ====================

function syncInputs() {
  const inputIds = [
    'charName', 'playerName', 'raceSelect', 'classSelect', 'level',
    'backgroundSelect', 'alignment', 'age', 'height', 'weight',
    'eyeColor', 'hairColor', 'skinColor', 'ac', 'speed', 'maxHp',
    'currentHp', 'tempHp', 'hitDice', 'hitDiceTotal', 'hitDiceUsed',
    'gold', 'platinum', 'silver', 'copper', 'spellcastingAbility',
    'personalityTraits', 'ideals', 'bonds', 'flaws', 'additionalNotes'
  ];

  inputIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;

    const key = id === 'raceSelect' ? 'race' :
                id === 'classSelect' ? 'class' :
                id === 'backgroundSelect' ? 'background' : id;

    el.addEventListener('input', () => {
      state[key] = el.value;
      if (id === 'level' || id === 'spellcastingAbility') updateAll();
      if (id === 'charName') updateDerived();
      if (['gold', 'platinum', 'silver', 'copper'].includes(id)) updateDerived();
      if (id === 'currentHp' || id === 'maxHp') {
        state.currentHp = parseInt(document.getElementById('currentHp').value) || 0;
        state.maxHp = parseInt(document.getElementById('maxHp').value) || 10;
        if (currentMode === 'play') updateHpBar();
      }
    });
  });
}

function loadStateToInputs() {
  Object.keys(state).forEach(key => {
    let el = document.getElementById(key);
    
    if (key === 'race') el = document.getElementById('raceSelect');
    if (key === 'class') el = document.getElementById('classSelect');
    if (key === 'background') el = document.getElementById('backgroundSelect');
    
    if (el && typeof state[key] !== 'object') {
      el.value = state[key];
    }
  });
}

// ==================== INVENTORY & SPELLS ====================

function setupInventory() {
  document.getElementById('addItemBtn').addEventListener('click', () => {
    const name = document.getElementById('newItemName').value.trim();
    const qty = parseInt(document.getElementById('newItemQty').value) || 1;
    
    if (!name) return;

    const existing = state.inventory.find(i => i.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      existing.qty += qty;
    } else {
      state.inventory.push({ name, qty });
    }

    document.getElementById('newItemName').value = '';
    document.getElementById('newItemQty').value = '1';
    renderInventory();
    updateAll();
  });
}

function setupSpells() {
  document.getElementById('addSpellBtn').addEventListener('click', () => {
    const name = document.getElementById('newSpellName').value.trim();
    const level = document.getElementById('newSpellLevel').value;
    
    if (!name) return;

    state.spells.push({ name, level });
    document.getElementById('newSpellName').value = '';
    renderSpells();
    updateAll();
  });
}

// ==================== THEME ====================

function initTheme() {
  const themeBtns = document.querySelectorAll('[data-theme]');
  
  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      setTheme(theme);
      
      themeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

function setTheme(theme) {
  currentTheme = theme;
  document.body.className = '';
  
  if (theme !== 'default') {
    document.body.classList.add(`${theme}-theme`);
  }
  
  if (currentUser) {
    localStorage.setItem(`dnd_theme_${currentUser}`, theme);
  }
}

function loadTheme() {
  if (!currentUser) return;
  
  const savedTheme = localStorage.getItem(`dnd_theme_${currentUser}`) || 'default';
  setTheme(savedTheme);
  
  const themeBtn = document.querySelector(`[data-theme="${savedTheme}"]`);
  if (themeBtn) {
    document.querySelectorAll('[data-theme]').forEach(b => b.classList.remove('active'));
    themeBtn.classList.add('active');
  }
}

// ==================== SAVE/LOAD ====================

function saveCharacter() {
  if (!currentUser) return;
  
  try {
    const key = `dnd_character_${currentUser}`;
    localStorage.setItem(key, JSON.stringify(state));
    showNotification('✅ Персонаж успешно сохранён!');
  } catch (e) {
    showNotification('❌ Ошибка сохранения: ' + e.message);
  }
}

function loadCharacter() {
  if (!currentUser) return;
  
  try {
    const key = `dnd_character_${currentUser}`;
    const saved = localStorage.getItem(key);
    
    if (!saved) {
      console.log('No saved character found');
      return;
    }

    const data = JSON.parse(saved);
    Object.assign(state, data);
    loadStateToInputs();
    updateAll();
  } catch (e) {
    console.error('Error loading character:', e);
  }
}

function newCharacter() {
  if (!confirm('⚠️ Создать нового персонажа? Несохранённые изменения будут потеряны!')) return;
  
  // Reset state to default
  state = {
    charName: '',
    playerName: '',
    race: '',
    class: '',
    level: 1,
    background: '',
    alignment: 'Истинно нейтральный',
    age: '',
    height: '',
    weight: '',
    eyeColor: '',
    hairColor: '',
    skinColor: '',
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    skillProficiencies: {},
    ac: 10,
    initiative: 0,
    speed: 30,
    maxHp: 10,
    currentHp: 10,
    tempHp: 0,
    hitDice: 'd10',
    hitDiceTotal: 1,
    hitDiceUsed: 0,
    gold: 0,
    platinum: 0,
    silver: 0,
    copper: 0,
    inventory: [],
    spells: [],
    spellcastingAbility: 'int',
    personalityTraits: '',
    ideals: '',
    bonds: '',
    flaws: '',
    additionalNotes: ''
  };
  
  loadStateToInputs();
  updateAll();
  showNotification('✅ Создан новый персонаж');
}

function deleteCharacter() {
  if (!confirm('⚠️ Удалить персонажа? Это действие нельзя отменить!')) return;
  
  if (currentUser) {
    const key = `dnd_character_${currentUser}`;
    localStorage.removeItem(key);
  }
  
  newCharacter();
}

function exportCharacter() {
  const dataStr = JSON.stringify(state, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.charName || 'character'}_${currentUser}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showNotification('✅ Персонаж экспортирован!');
}

function importCharacter() {
  document.getElementById('importFile').click();
}

function setupImport() {
  document.getElementById('importFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        Object.assign(state, data);
        loadStateToInputs();
        updateAll();
        showNotification('✅ Персонаж импортирован!');
      } catch (err) {
        showNotification('❌ Ошибка импорта: ' + err.message);
      }
    };
    reader.readAsText(file);
    
    e.target.value = '';
  });
}

// ==================== SETTINGS ====================

function initSettings() {
  document.getElementById('saveCharBtn').addEventListener('click', saveCharacter);
  document.getElementById('loadCharBtn').addEventListener('click', loadCharacter);
  document.getElementById('newCharBtn').addEventListener('click', newCharacter);
  document.getElementById('deleteCharBtn').addEventListener('click', deleteCharacter);
  document.getElementById('exportJsonBtn').addEventListener('click', exportCharacter);
  document.getElementById('importJsonBtn').addEventListener('click', importCharacter);
  document.getElementById('quickSaveBtn').addEventListener('click', saveCharacter);
  
  document.getElementById('printBtn').addEventListener('click', () => {
    window.print();
  });
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNavigation();
  initModeSwitch();
  initShop();
  initItemCatalog();
  initSpellCatalog();
  initDiceRoller();
  initCombatControls();
  initTheme();
  initSettings();
  syncInputs();
  setupInventory();
  setupSpells();
  setupImport();

  updateAll();
});