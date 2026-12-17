# 觅巢 · 广东租房图鉴

一个 React、TypeScript 与 Vite 租房体验站，覆盖广东省 21 个地级市，提供房源筛选、地图、详情、收藏、租金统计，以及手机号验证码注册和登录。

## 数据说明

当前默认展示 50,000 条程序生成的模拟房源，城市、片区、坐标、租金、户型、房东和核验状态均用于演示，不代表真实挂牌或实时可租。增加样本数量不会增加真实房源。房源卡片的外部平台按钮会按城市与片区打开对应平台搜索页，请以平台实际页面为准。

列表采用虚拟滚动；地图最多抽样显示 400 个点。附近搜索只匹配广东省范围，定位在省外时可切换到广州中心模拟位置。

## 本地启动

需要 Node.js 22 或更高版本。

```sh
npm ci
cp .env.example .env
npm run dev
```

Windows PowerShell 可用 `Copy-Item .env.example .env` 创建配置文件。`npm run dev` 会同时启动 API（3001 端口）和 Vite 前端（3000 端口）；访问 `http://localhost:3000/`。也可以单独用 `npm run api:dev` 启动 API。

## 阿里云短信配置

在 `.env` 填写 RAM 用户 AccessKey、已审核的短信签名和验证码模板编号，并把 `AUTH_OTP_SECRET` 换成随机的 32 字符以上密钥。AccessKey 只放在本机 `.env` 或部署平台 Secret 中，不要提交到 Git。

短信模板需要包含验证码变量 `${code}`，并在阿里云控制台审核通过。若配置未完成，注册弹窗会显示明确提示；短信接口不会伪造验证码或把验证码写入日志。

账户与会话使用 SQLite 持久化。验证码以 HMAC 摘要保存，有效期 5 分钟、最多验证 5 次，按手机号和 IP 限制发送频率；会话令牌只保存摘要，浏览器使用 HttpOnly、SameSite=Lax Cookie，生产环境启用 Secure。

## 检查与构建

```sh
npm run check
npm run lint
npm run build
npm start
```

生产静态资源构建到 `dist/`。`npm run bench` 可测量不同样本规模下的数据生成、筛选、排序和内存占用。

## Docker 部署

Node 服务同时提供前端静态文件和 API，SQLite 数据目录挂载到 `/data`：

```sh
docker build -t michao .
docker run -d --name michao \
  -p 3000:3000 \
  -v michao-data:/data \
  -e ALIBABA_CLOUD_ACCESS_KEY_ID \
  -e ALIBABA_CLOUD_ACCESS_KEY_SECRET \
  -e ALIYUN_SMS_SIGN_NAME \
  -e ALIYUN_SMS_TEMPLATE_CODE \
  -e AUTH_OTP_SECRET \
  michao
```

健康检查地址为 `/api/health`。生产环境应启用 HTTPS，并仅在可信反向代理后部署。
