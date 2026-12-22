import type {FailureCode} from '../defines/ErrorCode.ts'

/**
 * 业务调用结果. 成功时返回数据, 失败时保留错误码和原因.
 */
export type Result<T> =
    | {success: true; data: T}
    | {
          success: false
          errorCode: FailureCode
          message: string
      }

/**
 * 保留失败分支的具体错误码, 供调用方区分失败原因.
 */
export function fail<T extends FailureCode>(errorCode: T, message: string) {
    return {success: false as const, errorCode, message}
}

/**
 * 返回业务操作成功后的数据.
 */
export function ok<T>(data: T) {
    return {success: true as const, data}
}
