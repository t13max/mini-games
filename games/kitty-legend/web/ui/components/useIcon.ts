import {computed, inject, provide, onUnmounted} from 'vue'
const ICONS = import.meta.glob<string>('../../../assets/{items,equipment,accessories,portraits,skills}/*.png', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})
const CACHE = Symbol('icons')

/**
 * 仅保留最近访问的图标, 避免切换页面后再次等待图片加载. 退出游戏时释放引用.
 */
export function provideIcons() {
    const images = new Map<string, HTMLImageElement>()
    provide(CACHE, images)
    onUnmounted(() => images.clear())
}

/**
 * 共享浏览器图片缓存, 只请求已进入界面的图标.
 */
export function useIcon(path: () => string) {
    const images = inject<Map<string, HTMLImageElement>>(CACHE)!
    return computed(() => {
        const url = ICONS['../../../assets/' + path() + '.png']
        if (!url) return
        let image = images.get(url)
        if (image) images.delete(url)
        else {
            image = new Image()
            image.src = url
        }
        images.set(url, image)
        if (images.size > 96) images.delete(images.keys().next().value!)
        return url
    })
}
