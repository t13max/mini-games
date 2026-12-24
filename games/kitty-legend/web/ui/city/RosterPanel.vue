<script setup lang="ts">
import HelpButton from '../components/HelpButton.vue'
import QuantityInput from '../components/QuantityInput.vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import SkillIcon from '../components/SkillIcon.vue'
import {UnitManager} from '../../../gameplay/unit/UnitManager.ts'
import HeroCard from '../components/HeroCard.vue'
import DetailIcon from '../components/DetailIcon.vue'
import DrawPanel from './DrawPanel.vue'
import ComposePanel from './ComposePanel.vue'
import FormationPanel from './FormationPanel.vue'
import type {DrawResp} from '../../../gameplay/contracts/DrawContracts.ts'
import ShopPanel from './ShopPanel.vue'

import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

import {computed, ref, watch} from 'vue'
import {PromotionManager} from '../../../gameplay/promotion/PromotionManager.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import EquipmentPanel from './EquipmentPanel.vue'

const props = defineProps<{
    current: GameOverview
    busy: boolean
    draw?: DrawResp
    tab: string
    hasSeenSwitchHint: boolean
}>()
const emit = defineEmits<{
    hintShown: []
    clear: []
    dismiss: []
    shop: [req: GameOperation]
    roster: [req: GameOperation]
    inventory: [req: GameOperation]
}>()
const tables = TemplateManager.inst().tables
const selected = ref(props.current.units[0]?.id)
const unit = computed(() => props.current.units.find(row => row.id === selected.value) ?? props.current.units[0])
const catalog = computed(() => {
    const t = TemplateManager.inst().tables
    return UnitManager.inst().createCatalog(t.UnitTemplate, t.SkillTemplate, t.StarterUnitTemplate)
})
const skills = computed(() => catalog.value.units.find(row => row.id === unit.value?.templateId)?.skills)
const targetLevel = ref(1)
const convertCount = ref(1)
const affordable = computed(() =>
    unit.value ? PromotionManager.inst().affordableLevel(tables, unit.value.level, unit.value.maxLevel, countOf) : 0
)
watch(
    unit,
    row => {
        selected.value = row?.id
        targetLevel.value = row ? Math.min(row.level + 1, row.maxLevel) : 1
        convertCount.value = 1
    },
    {immediate: true}
)
const cost = computed(() =>
    unit.value &&
    Number.isInteger(targetLevel.value) &&
    targetLevel.value > unit.value.level &&
    targetLevel.value <= unit.value.maxLevel
        ? PromotionManager.inst().levelCosts(tables, {Level: unit.value.level}, targetLevel.value)
        : undefined
)
const isChoosing = ref(false)
const attributeLabels = {hp: '生命', attack: '攻击', magic: '法强', armor: '护甲', resist: '魔抗', attackSpeed: '攻速'}
const SECTIONS = ['属性', '装备', '养成'] as const
const section = ref<(typeof SECTIONS)[number]>('属性')
const skillIndex = ref<number>()
const skill = computed(() => (skillIndex.value === undefined ? undefined : skills.value?.[skillIndex.value]))
function stepSkill(offset: number) {
    const count = skills.value!.length
    skillIndex.value = (skillIndex.value! + offset + count) % count
}

const stage = computed(() =>
    tables.UnitStageTemplate.find(row => row.UnitId === unit.value?.templateId && row.FromStage === unit.value?.stage)
)
const quality = computed(() => tables.QualityRuleTemplate.find(row => row.Quality === (unit.value?.star ?? 0) + 1))

function countOf(id: number) {
    return props.current.items.find(row => row.id === id)?.count ?? 0
}

function levelUp(unitId: number, targetLevel: number) {
    emit('roster', () => PromotionManager.inst().levelUp({unitId, targetLevel}))
}
function advanceStage(unitId: number) {
    emit('roster', () => PromotionManager.inst().advanceStage({unitId}))
}
function upgradeQuality(unitId: number) {
    emit('roster', () => PromotionManager.inst().upgradeQuality({unitId}))
}
function upgradeConstellation(unitId: number) {
    emit('roster', () => PromotionManager.inst().upgradeConstellation({unitId}))
}
function convertDuplicate(unitId: number, convertCount: number) {
    emit('roster', () => PromotionManager.inst().convertDuplicate({unitId, count: convertCount}))
}
</script>

