<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {analyzeTeam, COUNTERS, LINEUPS, matchLineup} from '../../../gameplay/formation/Guide.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import UnitPortrait from '../components/UnitPortrait.vue'

const props = defineProps<{
    current: GameOverview
    type: number
    teamIndex: number
    theme?: string
    isFormation?: boolean
}>()
const emit = defineEmits<{close: []; apply: [ids: number[]]}>()
const tables = TemplateManager.inst().tables
const heroes = tables.UnitTemplate.filter(unit => unit.Star >= 3 && !unit.Boss && unit.Role !== 'Summon')
const names = new Map(heroes.map(unit => [unit.Id, unit.Name.split('·')[0]!]))
const roles: Record<string, string> = {
    Tank: '坦克 | 前排吸收伤害, 搭配射手或法师. 按敌方伤害选坚壁或庇护.',
    Warrior: '战士 | 前排持续输出, 配治疗或护盾. 优先狂战或嗜血.',
    Assassin: '刺客 | 近身打爆发, 搭配控制. 优先破甲或暴风.',
    Marksman: '射手 | 后排物理输出, 搭配保护型前排. 优先暴风或破甲.',
    Mage: '法师 | 后排魔法输出, 搭配回能辅助. 优先奥术或穿透.',
    Support: '辅助 | 搭配主力输出, 优先保障生存. 可选净化或庇护.'
}
const tabs = ['入门', '阵容', '角色', '机制', '养成']
const tab = ref(props.theme ? '对策' : props.isFormation ? '阵容' : '入门')
const analysis = computed(() => analyzeTeam(props.current, props.type, props.teamIndex, props.theme ?? ''))
const preferred = ref(analysis.value.counter?.lineup)
const content = ref<HTMLElement>()
watch([tab, preferred], () => content.value?.parentElement?.scrollTo(0, 0))
const plans = computed(() =>
    LINEUPS.filter(plan => plan.slots.every(slot => names.has(slot[0]!)))
        .map(plan => {
            const matched = matchLineup(plan.slots, analysis.value.available)
            return {...plan, matched, ids: matched.flatMap(unit => (unit ? [unit.id] : []))}
        })
        .sort(
            (a, b) =>
                Number(b.name === preferred.value) - Number(a.name === preferred.value) || b.ids.length - a.ids.length
        )
)
const selected = ref<number>()
const hero = computed(() => heroes.find(row => row.Id === selected.value))
const skills = computed(() => hero.value?.Skills.flatMap(id => tables.SkillTemplate.filter(row => row.Id === id)))
const owned = computed(() => new Set(props.current.units.map(unit => unit.templateId)))
const usable = computed(() => new Set(analysis.value.available.map(unit => unit.templateId)))
const limit = computed(() => tables.FormationTemplate.find(row => row.Type === props.type)!.MaxUnits)
const query = ref('')
const filtered = computed(() => heroes.filter(unit => unit.Name.includes(query.value.trim())))
function inspect(id: number) {
    selected.value = id
}
function useLineup(ids: number[]) {
    emit('apply', ids)
    emit('close')
}
</script>

