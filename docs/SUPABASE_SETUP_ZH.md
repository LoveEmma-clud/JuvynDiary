# JuvynDiary 云端账号开通指南（中文）

这份指南用于把已写好的邮箱账号、好友、云端日记和公开广场接入 Supabase 免费层。**现在还没有连接真实云端项目**；完成前请继续只用测试数据，不要保存真实私密日记。

## 一、创建免费项目
1. 打开 Supabase 官网并登录/注册。
2. 创建新 Project，选择 Free 计划。不要选择 Pro，不要填写付款信息，也不要点击升级。
3. 项目名称可填 `JuvynDiary`。数据库密码由你自己设置并妥善保管，不要发给我，也不要放进 GitHub。
4. 区域可选择离你较近的亚洲区域（若有 Tokyo/东京可优先考虑）。
5. 等待项目创建完成。

## 二、执行数据库脚本
1. 在 Supabase 项目左侧打开 SQL Editor。
2. 打开本仓库 `supabase/schema.sql`，复制完整内容。
3. 粘贴到 SQL Editor，点击 Run。
4. 必须确认执行成功，没有红色 SQL 错误。若报错，先把错误文字发给我，不要反复运行不同版本的零散 SQL。

## 三、配置邮箱登录
1. 打开 Authentication → Providers，确认 Email 已启用。
2. 按需要启用邮箱验证（建议开启）。
3. 等网站预览地址准备好后，再到 Authentication → URL Configuration 配置 Site URL 和 Redirect URLs。
4. 微信/QQ 登录暂未接入；需要各平台开发者凭据，当前按零付费原则先不启用。

## 四、复制浏览器公开配置
1. 打开 Project Settings → API。
2. 复制 Project URL。
3. 复制 `anon / public` key（或 Supabase 提供的公开 publishable key）。
4. 在 GitHub 的 `docs/config.js` 中替换：
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_KEY`
5. **绝对不要复制 service_role / secret / database password** 到网页、APK、GitHub 或聊天里。服务端密钥拥有高权限。

## 五、真实隐私测试（上线前必须完成）
准备两个普通测试邮箱 A、B，再使用管理员邮箱完成管理员测试：
1. A 创建一篇私密日记；B 登录后不得在广场、搜索、分享链接或照片地址看到它。
2. A 创建一篇公开日记；新帖先显示“审核中”，管理员批准后才出现在 B 的广场。
3. 管理员拒绝/隐藏后，B 不能通过旧分享链接查看。
4. A、B 的点赞和收藏相互隔离；A 看不到 B 的收藏列表。
5. B 不能查看管理员面板或管理员安全记录。
6. 检查照片：私密照片只有作者可读；公开照片仅在日记审核通过且公开时可读。
7. 检查好友：成为好友也不能读取对方私密日记。

## 六、零付费与安全提醒
- 始终留在 Free 计划，不添加付款方式，不升级。免费额度与服务条款可能变化。
- 任何需要付费的能力先停用并确认，不自动购买。
- 这份仓库内的 PostgreSQL 自动检查是兼容性/迁移检查，不等于真实 Supabase 多账号安全测试。
- 不要在真实隐私测试完成前导入真实日记或私人照片。
