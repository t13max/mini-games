import {ImpactTemplate} from '../gameplay/template/Templates.ts'
import {BtModule} from '../gameplay/combat/unit/ai/BtModule.ts'
import {ContentIndex, ContentRegistry} from '../framework/registry/ContentRegistry.ts'
import {CombatRosterModule} from '../gameplay/combat/roster/CombatRosterModule.ts'
import {MovementModule} from '../gameplay/combat/unit/movement/MovementModule.ts'
import {OnUnitDeadEvent} from '../gameplay/combat/event/Events.ts'
import {expect, it} from 'vitest'
import {createCombatContext, runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {Impact_1_Attack} from '../gameplay/combat/unit/impact/Impact_1_Attack.ts'
import {BuffEffect_11_Shield} from '../gameplay/combat/unit/buff/effect/BuffEffect_11_Shield.ts'
import {ModBase} from '../framework/mod/ModBase.ts'
import {registerModEntry, prepareModsAsync} from '../gameplay/mod/ModManager.ts'
import {parseContent} from '../gameplay/mod/ModLoader.ts'
import {GameBootstrap} from '../gameplay/GameBootstrap.ts'
import {getVanillaTables, TemplateManager} from '../gameplay/template/TemplateManager.ts'
import type {CombatAssembly} from '../gameplay/registry/RegistryAttributes.ts'
import ranged from '../assets/battles/ranged.json'

it('代码入口按命名空间注册效果, 后加载覆盖同名键且不会污染原版战斗', async ({onTestFinished}) => {
    const counters = {attack: 0, shield: 0}
    class TestMod extends ModBase {
        static readonly combat: CombatAssembly = {
            impacts: {
                strike: () => {
                    throw Error('已被覆盖的实现不应被调用')
                }
            },
            buffEffects: {
                guard: (template, host) => {
                    counters.shield++
                    return new BuffEffect_11_Shield(template, host)
                }
            }
        }

        override initialize() {}

        override shutdown() {}
    }
    class OverrideMod extends ModBase {
        static readonly combat: CombatAssembly = {
            impacts: {
                'KIT:Strike': (execution, template) => {
                    counters.attack++
                    return new Impact_1_Attack(execution, template)
                }
            }
        }

        override initialize() {}

        override shutdown() {}
    }
    onTestFinished(registerModEntry('kit', 'TestMod', TestMod))
    onTestFinished(registerModEntry('patch', 'OverrideMod', OverrideMod))
    const base = getVanillaTables()
    const attack = base.ImpactTemplate.find(row => row.Id === 100111)!
    const shield = base.BuffEffectTemplate.find(row => row.Id === 1001121)!
    const kit = parseContent(
        new Map([
            ['mod.json', JSON.stringify({id: 'kit', entry: 'TestMod'})],
            ['tables/ImpactTemplate.json', JSON.stringify([{...attack, Key: 'strike'}])],
            ['tables/BuffEffectTemplate.json', JSON.stringify([{...shield, Key: 'Guard'}])]
        ])
    )
    const patch = parseContent(
        new Map([['mod.json', JSON.stringify({id: 'patch', entry: 'OverrideMod', dependencies: ['kit']})]])
    )
    const templates = TemplateManager.inst()
    const content = await prepareModsAsync([patch, kit], {})
    const game = GameBootstrap.inst()
    onTestFinished(() => game.shutdown())
    game.start(content)
    const tables = templates.tables
    const loaded = templates.get(ImpactTemplate, attack.Id)
    expect(loaded).toBeInstanceOf(ImpactTemplate)
    expect(templates.getByKey(ImpactTemplate, 'kit:strike')).toBe(loaded)
    expect(templates.has(ImpactTemplate, attack.Id)).toBe(true)
    expect(templates.getAll(ImpactTemplate)).toContain(loaded)
    const request = {...ranged, MaxDuration: 5}
    const first = createCombatContext(request, tables)
    first.stop()
    const second = createCombatContext(request, {...tables})
    try {
        expect(second.registry).toBe(first.registry)
    } finally {
        second.stop()
    }
    const actual = runCombat(request, {...tables})
    expect(counters.attack).toBeGreaterThan(0)
    expect(counters.shield).toBeGreaterThan(0)
    const before = {...counters}
    game.shutdown()
    expect(() => createCombatContext(request, tables)).toThrow('已卸载')
    expect(runCombat(request)).toEqual(actual)
    expect(counters).toEqual(before)
})

it('恢复历史编号时区分当前生效的内容和暂时卸载的内容', () => {
    const service = ContentRegistry.inst()
    service.initialize()
    const registry = service.index
    registry.registerBuiltin('itemtemplate:game:gold', 1)
    const id = registry.getOrCreate('itemtemplate:kit:medal')
    expect(registry.find('ITEMTEMPLATE:KIT:MEDAL')).toBe(id)
    const restored = new ContentIndex(getVanillaTables(), registry.snapshot())
    service.activate(restored)
    expect(service.find('itemtemplate:kit:medal')).toBeUndefined()
    expect(restored.getOrCreate('itemtemplate:kit:medal')).toBe(id)
    expect(() => restored.applyServerMappings({A: 1, a: 2})).toThrow('冲突')
    expect(restored.find('itemtemplate:kit:medal')).toBe(id)
    restored.applyServerMappings({'itemtemplate:game:gold': 1})
    expect(restored.find('itemtemplate:kit:medal')).toBe(-1)
    restored.shutdown()
    service.shutdown()
    expect(restored.getAllMappings().size).toBe(0)
})

it('单位暂停与复活保留模块, 战报只记录首次入场, 永久离场释放模块', () => {
    const context = createCombatContext(ranged)
    try {
        context.prepare()
        expect(context.hasModule(CombatRosterModule)).toBe(true)
        const roster = context.roster
        const fighter = context.units[0]!
        const unit = roster.getUnit(fighter.id)!
        expect(unit.getModule(BtModule)).toBe(unit.behavior)
        const movement = unit.getModule(MovementModule)
        expect(roster.existEnemy(fighter)).toBe(true)
        unit.pause()
        expect(unit.isPaused).toBe(true)
        unit.resume()
        expect(unit.isPaused).toBe(false)
        const action = {ActionId: 0, SkillId: 0}
        const size = context.report.toResp().Units.length
        context.combatEventBus.on(new OnUnitDeadEvent(0, unit.id, action))
        expect(roster.getUnit(unit.id)).toBeUndefined()
        expect(roster.deathMap.get(unit.id)).toBe(unit)
        roster.unitRespawn(unit.id, action)
        expect(roster.getCampUnitMap(unit.factionId).get(unit.id)).toBe(unit)
        expect(unit.getModule(MovementModule)).toBe(movement)
        expect(context.report.toResp().Units).toHaveLength(size)
        roster.removeUnit(unit.id)
        expect(unit.hasModule(MovementModule)).toBe(false)
        expect(unit.hasModule(BtModule)).toBe(false)
        expect(roster.byId.has(unit.id)).toBe(false)
    } finally {
        context.stop()
    }
})