<template>
<ChoicePanel :title="theme?'克制建议':isFormation?'推荐阵容':'冒险攻略'" @close="emit('close')">
  <section ref="content" class="guide">
    <div class="tabs">
      <button v-if="theme" :aria-pressed="tab==='对策'" @click="tab='对策'">对策</button>
      <button v-for="name in tabs" :key="name" :aria-pressed="tab===name" @click="tab=name">{{ name }}</button>
    </div>
    <template v-if="tab==='入门'">
      <h3>第一天怎么玩?</h3>
      <ol>
        <li>去召唤页, 用开局的 10 张券十连.</li>
        <li>出发冒险, 生成主线路线. 点己方阵容, 用一键布阵上满 5 人.</li>
        <li>在角色页点养成, 把常用的 5 人逐个升到 Lv.5, 共需 90 个经验胶囊.</li>
        <li>通关第 2 层后, 打经验本和金币本. 先通关一次才能扫荡.</li>
      </ol>
      <p>主线不耗体力, 打不过可以换路. 资源本失败也扣体力. 签到并分配好体力后, 在主城点下一天.</p>
      <button class="gold" @click="tab='阵容'">查看推荐阵容</button>
    </template>
    <template v-else-if="tab==='对策'">
      <h3>第 {{ teamIndex }} 队 · {{ theme }}</h3>
      <p>{{ analysis.counter?.tip ?? '查看敌方技能, 优先补齐前排和输出.' }}</p>
      <h4>当前阵容 · {{ analysis.members.length }}/{{ limit }}</h4>
      <p v-if="analysis.members.length">坦克和战士 {{ analysis.front }} 人 · 法师 {{ analysis.mages }} 人 · 辅助 {{ analysis.support }} 人<span v-if="!analysis.front">. 缺少前排, 优先补一名坦克.</span></p>
      <p v-if="analysis.active.length">已上阵对策角色: {{ analysis.active.map(unit=>names.get(unit.templateId)).join(', ') }}. 检查养成阶段是否已解锁关键技能.</p>
      <p v-else-if="analysis.incoming && analysis.members.length<limit">还有空位, 推荐补入 {{ analysis.incoming.name }}.</p>
      <p v-else-if="analysis.incoming && analysis.outgoing">可尝试替换: {{ names.get(analysis.outgoing.templateId) }} → {{ names.get(analysis.incoming.templateId) }}. 换人前留意前排和治疗是否足够.</p>
      <p v-else-if="analysis.incoming">可用 {{ analysis.incoming.name }}, 建议保留现有前排和辅助.</p>
      <p v-else>暂无可用的对策角色. 可以先换装备, 或尝试另一条路线.</p>
      <div class="faces">
        <button v-for="unit in analysis.candidates.slice(0,5)" :key="unit.id" @click="inspect(unit.templateId)">
          <UnitPortrait :id="unit.templateId" :size="38"/>{{ names.get(unit.templateId) }}<small>Lv.{{ unit.level }}</small><small>{{['初始','进化','觉醒'][unit.stage]}}</small>
        </button>
        <button v-for="id in analysis.counter?.ids.filter(id=>!usable.has(id)&&names.has(id)).slice(0,Math.max(0,5-analysis.candidates.length))" :key="'missing'+id" @click="inspect(id)">
          <UnitPortrait class="missing" :id="id" :size="38"/>{{ names.get(id) }}<small>{{owned.has(id)?'占用':'未拥有'}}</small>
        </button>
      </div>
      <button class="gold" @click="tab='阵容'">查看推荐阵容</button>
    </template>
    <template v-else-if="tab==='阵容'">
      <p>{{type===100?'主线塔':'当前玩法'}} · 第 {{ teamIndex }} 队. 前两位为前排, 后三位为后排. 点头像看技能. 灰色为缺少或被其他队占用, 有替补时按下方标注上阵.</p>
      <article v-for="plan in plans" :key="plan.name">
        <h3>{{ plan.name }} <small>{{ plan.name===preferred?'本场推荐 · ':'' }}可用 {{ plan.ids.length }}/5</small></h3>
        <div class="faces">
          <button v-for="([id,sub],i) in plan.slots" :key="i" @click="inspect(id!)">
            <UnitPortrait :id="id" :size="36" :class="{missing:!usable.has(id!)}"/>
            {{ names.get(id!) }}
            <small v-if="!usable.has(id!)">{{owned.has(id!)?'占用':'未拥有'}}</small>
            <small v-else>Lv.{{ plan.matched[i]?.level }}</small>
            <span v-if="sub && names.has(sub)" :class="{chosen:plan.matched[i]?.templateId===sub}">替:{{ names.get(sub) }}</span>
          </button>
        </div>
        <p>{{ plan.tip }}</p>
        <button class="gold" :disabled="plan.ids.length!==5||limit<5" @click="useLineup(plan.ids)">{{plan.ids.length<5?'缺少 '+(5-plan.ids.length)+' 人':limit<5?'阵位不足':plan.matched.some((u,i)=>u?.templateId!==plan.slots[i]![0])?'使用含替补阵容':'使用阵容'}}</button>
      </article>
    </template>
    <template v-else-if="tab==='角色'">
      <input v-model="query" type="search" placeholder="搜索角色" aria-label="搜索角色">
      <div class="faces">
        <button v-for="unit in filtered" :key="unit.Id" @click="inspect(unit.Id)">
          <UnitPortrait :id="unit.Id" :size="38" :class="{missing:!owned.has(unit.Id)}"/>{{ names.get(unit.Id) }}
        </button>
      </div>
      <p v-if="!filtered.length">没有匹配的角色</p>
    </template>
    <template v-else-if="tab==='机制'">
      <p>护甲抵御物理伤害, 魔抗抵御魔法伤害. 命中应对闪避, 效果抵抗应对控制. 暴击提高单次伤害, 需要搭配暴击率和暴击伤害.</p>
      <details v-for="(row,name) in COUNTERS" :key="name">
        <summary>{{ name }}</summary><p>{{ row.tip }}</p>
        <button @click="preferred=row.lineup;tab='阵容'">查看{{ row.lineup }}</button>
      </details>
    </template>
    <template v-else>
      <h3>先养主力, 再扩队</h3>
      <p>升级消耗经验胶囊. 星辉用于升星, 提高等级上限. 重复角色还可提升命座, 转换星辉前先决定保留几份.</p>
      <p>第 5 层后刷进化材料解锁大招. 第 15 层后可刷觉醒材料解锁被动. 材料本前五层掉进化素材, 后五层掉觉醒素材.</p>
      <p>主线第 11 层需要两队, 第 21 层需要三队. 连战不能重复上阵, 提前给下一队留出前排和输出.</p>
    </template>
  </section>
  <ChoicePanel v-if="hero" :title="hero.Name" @close="selected=undefined">
    <section class="guide">
      <UnitPortrait :id="hero.Id" :size="58"/>
      <p>{{ roles[hero.Role] ?? hero.Role }}</p>
      <p v-for="skill in skills" :key="skill.Id"><b>{{ ['初始','进化','觉醒'][skill.UnlockStage] }} · {{skill.Name}}</b><br>{{skill.Desc}}</p>
      <button v-for="plan in plans.filter(row=>row.slots.some(slot=>slot.includes(hero!.Id)))" :key="plan.name" @click="preferred=plan.name;tab='阵容';selected=undefined">{{ plan.name }}</button>
    </section>
  </ChoicePanel>
