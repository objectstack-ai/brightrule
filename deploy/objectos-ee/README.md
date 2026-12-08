# 在 ObjectOS 企业版上运行明规

明规只有元数据和纯元数据的钩子，没有代码插件，所以直接使用官方企业版镜像，把明规的制品挂进去即可。

## 产出制品

```bash
pnpm install
pnpm build        # 产出 dist/objectstack.json
```

企业版镜像的版本要与 `package.json` 里 `@objectstack/*` 的版本一致（当前 19.0.0-next.3）。

## 运行

1. 准备一个 PostgreSQL 数据库（不需要 pgvector）。
2. 复制 `ee.env.example` 到仓库外，填入许可证、数据库和密钥。
3. 启动，把 `dist/` 挂进容器，并指向其中的制品：

   ```bash
   docker run -d --name brightrule -p 3000:3000 \
     --env-file /path/to/brightrule.env \
     -v "$PWD/dist:/srv/brightrule/dist:ro" \
     -e OS_COMPOSED_ARTIFACT_URL=file:///srv/brightrule/dist/objectstack.json \
     -e OS_CLOUD_URL=off \
     ghcr.io/objectstack-ai/objectos-ee:19.0.0-next.3
   ```

   离线交付时用 `docker save` 打包企业版镜像，`dist/` 单独拷过去。明规更新时只需替换 `dist/` 并重启容器。

4. 启动日志里应看到 `ObjectOS Enterprise — LICENSED`。
5. 在 Console 的「系统设置 → AI」里配置大模型：
   - **对话模型**：选择提供商（例如 DeepSeek 或其他兼容 OpenAI 接口的服务），填 API key 和模型名。
   - **嵌入模型（embedder）**：「制度条款知识库」用它检索条款。不配置也能问询，但会改为按制度目录查找，效果较差。
6. 首个注册的账号是管理员（单组织部署）。为制度维护人员分配「制度管理员」权限集，为普通员工分配「问询人」权限集，并把员工归属到各自所属的业务单元。
7. 导入制度后，运行一次单位共享脚本（见仓库根目录 README 的「部署」一节），让各单位的制度按单位隔离可见。

## 条款同步

制度发布或修改正文后，系统会自动把制度切成条款，写入「制度条款知识库」。大制度在保存时切不完的部分，由定时任务 `brightrule_policy_clause_sync` 继续处理，所以环境需要开启定时任务（私有部署设置 `OS_AUTOMATION_SCHEDULED_WORK_ENABLED=true`）。

某份制度的长条款检索不到时，可以用接口给它单独设「检索分段」，把长条款切小，见 [`docs/policy-clause-split.md`](../../docs/policy-clause-split.md)。
