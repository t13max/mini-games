import { ponds, initialState, catchFish } from '../core/fishing.js'
import markup from './scene.html?raw'
import './style.css'
document.body.insertAdjacentHTML('afterbegin', markup)
let gameState = initialState()
// 初始化函数
function init() {
  // 从本地存储加载游戏状态
  const savedState =
    localStorage.getItem('mini-games:fish:v1') ??
    localStorage.getItem('fishingGameState')
  if (savedState) {
    const parsed = JSON.parse(savedState)
    gameState = { ...gameState, ...parsed }
    saveGameState()
  }

  // 检查是否可以领取每日鱼饵
  checkDailyBait()

  // 渲染鱼池列表
  renderPonds()

  // 更新状态显示
  updateStats()

  // 设置标签切换事件
  setupTabs()

  // 设置自动恢复计时器
  setInterval(updateRecoveryTimer, 1000)
}

// 渲染鱼池列表
function renderPonds() {
  const pondsContainer = document.getElementById('ponds-list')
  pondsContainer.innerHTML = ''

  ponds.forEach((pond) => {
    const pondElement = document.createElement('div')
    pondElement.className = `pond ${gameState.selectedPond === pond.id ? 'selected' : ''}`
    pondElement.onclick = () => selectPond(pond.id)

    const rarityText = {
      common: '常见',
      uncommon: '少见',
      rare: '稀有',
      epic: '史诗',
      legendary: '传说',
    }

    pondElement.innerHTML = `
                    <div class="pond-header">
                        <div class="pond-icon"></div>
                        <h2 class="pond-title">${pond.name}</h2>
                    </div>
                    <ul class="fish-list">
                        ${pond.fish
                          .map(
                            (fish) => `
                            <li class="fish-item">
                                <span class="fish-name">${fish.name}</span>
                                <span class="fish-rarity ${fish.rarity}">${rarityText[fish.rarity]}</span>
                            </li>
                        `,
                          )
                          .join('')}
                    </ul>
                    <div class="pond-footer">
                        <strong>特性:</strong> ${pond.description}
                    </div>
                    <div class="water-effect"></div>
                `

    pondsContainer.appendChild(pondElement)
  })
}

// 选择鱼池
function selectPond(pondId) {
  gameState.selectedPond = pondId
  renderPonds()

  // 更新钓鱼标签中的信息
  const pond = ponds[pondId]
  document.getElementById('selected-pond-info').innerHTML = `
                <h3>当前选择: ${pond.name}</h3>
                <p>${pond.description}</p>
                <p>消耗鱼饵: ${pond.baitCost}个</p>
            `

  document.getElementById('bait-cost').textContent = pond.baitCost

  // 启用或禁用钓鱼按钮
  const fishBtn = document.getElementById('fish-btn')
  if (gameState.infiniteMode || gameState.bait >= pond.baitCost) {
    fishBtn.disabled = false
    fishBtn.textContent = '开始钓鱼'
  } else {
    fishBtn.disabled = true
    fishBtn.textContent = '鱼饵不足'
  }

  // 切换到钓鱼标签
  switchTab('fishing')
}