<template>
  <fieldset :disabled="busy" :class="{dressing:tab==='角色' && section==='装备'}">
    <template v-if="tab === '角色'">
      <template v-if="unit">
        <div class="profile">
          <button class="switcher" aria-label="切换英雄" aria-haspopup="dialog" @click="isChoosing=true;emit('hintShown')"
            @animationend="emit('hintShown')">
            <HeroCard is-compact can-switch :is-guided="!hasSeenSwitchHint" :size="80"
              :id="unit.templateId" :name="unit.name" :level="unit.level" :star="unit.star"/>
          </button>
          <div class="info">
            <strong>{{ unit.name }}</strong>
            <div class="power">战力 {{ unit.power.toLocaleString('zh-CN') }}</div>
            <small>{{ ['初始','进化','觉醒'][unit.stage] }} · 命座 {{ unit.constellation }} · 重复 {{ unit.duplicates }}</small>
          </div>
        </div>
        <ChoicePanel v-if="isChoosing" title="选择角色" @close="isChoosing=false">
        <div class="hero-grid">
          <button v-for="hero in current.units" :key="hero.id" class="hero-tile" :aria-pressed="hero.id===selected" @click="selected=hero.id;isChoosing=false">
            <HeroCard :id="hero.templateId" :name="hero.name" :level="hero.level" :star="hero.star"/>
          </button>
        </div>
      </ChoicePanel>
      </template>
      <p v-else>暂无角色, 可以前往召唤.</p>
      <div v-if="unit" class="sections">
        <button v-for="name in SECTIONS" :aria-label="name==='装备' ? '角色装备' : name" :key="name" :aria-pressed="section===name" :class="{gold:section===name}" @click="section=name">{{ name }}</button>
    <HelpButton title="角色说明" text="点击头像切换英雄. 在属性页查看技能, 装备页更换配装, 养成页升级或提升星级."/>
  </div>
      <div v-if="unit && section==='属性'">
        <div class="attributes">
          <span v-for="(label,key) in attributeLabels" :key="key">{{ label }} <b>{{ key==='attackSpeed' ? Number(unit.attributes[key].toFixed(2)) : Math.round(unit.attributes[key]) }}</b></span>
        </div>
        <div class="skills">
          <button v-for="(entry,index) in skills" :key="entry.id" class="ability" aria-haspopup="dialog" @click="skillIndex=index">
            <SkillIcon :id="entry.id" :size="42"/>{{ entry.name }}
          </button>
        </div>
        <ChoicePanel v-if="skill" title="技能详情" @close="skillIndex=undefined">
          <div class="ability"><SkillIcon :id="skill.id" :size="54"/><b>{{ skill.name }}</b></div>
          <p>{{ skill.desc }}</p>
          <div v-if="skills && skills.length>1" class="sections">
            <button @click="stepSkill(-1)">上一个</button>
            <button @click="stepSkill(1)">下一个</button>
          </div>
        </ChoicePanel>
      </div>
      <EquipmentPanel v-else-if="unit && section==='装备'" :current="current" :unit-id="unit.id" :busy="busy" @change="emit('inventory', $event)" />
      <template v-else-if="unit">
        <div v-if="unit.level < unit.maxLevel" class="line compact">
          <div class="upgrade-cost">
          <small v-if="cost"><DetailIcon v-for="[id,count] in cost" :key="id" :id="id" :size="18" :count="countOf(id)" :required="count"/></small><small v-else>等级无效</small>
          <QuantityInput v-model="targetLevel" label="目标等级" :min="unit.level+1" :max="affordable"/>
          </div>
          <button :disabled="!cost || targetLevel>affordable" @click="levelUp(unit.id, targetLevel)">升级</button>
        </div>
        <p v-else>当前星级已满级</p>
        <div v-if="unit.stageCost" class="line">
          <small v-if="stage"><DetailIcon v-for="(id,i) in stage.CostItemIds" :key="id" :id="id" :count="countOf(id)" :required="stage.CostCounts[i]"/></small>
          <button @click="advanceStage(unit.id)">{{ unit.stage ? '觉醒' : '进化' }}</button>
        </div>
        <div v-if="quality" class="line">
          <small><DetailIcon :id="quality.UpgradeCostItemId" :count="countOf(quality.UpgradeCostItemId)" :required="quality.UpgradeCostCount"/></small>
          <button @click="upgradeQuality(unit.id)">升星</button>
        </div>
        <div class="line duplicate">
          <small v-if="unit.constellation>=6">命座已满</small>
          <DetailIcon v-else kind="units" :id="unit.templateId" :count="unit.duplicates" :required="1">重复角色</DetailIcon>
          <button :disabled="!unit.duplicates || unit.constellation >= 6" @click="upgradeConstellation(unit.id)">提升命座</button>
        </div>
        <div v-if="unit.duplicates" class="line compact">
          <QuantityInput v-model="convertCount" label="转换数量" :min="1" :max="unit.duplicates" all-label="全部"/>
          <span v-if="Number.isInteger(convertCount) && convertCount>0 && convertCount<=unit.duplicates">剩{{ unit.duplicates-convertCount }}</span>
          <button :disabled="!Number.isInteger(convertCount) || convertCount < 1 || convertCount > unit.duplicates"
            @click="convertDuplicate(unit.id, convertCount)">转{{ convertCount * unit.starshine }}星辉</button>
        </div>
      </template>
    </template>
    <EquipmentPanel v-else-if="tab==='装备'" :current="current" :busy="busy" @change="emit('inventory', $event)"/>
    <DrawPanel v-else-if="tab === '召唤'" :current="current" :busy="busy" :draw="draw" @dismiss="emit('dismiss')" @roster="emit('roster',$event)"/>
    <FormationPanel v-else-if="tab === '布阵'" :current="current" @roster="emit('roster',$event)"/>
    <ShopPanel @clear="emit('clear')" v-else-if="tab === '商店'" :current="current" @change="emit('shop', $event)" />
    <ComposePanel v-else :current="current" @roster="emit('roster',$event)"/>
  </fieldset>
