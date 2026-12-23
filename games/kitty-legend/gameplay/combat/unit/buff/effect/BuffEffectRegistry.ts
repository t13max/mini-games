import {ServiceBase} from '../../../../../framework/service/ServiceBase.ts'
import type {BuffEffectTemplate} from '../../../../template/Templates.ts'
import type {BuffEffectBase, BuffEffectHost} from './BuffEffectBase.ts'

/**
 * 创建增益效果实例的工厂.
 */
export type BuffEffectFactory = (template: BuffEffectTemplate, host: BuffEffectHost) => BuffEffectBase

/**
 * Buff 效果注册中心. 每套配置独立维护工厂, 避免 MOD 注册泄漏到其他战斗.
 */
export class BuffEffectRegistry extends ServiceBase {
    private readonly factories = new Map<string, BuffEffectFactory>()

    /**
     * 注册效果工厂. 键沿用原版不区分大小写的规则.
     */
    register(key: string, factory: BuffEffectFactory) {
        this.factories.set(key.toLowerCase(), factory)
    }

    /**
     * 创建独立的效果实例.
     */
    create(key: string, template: BuffEffectTemplate, host: BuffEffectHost) {
        const factory = this.factories.get((key || 'game:default').toLowerCase())
        if (!factory) throw Error('未注册的 Buff 效果 ' + key + ', 模板 ' + template.Id)
        return factory(template, host)
    }

    /**
     * 清空本场注册.
     */
    clear() {
        this.factories.clear()
    }

    /**
     * 清空增益效果注册.
     */
    override shutdown() {
        this.clear()
    }
}
