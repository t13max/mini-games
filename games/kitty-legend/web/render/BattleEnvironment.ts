import {Box3, Group} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {releaseMeshes} from './CharacterActor.ts'

const urls = import.meta.glob<string>('../../assets/scenes/*/*.gltf', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})

/**
 * 战场后沿的静态布景. 场景随当前回放加载, 不参与碰撞和战斗计算.
 */
export class BattleEnvironment extends Group {
    private disposed = false

    /**
     * 按场景类型加载环境模型.
     */
    async loadAsync(dungeonId: number, team: boolean) {
        const forest = dungeonId >= 10001 && dungeonId < 10101
        const loader = new GLTFLoader()
        const x = team ? 4 : 3
        const z = team ? -4 : -2.7
        const place = async (name: string, left: number, depth: number, height: number) => {
            const url = urls['../../assets/scenes/' + (forest ? 'forest/' : 'dungeon/') + name + '.gltf']
            if (!url) throw Error('缺少场景模型 ' + name)
            const {scene} = await loader.loadAsync(url)
            if (this.disposed) return releaseMeshes(scene)
            const bounds = new Box3().setFromObject(scene)
            const scale = height / (bounds.max.y - bounds.min.y)
            const group = new Group()
            group.add(scene)
            group.scale.setScalar(scale)
            group.position.set(
                left - ((bounds.min.x + bounds.max.x) * scale) / 2,
                -bounds.min.y * scale,
                depth - ((bounds.min.z + bounds.max.z) * scale) / 2
            )
            this.add(group)
        }
        await Promise.all(
            forest
                ? [
                      place('Tree_1_A_Color1', -x, z, 2.8),
                      place('Tree_2_A_Color1', x, z, 2.5),
                      place('Bush_1_A_Color1', -x + 1, z, 0.8),
                      place('Bush_2_B_Color1', x - 1, z, 0.7)
                  ]
                : [
                      place('pillar_decorated', -x, z, 2.4),
                      place('torch_lit', x, z, 2),
                      place('crates_stacked', x - 0.8, z, 0.9),
                      place('barrel_large', -x + 0.8, z, 0.8),
                      place('banner_shield_blue', -x - 1, z, 1.9),
                      place('banner_shield_red', x + 1, z, 1.9)
                  ]
        )
    }

    /**
     * 已挂载的网格由 BattleView 随场景释放, 这里只标记延迟返回的资源.
     */
    dispose() {
        this.disposed = true
    }
}
