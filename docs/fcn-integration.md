# FCN 节点接入

节点协议直接选择 **FCN v1**（原 Next 单连接）或 **FCN v2**（原恢复状态选路）。不使用 VLESS 代替协议类型。

两个选项均使用 QUIC / TLS 1.3 / BBR，复用 V2node 的权限组、账号 UUID、限速、节点倍率和计量接口。不要求设备证明或私有授权目录。客户端必须更新含 FCN 的原生核心，刷新普通 FastCat 账号订阅；新版 App 自动带 `fc_fcn=1`，旧版不会收到 FCN 项。

填写域名、连接/服务端口、权限组和有效 TLS 证书；放行 UDP。证书域名通过 TLS 设置里的 `server_name` 指定，留空时客户端使用节点 host。

编辑页生成 CatNode native 安装指令，配置由面板同步。**下载命令依赖尚未发布的 CatNode v0.5.0，发布前请使用本地验收包，不要执行该下载命令。** 发布后再更新线上面板和节点。

当前已通过面板订阅契约测试、语法检查、前端类型检查和生产构建；本地没有 Composer vendor，未跑完整 Laravel/数据库验收。尚未在本轮部署线上面板或创建公网 FCN 节点。

### FCN v3

在节点管理选择 FCN v3，配置权限组、UDP 入口及节点上的可信 CA 证书链和私钥绝对路径。设置 `FASTCAT_FCN_V3_NATIVE_BOOTSTRAP_URL` 为对应 CatNode 原生发布包的 HTTPS 地址后，节点列表才显示部署命令。只有加密订阅带 `fc_fcn3=1` 时才下发 v3 节点。
