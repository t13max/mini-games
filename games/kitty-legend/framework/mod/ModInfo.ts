import type {ModManifest} from './ModManifest.ts'

/**
 * 从目录或 ZIP 读取的完整扩展包. 解析阶段不执行代码.
 */
export interface ModInfo {
    /**
     * 已校验的扩展清单.
     */
    manifest: ModManifest

    /**
     * 等待装配的配置表.
     */
    tables: Map<string, unknown>

    /**
     * 仅外部代码包提供入口源码.
     */
    source?: string
}
