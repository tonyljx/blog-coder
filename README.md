# Minimalist Portfolio

一个简洁的个人博客网站，用 **Vite + React Router v7（框架模式 / SSR）** 构建，**Tailwind CSS v4** 负责样式，部署在 **Cloudflare Workers** 上。

最初的设计来自 [manuarora.in](https://manuarora.in) 的 Minimalist Portfolio 模板，工程架构改用 React Router + Vite，而非原项目的 Next.js。

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | React 19 + React Router v7（框架模式，开启 SSR） |
| 构建 | Vite 8 |
| 样式 | Tailwind CSS v4（`@tailwindcss/vite`，设计令牌在 `app/app.css`） |
| 动画 | `motion`（Framer Motion） |
| 图标 / Logo | `@tabler/icons-react` + [SVGL](https://svgl.app/) 内联 SVG |
| 代码高亮 | [Shiki](https://shiki.style/)（浏览器端按需高亮，颜色来自 `app/app.css` 的 `--shiki-*` 变量） |
| 部署 | Cloudflare Workers（`wrangler`） |
| 字体 | Geist / Geist Mono（Google Fonts），中文用系统黑体 |

## 功能

- **主页**：自我介绍、最近 5 篇文章、Things I do、工具与技术栈、Work with me。
- **博客**：`/blog` 列表页 + `/blog/:slug` 详情页。文章通过服务端 `loader` 加载，未知 slug 会返回 404。
- **代码块**：Markdown 代码围栏通过 Shiki 高亮，Mermaid 图和代码都跟随 light/dark 主题。
- **复制为锤子便签**：`/admin` 文章列表和编辑页的入口，把文章按 3:4 分页画成 1080×1440 的便签图，可以逐张复制、全部保存，或者连同文字一起下载成一个压缩包，手机上直接分享到小红书 / 抖音；标题、配文和纯文字全文也能一键复制。样式在 `app/lib/note/note-card.css`，图片经 `/admin/image` 转成同源后才能导出。
- **导航**：当前路由加深加粗；`/inspiration` 是可搜索的短笔记，Tweets 目前为占位页。
- **SSR**：所有页面服务端渲染，首屏直出 HTML，利于 SEO。
- **Logo 来源**：工具和技术栈 logo 选自 [SVGL](https://svgl.app/)，并以内联 React SVG 组件放在 `app/components/icons/tech-stack.tsx`。
- **手写 SVG 来源**：页脚签名 SVG 当前隐藏；保留的动画由 [Hand Writing SVG Generator](https://hand-writing-svg-generator.void.app/) 生成。

## 目录结构

```
app/
├── root.tsx              # 根布局：字体加载、Navbar + Outlet + Footer、错误边界
├── routes.ts             # 路由配置
├── app.css               # Tailwind v4 入口 + 设计令牌（含暗色变量）
├── entry.server.tsx      # SSR 渲染入口
├── routes/               # 页面：home / blog / blog-detail / tweets / inspiration（flashcards 已隐藏，见 routes.ts）
├── components/           # UI 组件：navbar、footer、home-content（首页各栏）、admin（后台表单）等
└── lib/                  # 工具与数据：content（D1 内容读写）、theme、utils、format-post-date
workers/app.ts            # Cloudflare Workers 请求处理入口
wrangler.jsonc            # Cloudflare 部署配置
vite.config.ts            # Vite + cloudflareDevProxy + tailwindcss + reactRouter
```

> 路径别名 `~` 指向 `app/`，例如 `import { cn } from "~/lib/utils"`。

## 本地开发

```bash
npm install                  # 安装依赖
cp .dev.vars.example .dev.vars
npm run db:setup:local       # 应用 D1 迁移并导入现有内容
npm run dev                  # 启动开发服务器（默认 http://localhost:5173）
npm test                     # 单元测试
npm run typecheck            # 类型检查（cf-typegen + react-router typegen + tsc）
npm run build                # 生产构建，产出 build/client 与 build/server
```

本地 `/admin` 仅在 `.dev.vars` 同时设置 `ADMIN_DEV_BYPASS=true` 且请求来自
`localhost` / `127.0.0.1` 时免登录。不要把这个变量配置到生产环境。

### 后台登录

`/admin` 用 Google 登录，只有邮箱等于 `ADMIN_EMAIL` 的账号能进。登录信息加密保存在 cookie 里，
30 天有效，不建用户表。需要四个 secret（本地写进 `.dev.vars`，生产用 `npx wrangler secret put <名字>`）：

- `ADMIN_EMAIL`：管理员的 Google 邮箱；
- `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`：Google Cloud 的 OAuth client。目前和 backlink-magic
  的本地/预发环境共用一个，换 secret 时要一起换；
- `BETTER_AUTH_SECRET`：用 `openssl rand -base64 32` 生成。换掉它，所有已登录的浏览器都会退出。

OAuth client 的 Authorized redirect URIs 里要有：

```text
https://blog.codertony.com/api/auth/callback/google
http://localhost:5173/api/auth/callback/google
```

想在本地试 Google 登录，先把 `.dev.vars` 里的 `ADMIN_DEV_BYPASS` 删掉或改成 `false`。

## 部署到 Cloudflare Workers

```bash
npm run preview    # 本地用 wrangler 跑 Workers 运行时预览
npm run deploy     # 构建并部署到 Cloudflare Workers
```

## 关于文章内容

公开页面和 `/admin` 现在从 Cloudflare D1 的 `BLOG_DB` binding 读取内容。正文以受限 Markdown
保存，不执行数据库里的 JSX、`import` 或原始 HTML。GFM、代码围栏和 Mermaid 仍然支持，代码块
通过 Shiki 在浏览器端按需高亮。

`content/blog/*` 和 `content/inspirations/*` 是迁移前的旧内容源。运行
`npm run db:import:local` 会把它们一次性导入本地 D1；导入器默认不会覆盖数据库已有记录，
只有显式传入 `--force` 才会更新。完成生产迁移后，不应继续同时编辑本地文件和 D1。

首页的标题、简介、搜索描述和各个栏目在 `/admin/home` 修改，保存后立即生效，旧版本可以恢复。
还没保存过时，首页显示 `app/lib/home/home-content.ts` 里的默认内容。

文章里可以直接写带语言标记的代码块：

````mdx
```ts
export async function loader() {
  return { message: "hello" };
}
```
````

生产 D1 创建完成后，需要把真实 `database_id` 写入 `wrangler.jsonc`，再依次运行：

```bash
npm run db:migrate:remote
npm run db:import:remote
```

远程导入同样默认只插入缺失的 slug，不覆盖后台已经编辑过的内容。

## 内容平台演进

在线写作后台、登录鉴权、D1 内容模型和现有 MDX 迁移方案见
[`docs/content-platform-architecture.md`](docs/content-platform-architecture.md)。
