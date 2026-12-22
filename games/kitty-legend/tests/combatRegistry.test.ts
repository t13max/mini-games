import {ImpactTemplate} from '../core/template/Templates.ts'
import {BtModule} from '../core/combat/unit/ai/BtModule.ts'
import {ContentRegistry} from '../core/registry/ContentRegistry.ts'
import {UnitsModule} from '../core/combat/units/UnitsModule.ts'
import {MovementModule} from '../core/combat/unit/movement/MovementModule.ts'
import {OnUnitDeadEvent} from '../core/combat/event/Events.ts'
import {readFileSync} from 'node:fs'
import {expect, it} from 'vitest'
import {createCombatContext, runCombat} from '../core/combat/CombatFactory.ts'
import {Impact_1_Attack} from '../core/combat/unit/impact/Impact_1_Attack.ts'
import {BuffEffect_11_Shield} from '../core/combat/unit/buff/effect/BuffEffect_11_Shield.ts'
import {ModBase} from '../core/mod/ModBase.ts'
import {registerModEntry} from '../core/mod/ModRegistry.ts'
import {parseContent} from '../core/mod/ContentMod.ts'
import {buildContent, TemplateManager} from '../core/template/TemplateManager.ts'
import {tableSchema, type Tables} from '../core/template/TemplateRegistry.ts'
import type {CombatAssembly} from '../core/registry/RegistryAttributes.ts'
import ranged from '../tools/battles/ranged.json'

it('代码入口按命名空间注册效果, 后加载覆盖同名键且不会污染原版战斗', ({onTestFinished}) => {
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
    const base = loadTables()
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
    const {tables, keys} = buildContent(base, [patch, kit], {})
    templates.setTables(tables, keys)
    const loaded = templates.get(ImpactTemplate, attack.Id)
    expect(loaded).toBeInstanceOf(ImpactTemplate)
    expect(templates.getByKey(ImpactTemplate, 'kit:strike')).toBe(loaded)
    expect(templates.has(ImpactTemplate, attack.Id)).toBe(true)
    expect(templates.getAll(ImpactTemplate)).toContain(loaded)
    const request = {...ranged, MaxDuration: 5}
    const actual = runCombat(request, {...tables})
    expect(counters.attack).toBeGreaterThan(0)
    expect(counters.shield).toBeGreaterThan(0)
    const before = {...counters}
    templates.shutdown()
    expect(runCombat(request)).toEqual(actual)
    expect(counters).toEqual(before)
})

function loadTables() {
    return Object.fromEntries(
        Object.keys(tableSchema).map(name => [
            name,
            JSON.parse(
                readFileSync(new URL('../mods/vanilla/tables/' + name + '.json', import.meta.url), 'utf8').replace(
                    /^\uFEFF/,
                    ''
                )
            )
        ])
    ) as Tables
}

it('恢复历史编号时区分当前生效的内容和暂时卸载的内容', () => {
    const registry = new ContentRegistry(loadTables(), {})
    registry.initialize()
    registry.registerBuiltin('itemtemplate:game:gold', 1)
    const id = registry.getOrCreate('itemtemplate:kit:medal')
    expect(registry.find('ITEMTEMPLATE:KIT:MEDAL')).toBe(id)
    const restored = new ContentRegistry(loadTables(), registry.snapshot())
    restored.initialize()
    expect(restored.getActiveMappings().size).toBe(0)
    expect(restored.getOrCreate('itemtemplate:kit:medal')).toBe(id)
    expect(() => restored.applyServerMappings({A: 1, a: 2})).toThrow('冲突')
    expect(restored.find('itemtemplate:kit:medal')).toBe(id)
    restored.applyServerMappings({'itemtemplate:game:gold': 1})
    expect(restored.find('itemtemplate:kit:medal')).toBe(-1)
    restored.shutdown()
    expect(restored.getAllMappings().size).toBe(0)
})

it('单位暂停与复活保留模块, 战报只记录首次入场, 永久离场释放模块', () => {
    const context = createCombatContext(ranged)
    try {
        context.prepare()
        expect(context.hasModule(UnitsModule)).toBe(true)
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
