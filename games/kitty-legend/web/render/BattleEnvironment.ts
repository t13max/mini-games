import {
    Box3,
    BoxGeometry,
    CircleGeometry,
    Color,
    CylinderGeometry,
    DirectionalLight,
    Fog,
    Group,
    HemisphereLight,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshStandardMaterial,
    PointLight,
    RingGeometry,
    Scene
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {releaseMeshes} from './CharacterActor.ts'

const URLS = import.meta.glob<string>('../../assets/scenes/*/*.gltf', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})

const PALETTES = new Map([
    [1, {sky: 0xadcfc0, ground: 0x79984d, floor: 0xc6a76d, trim: 0xe4c787, sun: 0xffedba}],
    [2, {sky: 0x393449, ground: 0x444153, floor: 0x827988, trim: 0xd39858, sun: 0xffba76}],
    [3, {sky: 0x63748d, ground: 0x415957, floor: 0x70817d, trim: 0x9cbebb, sun: 0xb6cbff}],
    [4, {sky: 0xffd6a4, ground: 0x9e735c, floor: 0xe1c090, trim: 0xa55738, sun: 0xffe4b2}]
])

/**
 * 战斗和预览共用的布景. 所有装饰都在逻辑战场之外独立渲染.
 */
export class BattleEnvironment extends Group {
    private isDisposed = false

