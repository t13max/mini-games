import {zipSync, strToU8} from 'fflate'
import manifest from '../example-mods/amber/mod.json'
import items from '../example-mods/amber/tables/ItemTemplate.json'
import skills from '../example-mods/amber/tables/SkillTemplate.json'

/**
 * 测试时在内存生成 ZIP, 目录读取和压缩包读取使用相同配置.
 */
export function createTestArchive() {
    return zipSync({
        'mod.json': strToU8(JSON.stringify(manifest)),
        'tables/ItemTemplate.json': strToU8(JSON.stringify(items)),
        'tables/SkillTemplate.json': strToU8(JSON.stringify(skills))
    })
}

/**
 * 通过日志验证实际构建产物能加载包内的 TS 入口.
 */
export const TEST_MOD_SOURCE = `
export default function({ModBase}) {
    const label: string = '入口验证'
    return class extends ModBase {
        initialize() { this.log(label + '启动') }
        shutdown() { this.log(label + '关闭') }
    }
}
`
