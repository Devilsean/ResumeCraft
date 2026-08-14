/**
 * resume dev 命令
 * 启动本地开发服务器，浏览器实时预览
 */

import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import open from 'open';
import { createDevServer } from '../server/index.js';

export interface DevCommandOptions {
  port?: number;
  yaml?: string;
}

export async function devCommand(options: DevCommandOptions): Promise<void> {
  const port = options.port || 3000;

  console.log('正在启动 ResumeCraft 开发服务器...');

  // 1. 启动后端 API 服务器
  const app = createDevServer({
    port,
    yamlFile: options.yaml,
  });

  app.listen(port, () => {
    console.log(`API 服务器运行在 http://localhost:${port}`);
  });

  // 2. 启动 Vite 开发服务器
  try {
    const { createServer } = await import('vite');
    const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

    const viteServer = await createServer({
      root: resolve(projectRoot, 'src/web'),
      configFile: resolve(projectRoot, 'vite.config.ts'),
      server: {
        port: 5173,
        proxy: {
          '/api': `http://localhost:${port}`,
        },
      },
    });

    await viteServer.listen();
    const vitePort = viteServer.config.server.port || 5173;

    console.log(`前端开发服务器运行在 http://localhost:${vitePort}`);
    console.log('\n在浏览器中编辑简历，右侧实时预览');
    console.log('   按 Ctrl+C 停止服务器\n');

    // 自动打开浏览器
    await open(`http://localhost:${vitePort}`);
  } catch (err: any) {
    console.error('启动 Vite 失败，请确保已安装前端依赖');
    console.error('   运行: npm install');
    console.error(`   错误: ${err.message}`);

    // Vite 启动失败时，回退到纯 API 模式
    console.log(`\n纯 API 模式: http://localhost:${port}/api/example`);
    console.log('   你可以单独启动 Vite: npx vite src/web');
  }
}
