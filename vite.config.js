import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 默认使用相对路径 './'，兼容 GitHub Pages 子路径与本地预览；
// CI 部署时也可通过环境变量 VITE_BASE_PATH="/你的仓库名/" 显式指定。
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || './',
  server: {
    port: 5173,
    host: true,
  },
});
