import {UnitCombatStyle} from '../../gameplay/combat/unit/UnitCombatStyle.ts'
import {
    type Object3D,
    Quaternion,
    TextureLoader,
    SRGBColorSpace,
    MeshStandardMaterial,
    Box3,
    Vector3,
    AnimationClip,
    AnimationMixer,
    DirectionalLight,
    LoopOnce,
    MathUtils,
    SkinnedMesh,
    Mesh,
    Scene,
    Texture,
    Group,
    type AnimationAction
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import catalog from '../../assets/characters/catalog.json'

const urls = import.meta.glob<string>('../../assets/characters/*/*.{glb,gltf}', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})
const models = new Map(catalog.map(row => [row.id, row]))
// 召唤物与骷髅小兵使用同一套模型和武器.
models.set(9001, models.get(1011)!)

/**
 * 预览支持的单位模板 ID.
 */
export const ids = catalog.map(row => row.id)

/**
 * 预览清单中的单位编号.
 */
export type UnitId = (typeof ids)[number]

/**
 * 战斗回放只加载已经接入挂点和动作的角色.
 */
export function hasModel(id: number): id is UnitId {
    return models.has(id)
}

/**
 * 展示动作和原始动画名的对应关系.
 */
export const actions = {
    待机: 'Idle_A',
    移动: 'Running_A',
    攻击: 'Melee_1H_Attack_Slice_Diagonal',
    受击: 'Hit_A',
    死亡: 'Death_A'
}
/**
 * 可由预览按钮选择的动作.
 */
export type Motion = keyof typeof actions

/**
 * 预览和战斗共用的角色骨架, 挂件和动作.
 */
export class CharacterActor {
    /**
     * 角色模型与动画的根节点.
     */
    readonly actor = new Group()

    /**
     * 角色本体包围盒中心的离地高度.
     */
    bodyHeight = 1.2

    private readonly arms: {bone: Object3D; axis: Vector3; side: number; pose: Quaternion}[] = []

    private headBone!: Object3D

    private headOffset = 0

    private mixer = new AnimationMixer(this.actor)

    private current?: AnimationAction

    private bowString?: number[]

    private bladeMode?: (isActive: boolean) => void

    private animations = new Map<Motion, AnimationAction>()

    private disposed = false

    constructor(onIdle: () => void = () => {}) {
        this.mixer.addEventListener('finished', ({action}) => {
            if (action === this.current && action !== this.animations.get('死亡')) {
                this.play('待机')
                onIdle()
            }
        })
    }

