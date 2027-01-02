# 检索分段：给单份制度把长条款切得更小

制度发布后，系统按条切成「制度条款」，每条一个向量，问询时按向量检索。一条超过 800 字才会再切。条款很长时，里面的一句话容易被整条的主题盖住，员工问到这句话时检索不到。

遇到这种制度，可以给它单独设「检索分段」（`brightrule_policy.clause_max_chars`）：条款超过这个字数就再切一次。别的制度不受影响。

## 怎么改

界面上看不到这个字段，只能用接口改。调用人要有「制度管理员」权限集；平台管理员也一样，没有分配就改不了。普通员工写不了，也读不到。

```bash
curl -X PATCH "$OS_URL/api/v1/data/brightrule_policy/<制度 id>" \
  -H "x-api-key: $OS_API_KEY" -H 'content-type: application/json' \
  -d '{"clause_max_chars": 400}'
```

- 取值 200 到 800 的整数，建议 400。超出范围返回 400，不保存。
- 恢复默认：传 `{"clause_max_chars": null}`，条款回到原来的切法。
- 保存后自动重切这份制度的条款，向量随后在后台更新，不用重启，也不用重建知识库。
- 以后改正文、改附件，仍按这个值切。

## 怎么切

1. 先按原来的规则切（超过 800 字的条款先切开），再把超过设定字数的条款按自然段切小。字数只算条文，不算前缀。
2. 只在自然段之间切。一个自然段本身超过设定字数，就保持完整。
3. 含表格的条款不再切，分档表不会断开。
4. 每段都带原来的「【单位｜制度名】章 > 节 > 条」前缀，所在节（`section_key`）不变。
5. 各段的内容指纹（`clause_hash`）和切小之前相同。检索按指纹合并，所以这几段只占一个位置；别的单位有同文条款但没有切小的，也仍然对得上。超过 800 字的条款原来就分成几段、各有指纹，这一点不变。

不填或填 800，切出来的条款和指纹与没有这个字段时完全一样。

## 英文制度

正文里没有「第X条」时，按 `Article N` 切，一条一个条款。`**Article 1** Purpose`、`Article 1. Purpose`、`## Article 1 Purpose` 都认；标题首字母要大写。句子里的引用（如 `Article 5 of this policy`）不另起一条。

这条规则上线前就已发布的英文制度不会自动重切，要对每份制度保存一次。用有「制度管理员」权限集的账号，把状态按原值再写一次即可，内容不变：

```bash
curl -X PATCH "$OS_URL/api/v1/data/brightrule_policy/<制度 id>" \
  -H "x-api-key: $OS_API_KEY" -H 'content-type: application/json' \
  -d '{"status": "published"}'
```

正文、标题、单位、层级或检索分段写一次也会重切；只改摘要等其他字段不会。

代码在 `src/qa/policy-clause.hook.ts`，测试在 `src/qa/__tests__/policy-clause.test.ts` 和 `src/security/__tests__/policy-clause-max-chars.test.ts`。