    /**
     * 按副本配置铺设地面, 再按模型分组加载和复用.
     */
    async loadAsync(scene: Scene, sceneId: number, isTeam: boolean) {
        const palette = PALETTES.get(sceneId)
        if (!palette) throw Error('缺少战斗场景 ' + sceneId)
        scene.background = new Color(palette.sky)
        const distance = isTeam ? 15 : 12
        scene.fog = new Fog(palette.sky, distance + 3, distance + 13)
        const sun = new DirectionalLight(palette.sun, 2.5)
        sun.position.set(-5, 9, 4)
        sun.castShadow = true
        sun.shadow.mapSize.set(1024, 1024)
        sun.shadow.normalBias = 0.018
        Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9})
        sun.shadow.camera.updateProjectionMatrix()
        this.add(sun, new HemisphereLight(palette.sky, 0xc7a5a0, sceneId === 2 ? 3.3 : 2.1))
        const radius = isTeam ? 6.5 : 4.2
        const base = new Mesh(new CylinderGeometry(24, 24, 0.3, 48), new MeshStandardMaterial({color: palette.ground}))
        base.position.y = -0.23
        base.receiveShadow = true
        this.add(base)
        if (sceneId === 2 || sceneId === 4) {
            const tiles = new InstancedMesh(new BoxGeometry(1.18, 0.1, 1.18), new MeshStandardMaterial(), 17 * 17)
            let index = 0
            for (let x = -8; x <= 8; x++) {
                for (let z = -8; z <= 8; z++) {
                    tiles.setMatrixAt(index, new Matrix4().makeTranslation(x * 1.2, -0.055, z * 1.2))
                    tiles.setColorAt(
                        index++,
                        new Color(palette.floor).multiplyScalar(0.78 + 0.12 * Math.sin(x * 12 + z * 7))
                    )
                }
            }
            tiles.receiveShadow = true
            this.add(tiles)
        } else {
            const clearing = new Mesh(
                new CylinderGeometry(radius, radius + 0.18, 0.09, 24),
                new MeshStandardMaterial({color: palette.floor})
            )
            clearing.position.y = -0.045
            clearing.receiveShadow = true
            this.add(clearing)
        }
        // 林地和墓园铺散落的碎石, 石砖场地用菱形镶边和中心星纹.
        const isStone = sceneId === 2 || sceneId === 4
        const count = isStone ? 40 : 140
        const details = new InstancedMesh(new CircleGeometry(1, isStone ? 4 : 6), new MeshStandardMaterial(), count)
        for (let i = 0; i < count; i++) {
            const angle = isStone ? (i * Math.PI) / (i < 32 ? 16 : 4) : i * 2.4
            const r = isStone
                ? i < 32
                    ? radius * 0.89
                    : radius * 0.17
                : radius * (0.45 + 0.54 * Math.abs(Math.cos(i * 5.2)))
            const length = isStone ? (i < 32 ? 0.14 : radius * 0.15) : 0.13 + 0.08 * Math.cos(i)
            const transform = new Matrix4().makeRotationY(-angle).multiply(new Matrix4().makeRotationX(-Math.PI / 2))
            transform.multiply(new Matrix4().makeScale(length, isStone ? 0.09 : 0.055, 1))
            transform.setPosition(Math.cos(angle) * r, 0.002, Math.sin(angle) * r)
            details.setMatrixAt(i, transform)
            details.setColorAt(
                i,
                new Color(isStone ? palette.trim : palette.floor).multiplyScalar(isStone ? 1 : 1 + 0.22 * Math.sin(i))
            )
        }
        details.receiveShadow = true
        this.add(details)
        for (const r of isStone ? [radius * 0.32, radius * 0.86, radius * 0.92] : [radius * 0.86]) {
            const ring = new Mesh(new RingGeometry(r, r + 0.045, 48), new MeshStandardMaterial({color: palette.trim}))
            ring.rotation.x = -Math.PI / 2
            ring.position.y = 0.003
            ring.receiveShadow = true
            this.add(ring)
        }

        const layout = new Map<string, [number, number, number, number][]>()
        const place = (path: string, x: number, z: number, height: number, yaw = 0) => {
            const spots = layout.get(path) ?? []
            spots.push([x, z, height, yaw])
            layout.set(path, spots)
        }
        const back = isTeam ? -5 : -3.4
        const side = isTeam ? 5.7 : 3.9
        if (sceneId === 3) place('graveyard/arch_gate', 0, back - 1, 3.4)
        if (sceneId === 1) place('dungeon/crates_stacked', -2, back, 1)
        for (const sign of [-1, 1]) {
            const x = side * sign
            if (sceneId === 1) {
                for (let i = 0; i < 6; i++)
                    place(
                        i % 2 ? 'forest/Tree_1_A_Color1' : 'forest/Tree_2_A_Color1',
                        sign * (i * 2 + 0.9),
                        back - 2 - (i % 3),
                        3.6 + (i % 3),
                        i
                    )
                place('forest/Tree_1_A_Color1', x, back, 3.5, sign)
                place('forest/Bush_1_A_Color1', x * 0.78, back + 0.4, 0.85)
                place('forest/Bush_2_B_Color1', x * 1.32, 1, 1.1)
                place('forest/Bush_1_A_Color1', x * 1.16, 2.6, 0.72, sign)
                place('forest/Tree_2_A_Color1', x * 1.65, 0.8, 3.2, sign)
                place('dungeon/barrel_large', sign * 2.8, back, 0.8)
            } else if (sceneId === 3) {
                place('graveyard/tree_dead_large', x, back - 1, 4.4, sign * 0.6)
                place('graveyard/fence_broken', x * 0.86, back, 1.4)
                place('graveyard/pumpkin_orange', x * 0.82, back + 0.6, 0.48)
                for (let i = 0; i < 5; i++)
                    place(
                        'graveyard/gravestone',
                        sign * (2 + i * 1.45),
                        back - 1 - (i % 2),
                        1 + (i % 3) * 0.25,
                        sign * i * 0.23
                    )
            } else {
                for (let i = 0; i < 4; i++) {
                    if (sceneId === 2) place('dungeon/wall_archedwindow_gated', sign * (1.5 + i * 3), back - 1.8, 3.2)
                    else place('dungeon/stairs_wide', sign * (1.8 + i * 3.6), back - 2.6, 1.65)
                }
                place('dungeon/pillar_decorated', x, back, 3.4)
                place('dungeon/banner_shield_' + (sign < 0 ? 'blue' : 'red'), x, back + 0.55, 2.4)
                if (sceneId === 4) {
                    place('dungeon/pillar_decorated', x * 1.55, back + 1.3, 2.7)
                    place('dungeon/banner_shield_' + (sign < 0 ? 'blue' : 'red'), x * 1.55, back + 1.85, 1.9)
                }
                if (sceneId === 2) place('dungeon/crates_stacked', x * 1.36, back + 1, 1.1)
            }
            if (sceneId === 1 || sceneId === 3) {
                for (let i = 0; i < 8; i++) {
                    const offset = sign * (side + 0.8 + Math.sin(i * 4 + sign) * 0.45)
                    place('forest/Grass_1_A_Color1', offset, i - 3, 0.28 + (i % 3) * 0.09, i)
                    if (i % 3 === 0)
                        place('forest/Rock_1_A_Color1', offset + sign * 0.62, i - 3, 0.28 + i * 0.035, i + sign)
                }
            }
            const torchX = sign * (sceneId === 1 ? 1.35 : side - 1.3)
            place('dungeon/torch_lit', torchX, back, 1.55)
            const fire = new PointLight(0xff923a, 7, 3.6)
            fire.position.set(torchX, 1.5, back + 0.35)
            this.add(fire)
        }
        if (sceneId === 2) place('dungeon/wall_arched', 0, back - 1, 3.6)
        const loader = new GLTFLoader()
        await Promise.all(
            [...layout].map(async ([path, spots]) => {
                const url = URLS['../../assets/scenes/' + path + '.gltf']
                if (!url) throw Error('缺少场景模型 ' + path)
                const {scene: model} = await loader.loadAsync(url)
                if (this.isDisposed) return releaseMeshes(model)
                const bounds = new Box3().setFromObject(model)
                model.position.x -= (bounds.min.x + bounds.max.x) / 2
                model.position.y -= bounds.min.y
                model.position.z -= (bounds.min.z + bounds.max.z) / 2
                model.traverse(node => {
                    if (node instanceof Mesh) node.castShadow = node.receiveShadow = true
                })
                for (const [x, z, height, yaw] of spots) {
                    const group = new Group()
                    group.add(model.clone())
                    group.rotation.y = yaw
                    group.scale.setScalar(height / (bounds.max.y - bounds.min.y))
                    group.position.set(x, -0.04, z)
                    this.add(group)
                }
            })
        )
    }

    /**
     * 释放批量绘制缓冲和场景资源, 阻止迟到的模型被挂载.
     */
    dispose() {
        this.isDisposed = true
        for (const node of this.children) if (node instanceof InstancedMesh) node.dispose()
        releaseMeshes(this)
        this.removeFromParent()
    }
}