    /**
     * 挂点名经过 GLTFLoader 清洗, 使用原节点名核对左右手.
     */
    async load(id: UnitId | 9001) {
        const loader = new GLTFLoader()
        const definition = models.get(id)
        if (!definition) throw Error('角色资源不存在 ' + id)
        const {large, style, hands} = definition
        const {default: clips} = await (large
            ? import('../../assets/animations/large.json')
            : import('../../assets/animations/medium.json'))
        if (this.disposed) return
        const files = [definition.model, ...hands.map(hand => hand.file)]
        const results = await Promise.allSettled(
            files.map(async file => {
                const url = urls['../../assets/characters/' + file]
                if (!url) throw Error('缺少模型文件 ' + file)
                return loader.loadAsync(url)
            })
        )
        for (const result of results) {
            if (result.status === 'fulfilled') this.actor.add(result.value.scene)
        }
        if (this.disposed) {
            releaseMeshes(this.actor)
            return
        }
        const scenes = results.map(result => {
            if (result.status === 'rejected') throw result.reason
            return result.value.scene
        })
        const model = scenes[0]!
        // 兽人掠夺者的原始 GLB 只声明材质名, 贴图随素材包单独提供.
        if (id === 1021) {
            const map = await new TextureLoader().loadAsync(
                new URL('../../assets/characters/orcraider/orc_texture_A.png', import.meta.url).href
            )
            if (this.disposed) {
                map.dispose()
                return
            }
            map.flipY = false
            map.colorSpace = SRGBColorSpace
            model.traverse(node => {
                if (
                    node instanceof Mesh &&
                    node.material instanceof MeshStandardMaterial &&
                    node.material.name === 'orc_texture_A'
                )
                    node.material.map = map
            })
        }
        // 无环境贴图时保留金属表面的漫反射, 避免金色盔甲背光一侧完全变黑.
        model.traverse(node => {
            if (node instanceof Mesh && node.material instanceof MeshStandardMaterial)
                node.material.metalness = Math.min(node.material.metalness, 0.52)
        })
        // 4GTN 缺少标准挂点, 补齐左右手节点供大型骨架动作绑定.
        if (id === 1016) {
            for (const side of ['r', 'l']) {
                const handBone = model.getObjectByName('hand' + side)
                if (!handBone) throw Error('4GTN 缺少手骨骼 ' + side)
                const socket = new Group()
                socket.name = 'handslot' + side
                socket.position.set(0, 0.2307, -0.138)
                socket.rotation.z = Math.PI / 2
                handBone.add(socket)
            }
        }
        for (const [index, hand] of hands.entries()) {
            const item = scenes[index + 1]!
            // 骷髅盗贼的弩沿用双手射击动作, 使用右手挂点.
            const side = id === 1018 ? 'r' : hand.side
            const bone = model.getObjectByProperty('name', 'handslot' + side)
            if (!bone) throw Error('缺少挂点 ' + side)
            if ((style === UnitCombatStyle.Rifle || id === 1018) && side === 'r') item.rotation.y = Math.PI / 2
            // 盾牌长轴为 Y. 弓的负 X 轴指向弓弦, 绕竖直长轴 Z 翻转后朝向射手.
            if (side === 'l' && /shield/i.test(hand.file)) item.rotation.z = -Math.PI / 2
            if (style === UnitCombatStyle.Bow) {
                item.rotation.z = Math.PI
                item.traverse(node => {
                    if (node instanceof Mesh && node.morphTargetDictionary?.Draw === 0)
                        this.bowString = node.morphTargetInfluences
                })
                if (!this.bowString) throw Error('弓缺少拉弦形变 ' + hand.file)
            }
            bone.add(item)
        }
        for (const side of ['l', 'r']) {
            const bone = model.getObjectByName('upperarm' + side)!
            const elbow = model.getObjectByName('lowerarm' + side)!
            this.arms.push({
                bone,
                axis: elbow.position.clone().normalize(),
                side: side === 'l' ? 1 : -1,
                pose: new Quaternion()
            })
        }
        this.actor.scale.setScalar(large ? 0.58 : 0.93)
        this.actor.traverse(node => {
            if (node instanceof Mesh) node.castShadow = true
        })
        const createAction = (name: string) => {
            const data = clips.find(clip => clip.name === name)
            if (!data) throw Error('缺少动画 ' + name)
            const clip = AnimationClip.parse({...data, uuid: MathUtils.generateUUID()} as Parameters<
                typeof AnimationClip.parse
            >[0])
            return this.mixer.clipAction(clip)
        }
        for (const motion of Object.keys(actions) as Motion[]) {
            let name = actions[motion]
            if (motion === '攻击') {
                if (large)
                    name =
                        style === UnitCombatStyle.DualWield
                            ? 'Melee_Dualwield_Slash'
                            : style === UnitCombatStyle.MeleeTwoHanded
                              ? 'Melee_2H_Attack'
                              : hands.length
                                ? 'Melee_1H_Slash'
                                : 'Melee_Unarmed_Punch'
                else if (style === UnitCombatStyle.MeleeTwoHanded) name = 'Melee_2H_Attack_Slice'
                else if (style === UnitCombatStyle.DualWield) name = 'Melee_Dualwield_Attack_Stab'
                else if (style === UnitCombatStyle.CrossbowTwoHanded || style === UnitCombatStyle.Rifle)
                    name = 'Ranged_2H_Shoot'
                else if (style === UnitCombatStyle.Bow) name = 'Ranged_Bow_Release'
                else if (style === UnitCombatStyle.Staff || style === UnitCombatStyle.Wand)
                    name = id === 1035 ? 'Ranged_Magic_Raise' : 'Ranged_Magic_Shoot'
                else if (!hands.length) name = 'Melee_Unarmed_Attack_Punch_A'
            }
            if (motion === '待机' && (style === UnitCombatStyle.Rifle || style === UnitCombatStyle.CrossbowTwoHanded))
                name = 'Ranged_2H_Aiming'
            if (motion === '待机' && style === UnitCombatStyle.Bow) name = 'Ranged_Bow_Idle'
            this.animations.set(motion, createAction(name))
        }
        if (id === 1024) {
            const blade = scenes[hands.findIndex(hand => hand.side === 'l') + 1]!
            const rifle = scenes[hands.findIndex(hand => hand.side === 'r') + 1]!
            const left = blade.parent!
            const right = rifle.parent!
            const shoot = this.animations.get('攻击')!
            const aim = this.animations.get('待机')!
            const slash = createAction(actions.攻击)
            const idle = createAction(actions.待机)
            this.bladeMode = isActive => {
                const isIdle = this.current === this.animations.get('待机')
                rifle.visible = !isActive
                const socket = isActive ? right : left
                socket.add(blade)
                this.animations.set('攻击', isActive ? slash : shoot)
                this.animations.set('待机', isActive ? idle : aim)
                if (isIdle) this.play('待机')
            }
        }
        this.play('待机')
        this.update(0)
        this.actor.updateMatrixWorld(true)
        const bounds = new Box3().setFromObject(model, true)
        this.bodyHeight = bounds.getCenter(new Vector3()).y
        this.headBone = model.getObjectByName('head')!
        this.headOffset = bounds.max.y - this.headBone.getWorldPosition(new Vector3()).y
    }

