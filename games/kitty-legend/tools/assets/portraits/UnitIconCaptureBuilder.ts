import {Scene, DirectionalLight, HemisphereLight, OrthographicCamera, Box3, Vector3, WebGLRenderer} from 'three'
import {CharacterActor} from '../../../web/render/CharacterActor.ts'
import catalog from '../../../assets/characters/catalog.json'

type Framing = {yaw?: number; zoom?: number; x?: number; y?: number; time?: number}

const overrides: Record<number, Framing> = {
    1001: {zoom: 0.91, y: 0.06},
    1004: {zoom: 0.66, y: 0.18},
    1006: {zoom: 0.88, y: 0.09},
    1009: {zoom: 0.91, y: 0.075},
    1010: {zoom: 0.86, y: 0.13},
    1016: {zoom: 0.91, y: -0.07},
    1018: {zoom: 0.91, y: 0.05},
    1029: {zoom: 0.84, y: 0.17},
    1033: {zoom: 0.83, y: 0.14},
    1034: {zoom: 0.65, y: 0.34},
    1036: {zoom: 0.86, y: 0.12},
    1040: {zoom: 0.72, y: 0.23},
    1041: {zoom: 0.88, y: 0.1},
    1046: {zoom: 0.9, y: -0.13}
}

/**
 * 离线拍摄透明底单位头像. 头骨提供定位基准, 头部网格限定取景范围.
 */
export async function captureAsync() {
    const renderer = new WebGLRenderer({alpha: true, antialias: true, preserveDrawingBuffer: true})
    renderer.setSize(256, 256)
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 25)
    const scene = new Scene()
    const key = new DirectionalLight(0xffeccf, 2.35)
    key.position.set(-4, 5, 4)
    const rim = new DirectionalLight(0xffe7aa, 3)
    rim.position.set(2, 4, -4)
    scene.add(key, rim, new HemisphereLight(0xfffaff, 0xacaccd, 1.85))
    const images: {id: number; data: string}[] = []
    try {
        for (const {id, large, hands} of catalog) {
            const unit = new CharacterActor()
            const {yaw = -0.28, zoom = 1, x = 0, y = 0, time = 0.15} = overrides[id] ?? {}
            try {
                await unit.load(id)
                scene.add(unit.actor)
                unit.actor.rotation.y = yaw
                unit.update(time)
                scene.updateMatrixWorld(true)
                const head = unit.actor.getObjectByName('head')
                if (!head) throw Error('缺少头骨 ' + id)
                const focus = head.getWorldPosition(new Vector3())
                const bounds = new Box3()
                unit.actor.traverse(node => {
                    if (/^handslot/.test(node.name) && hands.length) node.visible = false
                    if (/_Head$/i.test(node.name)) bounds.expandByObject(node, true)
                })
                const size = bounds.getSize(new Vector3())
                let extent = large ? 1.36 : 1.14
                if (!bounds.isEmpty() && size.y > 0.18 && size.y < 1.4) {
                    bounds.getCenter(focus)
                    extent = Math.max(0.96, size.y * 1.77, size.x * 1.27)
                    focus.y -= extent * 0.09
                } else focus.y += large ? 0.17 : 0.21
                focus.x += x
                focus.y += y
                camera.position.copy(focus).add(new Vector3(0, 0.65, 6))
                camera.lookAt(focus)
                camera.zoom = (2 * zoom) / extent
                camera.updateProjectionMatrix()
                renderer.render(scene, camera)
                images.push({id, data: renderer.domElement.toDataURL('image/png').split(',')[1]!})
            } finally {
                scene.remove(unit.actor)
                unit.dispose()
            }
        }
        return images
    } finally {
        renderer.dispose()
    }
}