// 钓鱼功能
function fish() {
  const result = catchFish(gameState)
  if (result.error) return showResult(...result.error)
  showFishResult(result.pond, result.fish)
  updateStats()
  saveGameState()
}
// 显示钓鱼结果
function showFishResult(pond, fish) {
  const resultDiv = document.getElementById('fish-result')
  const rarityClass = fish.rarity
  const rarityText = {
    common: '常见',
    uncommon: '少见',
    rare: '稀有',
    epic: '史诗',
    legendary: '传说',
  }[fish.rarity]

  // 创建鱼类SVG图标
  const fishSVG = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" width="100" height="50">
                    <path fill="#1a2980" d="M10,25 Q30,10 50,25 T90,25" />
                    <path fill="#1a2980" d="M10,25 Q30,40 50,25 T90,25" />
                    <circle cx="75" cy="25" r="3" fill="white" />
                    <path d="M5,20 L15,25 L5,30 Z" fill="#1a2980" />
                </svg>
            `

  resultDiv.innerHTML = `
                <div class="fish-image">${fishSVG}</div>
                <div class="fish-name-large">${fish.name}</div>
                <div class="fish-rarity ${rarityClass}">${rarityText}</div>
                <div class="fish-info">在 ${pond.name} 捕获</div>
            `

  // 根据稀有度添加动画效果
  if (fish.rarity === 'epic' || fish.rarity === 'legendary') {
    resultDiv.innerHTML += `<div class="fish-info">恭喜钓到珍稀鱼类！</div>`
  }
}

// 显示文本结果
function showResult(title, message) {
  const resultDiv = document.getElementById('fish-result')
  resultDiv.innerHTML = `
                <h3>${title}</h3>
                <p>${message}</p>
            `
}

// 激活特殊功能
function activateMagic() {
  const input = document.getElementById('magic-input').value
  if (input.toLowerCase() === '谢谢ai小官') {
    gameState.infiniteMode = true
    document.getElementById('result-container').classList.add('infinite-mode')
    showResult('鱼儿无限模式激活！', '现在钓鱼不再消耗鱼饵')
    updateStats()
    saveGameState()
  } else {
    showResult('咒语无效', '请尝试其他咒语')
  }
}

// 获取每日鱼饵
function getDailyBait() {
  const today = new Date().toDateString()
  if (gameState.lastDailyBait === today) {
    showResult('今日已领取', '请明天再来领取每日鱼饵')
    return
  }

  gameState.bait += 5
  gameState.lastDailyBait = today
  updateStats()
  saveGameState()

  showResult('领取成功！', '获得5个鱼饵')
}

// 检查每日鱼饵
function checkDailyBait() {
  const today = new Date().toDateString()
  if (gameState.lastDailyBait !== today) {
    // 可以领取今日鱼饵
    document.querySelector('.get-bait-btn').disabled = false
    document.querySelector('.get-bait-btn').textContent = '领取今日鱼饵'
  } else {
    document.querySelector('.get-bait-btn').disabled = true
    document.querySelector('.get-bait-btn').textContent = '今日已领取'
  }
}

// 更新恢复计时器
function updateRecoveryTimer() {
  // 简化版：每5分钟恢复1个鱼饵
  const now = new Date()
  const minutes = now.getMinutes()

  if (minutes % 5 === 0 && now.getSeconds() === 0 && !gameState.infiniteMode) {
    gameState.bait += 1
    updateStats()
    saveGameState()
  }

  // 计算下次恢复时间
  const nextRecovery = 5 - (minutes % 5)
  document.getElementById('next-recovery').textContent =
    `下次恢复: ${nextRecovery}分钟后`
}

// 更新状态显示
function updateStats() {
  document.getElementById('bait-count').textContent = gameState.infiniteMode
    ? '∞'
    : gameState.bait
  document.getElementById('fish-count').textContent = gameState.fishCaught
  document.getElementById('fish-times').textContent = gameState.fishingTimes
  document.getElementById('player-level').textContent = gameState.playerLevel
}

// 设置标签切换
function setupTabs() {
  const tabs = document.querySelectorAll('.tab')
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const tabName = tab.getAttribute('data-tab')
      switchTab(tabName)
    })
  })

  // 设置钓鱼按钮
  document.getElementById('fish-btn').addEventListener('click', fish)
}

// 切换标签
function switchTab(tabName) {
  // 移除所有active类
  document
    .querySelectorAll('.tab')
    .forEach((tab) => tab.classList.remove('active'))
  document
    .querySelectorAll('.tab-content')
    .forEach((content) => content.classList.remove('active'))

  // 添加active类到当前标签
  document.querySelector(`.tab[data-tab="${tabName}"]`).classList.add('active')
  document.getElementById(`${tabName}-tab`).classList.add('active')

  // 如果是鱼笼标签，更新鱼笼显示
  if (tabName === 'basket') {
    updateFishBasket()
  }
}

// 更新鱼笼显示
function updateFishBasket() {
  const basket = document.getElementById('fish-basket')
  basket.innerHTML = ''

  if (Object.keys(gameState.fishBasket).length === 0) {
    basket.innerHTML = '<p>您的鱼笼还是空的，快去钓鱼吧！</p>'
    return
  }

  for (const [fishName, count] of Object.entries(gameState.fishBasket)) {
    const fishElement = document.createElement('div')
    fishElement.className = 'basket-fish'
    fishElement.innerHTML = `
                    <div class="fish-name">${fishName}</div>
                    <div class="basket-fish-count">数量: ${count}</div>
                `
    basket.appendChild(fishElement)
  }
}

// 保存游戏状态
function saveGameState() {
  localStorage.setItem('mini-games:fish:v1', JSON.stringify(gameState))
}

document.querySelector('.magic-btn').onclick = activateMagic
document.querySelector('.get-bait-btn').onclick = getDailyBait
init()
