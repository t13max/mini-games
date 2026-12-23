import {MigrateOperation} from '../../Enums.ts'
import {ImpactBase} from './ImpactBase.ts'

/**
 * 转移或复制 Buff.
 * 创建 Buff 转移效果. Param1 为 0 目标转给施放者, 1 施放者转给目标, 2 目标复制给施放者, 3 施放者复制给目标, 4 首目标复制给其余目标. Param2 为 BuffPurpose, Param3 为数量, Param4 为可选 BuffTemplate ID, Param5 表示只处理可驱散 Buff.
 */
export class Impact_11_Migrate extends ImpactBase {
    /**
     * 执行 Buff 转移或复制.
     */
    override execute() {
        const {unit, action, targets, buffs} = this.execution
        const template = this.template
        const first = targets[0]!
        const operation = template.Param1
        if (operation === MigrateOperation.CopyToOthers) {
            if (targets.length > 1) buffs.transfer(first, targets.slice(1), action, template, false)
            return
        }
        for (const target of targets) {
            switch (operation) {
                case MigrateOperation.TransferToCaster:
                case MigrateOperation.CopyToCaster:
                    buffs.transfer(target, [unit], action, template, operation === MigrateOperation.TransferToCaster)
                    break
                case MigrateOperation.TransferToTarget:
                case MigrateOperation.CopyToTarget:
                    buffs.transfer(unit, [target], action, template, operation === MigrateOperation.TransferToTarget)
                    break
                default:
                    throw Error('Buff 转移操作类型无效 ' + operation)
            }
        }
    }
}
