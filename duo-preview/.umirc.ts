import { defineConfig } from 'umi';

export default defineConfig({
  title: '山间周末',
  routes: [{ path: '/', component: 'index' }],
  npmClient: 'npm',
  mfsu: false,
});
