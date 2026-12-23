import {UnitRigSize} from '../../gameplay/combat/unit/UnitRigSize.ts'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {posix, join} from 'node:path'
import {AnimationClip} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {indexModelsAsync, readAssetAsync} from './KayKitSource.ts'
import units from '../../mods/vanilla/tables/UnitTemplate.json'

const assets = new URL('../../assets/', import.meta.url)

const args = process.argv.slice(2)
const check = args.includes('--check')
const input = args.find(arg => arg !== '--check') ?? process.env.KAYKIT_ROOT
if (!input) throw Error('请提供 KayKit Collection v6 目录或设置 KAYKIT_ROOT')
const root = input
const sources = await indexModelsAsync(root)

async function outputAsync(url: URL, data: string | Uint8Array) {
    if (check) {
        if (!Buffer.from(data).equals(await readFile(url))) throw Error('素材内容不一致 ' + url.pathname)
        return
    }
    await mkdir(new URL('./', url), {recursive: true})
    await writeFile(url, data)
}

await outputAsync(new URL('KayKit-License.txt', assets), await readFile(join(root, 'License.txt')))

function findAsset(original: string, model = '') {
    const stem = posix.parse(original).name.toLowerCase()
    const matches = [...sources.keys()].filter(
        path =>
            posix
                .basename(path)
                .replace(/(\.glb|\.gltf)+$/gi, '')
                .toLowerCase() === stem
    )
    // 不同月度素材可能有同名武器. 优先使用与模型同一包的文件.
    const pack = model
        .split('/')
        .slice(0, model.includes('Mystery Monthly') ? 2 : 1)
        .join('/')
    const candidates = matches.length > 1 ? matches.filter(path => path.startsWith(pack + '/')) : matches
    if (candidates.length !== 1) throw Error('素材无法唯一匹配 ' + original + ' ' + matches.join(', '))
    return candidates[0]!
}

async function exportAssetAsync(path: string, folder: string) {
    const name = posix.basename(path)
    const dest = new URL(folder + '/' + name, assets)
    const bytes = await readAssetAsync(root, path)
    if (name === 'OrcRaider.glb') {
        const texture = [...sources.keys()].find(item => item.endsWith('/textures/orc_texture_A.png'))
        if (!texture) throw Error('缺少兽人贴图')
        await outputAsync(new URL(folder + '/orc_texture_A.png', assets), await readAssetAsync(root, texture))
    }
    if (path.endsWith('.glb')) await outputAsync(dest, bytes)
    else {
        // 武器和场景引用的 bin 和贴图改为内嵌, 避免 Vite 改名后相对路径失效.
        const doc = JSON.parse(new TextDecoder().decode(bytes))
        for (const item of [...(doc.buffers ?? []), ...(doc.images ?? [])]) {
            if (!item.uri || item.uri.startsWith('data:')) continue
            const key = posix.join(posix.dirname(path), decodeURIComponent(item.uri))
            const data = await readAssetAsync(root, path, key)
            item.uri =
                'data:' +
                (item.mimeType ?? 'application/octet-stream') +
                ';base64,' +
                Buffer.from(data).toString('base64')
        }
        await outputAsync(dest, JSON.stringify(doc))
    }
    return posix.basename(folder) + '/' + name
}

const folders = new Map<number, string>([
    [1001, 'knight'],
    [1002, 'golem'],
    [1009, 'barbarian'],
    [1010, 'warrior'],
    [1017, 'rogue'],
    [1028, 'marksman'],
    [1035, 'necromancer'],
    [1040, 'druid'],
    [1011, 'minion'],
    [1019, 'ninja'],
    [1025, 'ranger'],
    [1034, 'mage'],
    [1018, 'skeleton-rogue'],
    [1033, 'wizard']
])
const catalog = []
for (const unit of units.filter(row => row.Id !== 9001)) {
    const path = findAsset(unit.Model)
    const folder = 'characters/' + (folders.get(unit.Id) ?? posix.parse(path).name.toLowerCase().replaceAll('_', '-'))

    const model = await exportAssetAsync(path, folder)
    const hands = []
    for (const [side, original] of [
        ['l', unit.LeftHandModel],
        ['r', unit.RightHandModel]
    ] as const) {
        if (!original) continue
        const file = await exportAssetAsync(findAsset(original, path), folder)
        hands.push({side, file})
    }
    catalog.push({id: unit.Id, model, hands, large: unit.RigSize === UnitRigSize.Large, style: unit.CombatStyle})
}
await outputAsync(new URL('characters/catalog.json', assets), JSON.stringify(catalog, null, 2) + '\n')

for (const file of [
    'pillar_decorated',
    'barrel_large',
    'crates_stacked',
    'torch_lit',
    'banner_shield_red',
    'banner_shield_blue'
]) {
    await exportAssetAsync(findAsset(file + '.gltf', 'KayKit Dungeon Remastered 1.1'), 'scenes/dungeon')
}

for (const file of ['Tree_1_A_Color1', 'Tree_2_A_Color1', 'Bush_1_A_Color1', 'Bush_2_B_Color1']) {
    await exportAssetAsync(findAsset(file + '.gltf'), 'scenes/forest')
}

// 按骨架规格共享动作.

const loader = new GLTFLoader()
for (const rig of ['Rig_Medium', 'Rig_Large']) {
    const large = rig === 'Rig_Large'
    const clips = []
    for (const [pack, names] of Object.entries({
        General: ['Idle_A', 'Hit_A', 'Death_A'],
        MovementBasic: ['Running_A'],
        CombatRanged: large
            ? []
            : [
                  'Ranged_Bow_Idle',
                  'Ranged_Bow_Release',
                  'Ranged_2H_Aiming',
                  'Ranged_2H_Shoot',
                  'Ranged_Magic_Raise',
                  'Ranged_Magic_Shoot'
              ],
        CombatMelee: large
            ? ['Melee_Dualwield_Slash', 'Melee_1H_Slash', 'Melee_2H_Attack', 'Melee_Unarmed_Punch']
            : [
                  'Melee_1H_Attack_Slice_Diagonal',
                  'Melee_Dualwield_Attack_Stab',
                  'Melee_2H_Attack_Slice',
                  'Melee_Unarmed_Attack_Punch_A'
              ]
    })) {
        if (!names.length) continue
        const path = findAsset(rig + '_' + pack + '.glb', 'KayKit Character Animations 1.1')
        const {animations} = await loader.parseAsync(new Uint8Array(await readAssetAsync(root, path)).buffer, '')
        for (const name of names) {
            const clip = AnimationClip.findByName(animations, name)
            if (!clip) throw Error('缺少动作 ' + name)
            // 不输出 Three.js 临时生成的随机 UUID, 重复生成时文件内容稳定.
            const {uuid, ...data} = AnimationClip.toJSON(clip.optimize())
            clips.push(data)
        }
    }
    await outputAsync(
        new URL(large ? 'animations/large.json' : 'animations/medium.json', assets),
        JSON.stringify(clips)
    )
}
console.log((check ? '已校验 ' : '已生成 ') + catalog.length + ' 套角色模型及挂件')

console.log(check ? '素材校验通过' : '已导出素材')