</template>

<style scoped>
fieldset { padding:0; border:0; min-width:0; margin:0 }
.dressing { height:100%; display:grid; grid-template-rows:auto auto 1fr }
.line { display:flex; align-items:center; justify-content:space-between; gap:6px }
button { padding:9px 5px; font-size:14px }
button:disabled { opacity:.55; cursor:default }
.line { padding:8px 0; border-bottom:1px solid #d5b17c; white-space:nowrap; font-size:13px; flex-wrap:wrap }
.line button { flex:none; padding:8px 12px }
small { display:flex; flex-wrap:wrap; gap:6px; font-size:13px; line-height:1.6 }
p { line-height:1.6; font-size:14px }
.profile { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:14px; padding:9px; border:1px solid #d7aa68; border-radius:14px; background:linear-gradient(115deg,#ffefc7,#fff8e5) }
button.switcher { border:0; background:none; padding:0; box-shadow:none; text-shadow:none; border-radius:22% }
.switcher:focus-visible { outline:3px solid #26718e; outline-offset:4px }
.info { overflow-wrap:anywhere }
.info strong { font-size:17px; color:#512913 }
.power { font-size:14px; font-weight:bold; color:#985008; margin:3px 0 6px }
.sections { display:flex; gap:6px; margin:10px 0 }
.attributes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 6%; background:#fff5d9; padding:6px 4%; border:1px solid #d7aa68; border-radius:12px; color:#815937; font-size:14px; font-variant-numeric:tabular-nums }
.attributes span { display:flex; justify-content:space-between; gap:3px; white-space:nowrap; padding:10px 0 }
.attributes span:nth-child(n+3) { border-top:1px solid #dfc495 }
.attributes b { color:#462714 }
.line.compact,.upgrade-cost { display:flex; align-items:center; flex-wrap:nowrap; gap:4px; font-size:12px }
.duplicate :deep(.inspect) { gap:10px }
.upgrade-cost { flex:1; justify-content:space-between; min-width:0 }
.compact>button { font-size:13px; padding:7px 6px }
.compact small { font-size:12px; min-width:0; flex-wrap:nowrap; overflow-x:auto }
.skills { display:grid; grid-template-columns:repeat(auto-fit,minmax(65px,1fr)); gap:5px; margin-top:14px }
.ability :deep(.skill-icon) { box-shadow:none; background:none }
.ability { display:flex; flex-direction:column; align-items:center; gap:6px; font-size:12px; overflow-wrap:anywhere }
button.ability { padding:8px 2px; background:none; border:0; box-shadow:none; color:#623717; text-shadow:none }
@media(max-height:740px) {
  .line { padding:4px 0 }
  .sections { margin:5px 0 }
}
</style>
