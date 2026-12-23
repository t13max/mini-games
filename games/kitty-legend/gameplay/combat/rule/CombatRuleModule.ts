import {CombatModuleBase} from '../CombatModuleBase.ts'
import type {CombatModeType, ICombatObjectiveRule, ICombatRule} from './CombatRuleTypes.ts'
import {FactionRule} from './CombatRules.ts'

/**
 * 管理一场战斗中按玩法组合的规则.
 */
export class CombatRuleModule extends CombatModuleBase {
    private readonly rules: ICombatRule[]

    private readonly objectiveRule: ICombatObjectiveRule

    private initialized = 0

    constructor(readonly modeType: CombatModeType, rules: readonly ICombatRule[]) {
        super()
        this.rules = [...rules].sort(
            (a, b) =>
                a.order - b.order ||
                (a.constructor.name < b.constructor.name ? -1 : a.constructor.name > b.constructor.name ? 1 : 0)
        )
        const objectives = this.rules.filter(
            (rule): rule is ICombatObjectiveRule => 'evaluate' in rule && typeof rule.evaluate === 'function'
        )
        if (objectives.length !== 1) throw Error('每场战斗必须有且仅有一条胜负规则')
        this.objectiveRule = objectives[0]!
    }

    /**
     * 挂载规则并初始化规则状态.
     */
    override initialize() {
        if (this.initialized) return
        try {
            for (const rule of this.rules) {
                rule.onAttach(this)
                this.initialized++
                rule.initialize()
            }
        } catch (error) {
            this.destroy()
            throw error
        }
    }

    /**
     * 按稳定顺序推进玩法规则.
     */
    override tick(deltaTime: number) {
        for (const rule of this.rules) rule.tick(deltaTime)
    }

    /**
     * 逆序销毁全部玩法规则.
     */
    override destroy() {
        while (this.initialized) this.rules[--this.initialized]!.destroy()
    }

    /**
     * 查询指定类型的规则.
     */
    getRule<T extends ICombatRule>(type: abstract new (...args: never[]) => T) {
        return this.rules.find((rule): rule is T => rule instanceof type)
    }

    /**
     * 查询两个阵营的关系.
     */
    getRelation(sourceFactionId: number, targetFactionId: number) {
        return this.getRule(FactionRule)!.getRelation(sourceFactionId, targetFactionId)
    }

    /**
     * 尝试生成战斗结果.
     */
    evaluateResult() {
        return this.objectiveRule.evaluate()
    }
}
