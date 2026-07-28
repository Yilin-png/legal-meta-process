# 冒烟测试

前置条件：

```bash
npm install                       # 安装 playwright 依赖
npx playwright install chromium   # 或设置 CHROMIUM_PATH 指向已有 Chromium
npm run serve                     # 在 8901 端口启动静态服务（另开终端）
```

运行：

```bash
npm test
```

覆盖范围：全部路由可达、画布渲染与节点详情、AI 重新编排、自主度滑杆重装配与撤销、
规则编辑器保存、流程方案导出下载、专家邀请全流程、模组录入候选库、刷新后持久化，
并断言全程零 console 报错。
