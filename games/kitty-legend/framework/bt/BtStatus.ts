/**
 * 行为树节点执行结果.
 *
 *   Success — 节点执行成功, 父节点可继续向后推进.
 *   Failure — 节点执行失败, 父节点进行分支切换或整体失败.
 *   Running — 节点正在执行中(如追击途中), 下一帧继续.
 */
export enum BtStatus {
    Success,
    Failure,
    Running
}
