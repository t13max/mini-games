import type {Result} from '../service/Result.ts'
import type {RewardInfo} from './RewardContracts.ts'

/**
 * GM 命令请求.
 */
export interface ExecuteGmReq {
    /**
     * 完整命令文本.
     */
    commandLine: string
}

/**
 * GM 命令响应.
 */
export interface ExecuteGmResp {
    /**
     * 执行的命令文本.
     */
    CommandLine: string

    /**
     * 实际执行的完整 GM 命令名.
     */
    Command: string

    /**
     * 命令执行后返回的结构化业务数据.
     */
    Data: unknown
}

/**
 * 获取 GM 命令列表请求.
 */
export interface GetGmCommandsReq {}

/**
 * 获取 GM 命令列表响应.
 */
export interface GetGmCommandsResp {
    /**
     * 全部已注册 GM 命令.
     */
    Commands: GmCommandHelpInfo[]
}

/**
 * 发放全部测试资源请求.
 */
export interface GrantAllGmReq {
    /**
     * 每种道具至少持有的数量.
     */
    itemCount: number
}

/**
 * 发放全部测试资源响应.
 */
export interface GrantAllGmResp {
    /**
     * 本次新增角色数量.
     */
    AddedUnitCount: number

    /**
     * 设置的道具种类数量.
     */
    ItemTypeCount: number

    /**
     * 每种道具的目标持有数量.
     */
    ItemCount: number
}

/**
 * GM 命令帮助响应.
 */
export interface GmCommandHelpInfo {
    /**
     * 完整命令名.
     */
    Command: string

    /**
     * 命令简写.
     */
    Alias: string

    /**
     * 命令功能说明.
     */
    Description: string

    /**
     * 命令用法.
     */
    Usage: string
}

/**
 * 内置或扩展 GM 命令的业务返回值.
 */
export type GmData = string | number | boolean | object

/**
 * 事务内部传递的命令结果. 附带的奖励在提交后才通知监听者.
 */
export type GmCommandResult = Result<GmData> & {reward?: RewardInfo}
