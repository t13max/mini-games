import {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import type {Result} from '../../../gameplay/defines/Result.ts'

/**
 * 异常直接传递文本, 业务失败保留错误码.
 */
export type FailureMessage = string | Extract<Result<unknown>, {success: false}>

/**
 * 仅异常和程序错误需要在关闭弹窗时复制.
 */
export function shouldCopyFailure(message: FailureMessage) {
    if (typeof message === 'string') return !!message
    return (
        message.errorCode === ErrorCode.InternalError ||
        message.errorCode === ErrorCode.CombatFailed ||
        message.errorCode === ErrorCode.TemplateNotFound
    )
}