    /**
     * 用待机时头骨到模型顶部的距离校准血条, 移动和跳跃时跟随骨骼.
     */
    getHeadPosition(target: Vector3) {
        this.headBone.getWorldPosition(target)
        target.y += this.headOffset
    }

    /**
     * 更新骨骼动画.
     */
    update(seconds: number) {
        this.mixer.update(seconds)
    }

    /**
     * 在待机姿势上向外举臂, 按肘关节方向适配两种骨架.
     */
    cheer(weight: number) {
        for (const {bone, axis, side, pose} of this.arms) {
            pose.copy(bone.quaternion)
            const direction = new Vector3(side * 0.72, 1, 0.18).normalize()
            direction.applyQuaternion(bone.parent!.getWorldQuaternion(new Quaternion()).invert())
            const rotation = new Quaternion().setFromUnitVectors(axis.clone().applyQuaternion(pose), direction)
            bone.quaternion.slerp(rotation.multiply(pose), weight)
        }
    }

    /**
     * 绘制后归还骨骼控制权, 避免修改下一帧的混合基准.
     */
    restorePose() {
        for (const {bone, pose} of this.arms) bone.quaternion.copy(pose)
    }

    /**
     * 太空游侠在光剑期间用右手挥剑, 结束后恢复持枪.
     */
    setBladeMode(isActive: boolean) {
        this.bladeMode?.(isActive)
    }

    /**
     * 放箭动作从满弓开始, 等待战报确认释放后再松弦.
     */
    startAttack() {
        this.play('攻击')
        if (this.bowString) {
            this.current!.paused = true
            this.bowString[0] = 1
        }
    }

    /**
     * 释放或中断时结束蓄力, 不影响已切换的移动和死亡动作.
     */
    finishAttack(isInterrupted: boolean) {
        if (this.current !== this.animations.get('攻击')) return
        if (isInterrupted) this.play('待机')
        else if (this.bowString) {
            this.bowString[0] = 0
            this.current!.paused = false
        }
    }

    /**
     * 移动和待机循环播放, 死亡停在最后一帧.
     */
    play(motion: Motion) {
        const next = this.animations.get(motion)
        if (!next) throw Error('动作未加载')
        if (this.bowString) this.bowString[0] = 0
        if (this.current !== next) this.current?.fadeOut(0.12)
        next.reset()
        if (motion !== '移动' && motion !== '待机') {
            next.setLoop(LoopOnce, 1)
            next.clampWhenFinished = true
        }
        if (this.current && this.current !== next) next.fadeIn(0.12)
        next.play()
        this.current = next
    }

    /**
     * 释放模型与动画资源.
     */
    dispose() {
        this.disposed = true
        this.mixer.stopAllAction()
        this.mixer.uncacheRoot(this.actor)
        releaseMeshes(this.actor)
    }
}

/**
 * 释放场景持有的几何体, 骨骼和纹理.
 */
export function releaseMeshes(root: Group | Scene) {
    root.traverse(node => {
        if (node instanceof DirectionalLight) node.shadow.dispose()
        if (!(node instanceof Mesh)) return
        node.geometry.dispose()
        if (node instanceof SkinnedMesh) node.skeleton.dispose()
        for (const material of [node.material].flat()) {
            for (const value of Object.values(material)) {
                if (value instanceof Texture) {
                    value.dispose()
                    value.image?.close?.()
                }
            }
            material.dispose()
        }
    })
    root.clear()
}