</ChoicePanel>
</template>

<style scoped>
.guide { font-size:14px; line-height:1.6; overflow-wrap:anywhere }
.guide button { padding:7px 4px; font-size:13px }
.tabs { display:flex; gap:3px; margin-bottom:10px }
.tabs button { padding-inline:0; white-space:nowrap }
.guide h3,.guide h4 { margin:8px 0; color:#773b19 }
.guide h3 small { float:right; color:#31624a }
.guide p,.guide li { margin:9px 0 }
.guide ol { padding-left:20px }
.guide article { background:#fff6dc; border:1px solid #daa859; box-shadow:0 2px #cf9856; border-radius:12px; padding:8px; margin:10px 0 }
.faces { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px 3px; margin:12px 0 }
.faces button { display:flex; flex-direction:column; align-items:center; gap:4px; padding:0; font-size:12px; color:#523218; background:none; border:0; box-shadow:none; text-shadow:none }
.faces small { color:#865534 }
.faces span.chosen { color:#20644e; text-decoration:underline }
.missing { filter:grayscale(1); opacity:.55 }
summary { cursor:pointer; font-weight:bold; padding:8px 0; border-bottom:1px solid #dbab68 }
input { width:100%; padding:8px; font-size:16px; border:1px solid #b68845; border-radius:8px; background:#fff9eb }
</style>
