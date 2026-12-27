import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { alias } from '../vitest.config';

export default defineConfig({ plugins: [vue()], resolve: { alias } });
