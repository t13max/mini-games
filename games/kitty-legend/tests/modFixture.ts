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
