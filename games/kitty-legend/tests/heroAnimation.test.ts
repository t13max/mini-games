import {readFileSync} from 'node:fs'
import {Box3, Mesh, Texture, TextureLoader, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {expect, it, vi} from 'vitest'
import {CharacterActor, actions, type Motion} from '../web/render/CharacterActor.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'

// 保留真实骨骼, 顶点和形变. Node 无图像解码器, 只跳过贴图.
async function loadModelAsync(url: string) {
    const path = url.split('/characters/')[1]!.split('?')[0]!
    const bytes = readFileSync(new URL('../assets/characters/' + path, import.meta.url))
    const isBinary = path.endsWith('.glb')
    const length = isBinary ? bytes.readUInt32LE(12) : 0
    const data = JSON.parse((isBinary ? bytes.subarray(20, 20 + length) : bytes).toString())
    if (isBinary)
        data.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(28 + length).toString('base64')
    data.materials = data.materials?.map(() => ({}))
    return new GLTFLoader().parseAsync(JSON.stringify(data), '')
}

it('所有单位可加载骨架和武器并播放完整动作, 两把弓的弓弦朝后且随释放复位', async () => {
    vi.stubGlobal('self', globalThis)
    vi.stubGlobal('ProgressEvent', class {})
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(loadModelAsync)
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(new Texture())
    try {
        for (const unit of getVanillaTables().UnitTemplate) {
            const view = new CharacterActor()
            try {
                await view.load(unit.Id)
                for (const motion of Object.keys(actions) as Motion[]) {
                    view.play(motion)
                    view.update(0.2)
                    const head = new Vector3()
                    view.getHeadPosition(head)
                    expect(head.toArray().every(Number.isFinite), unit.Name).toBe(true)
                }
                view.play('待机')
                view.update(0.3)
                if ([1003, 1018, 1024, 1026, 1028, 1029].includes(unit.Id)) {
                    const right = view.actor.getObjectByName('handslotr')!
                    const gun = right.children[0]!
                    view.startAttack()
                    view.update(0.2)
                    view.actor.updateMatrixWorld(true)
                    const bounds = new Box3().setFromObject(gun, true)
                    expect(bounds.getCenter(new Vector3()).z, unit.Name).toBeGreaterThan(
                        right.getWorldPosition(new Vector3()).z
                    )
                    if (unit.Id === 1024) {
                        const left = view.actor.getObjectByName('handslotl')!
                        const blade = left.children[0]!
                        view.setBladeMode(true)
                        view.startAttack()
                        view.update(0.2)
                        expect(blade.parent).toBe(right)
                        expect(gun.visible).toBe(false)
                        view.setBladeMode(false)
                        expect(blade.parent).toBe(left)
                        expect(gun.visible).toBe(true)
                    }
                }
                if (unit.Id !== 1025 && unit.Id !== 1030) continue
                const socket = view.actor.getObjectByName('handslotl')!
                const bow = socket.getObjectByProperty('isMesh', true) as Mesh
                const string = bow.geometry.morphAttributes.position![0]!
                let index = 0
                for (let i = 1; i < string.count; i++)
                    if (Math.abs(string.getX(i)) > Math.abs(string.getX(index))) index = i
                for (const isInterrupted of [false, true]) {
                    view.startAttack()
                    view.update(0.3)
                    const point = bow.localToWorld(bow.getVertexPosition(index, new Vector3()))
                    expect(point.z).toBeLessThan(socket.getWorldPosition(new Vector3()).z - 0.6)
                    expect(bow.morphTargetInfluences![0]).toBe(1)
                    view.finishAttack(isInterrupted)
                    expect(bow.morphTargetInfluences![0]).toBe(0)
                    view.update(1.5)
                }
            } finally {
                view.dispose()
            }
        }
    } finally {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    }
}, 30000)
