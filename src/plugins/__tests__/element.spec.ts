import { describe, expect, it } from 'vitest';
import { createApp, defineComponent, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { installElementPlus } from '../element';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const kebab = (name: string) =>
  name.replace(/^El/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

function collectTransitiveElementCss(componentNames: Iterable<string>): Set<string> {
  const visited = new Set<string>();
  const required = new Set<string>();

  const walk = (entryPath: string) => {
    const resolved = resolve(entryPath);
    if (visited.has(resolved) || !existsSync(resolved)) return;
    visited.add(resolved);
    const content = readFileSync(resolved, 'utf8');
    for (const match of content.matchAll(/import\s+['"]([^'"]+)['"]/g)) {
      const spec = match[1]!;
      if (spec.startsWith('element-plus/theme-chalk/')) {
        required.add(spec.replace('element-plus/theme-chalk/', ''));
      } else if (spec.startsWith('.')) {
        walk(resolve(dirname(resolved), spec));
      }
    }
  };

  for (const name of componentNames) {
    walk(`node_modules/element-plus/es/components/${kebab(name)}/style/css.mjs`);
  }
  return required;
}

function collectSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectSourceFiles(full, acc);
    else if (/\.(vue|ts)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

it('registers every core control under its explicit public name and defers heavy controls', () => {
  const app = createApp({ template: '<div />' });
  installElementPlus(app);
  for (const name of ['ElRadioButton', 'ElRadioGroup', 'ElSelect', 'ElButton', 'ElDialog']) {
    expect(app.component(name), name).toBeDefined();
  }
  for (const deferred of ['ElTable', 'ElDatePicker', 'ElDrawer', 'ElScrollbar', 'ElColorPicker']) {
    expect(app.component(deferred), deferred).toBeUndefined();
  }
  expect(app.component('undefined')).toBeUndefined();
});

it('renders functional edit / preview controls with the production plugin', async () => {
  const wrapper = mount(defineComponent({
    data: () => ({ mode: 'edit' }),
    template: '<el-radio-group v-model="mode" aria-label="视图"><el-radio-button value="edit">编辑</el-radio-button><el-radio-button value="preview">预览</el-radio-button></el-radio-group><output>{{ mode }}</output>',
  }), { global: { plugins: [{ install: installElementPlus }] } });
  expect(wrapper.find('el-radio-group').exists()).toBe(false);
  await wrapper.get('input[value="preview"]').setValue(true);
  await nextTick();
  expect(wrapper.get('output').text()).toBe('preview');
  wrapper.unmount();
});

describe('product theme precedence & modular Element Plus loading', () => {
  it('loads product overrides after the component-library styles', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main.indexOf("import './styles/main.scss'")).toBeGreaterThan(main.indexOf("from './plugins/element'"));
  });

  it('imports every transitive Element Plus theme-chalk stylesheet required by registered components', () => {
    const source = readFileSync('src/plugins/element.ts', 'utf8');
    const imported = new Set(
      [...source.matchAll(/element-plus\/theme-chalk\/([^'"]+)/g)].map((match) => match[1]),
    );
    const componentNames = new Set([
      ...[...source.matchAll(/^\s*(El[A-Za-z]+),/gm)].map((match) => match[1]!),
      'ElMessage',
      'ElMessageBox',
    ]);
    const required = collectTransitiveElementCss(componentNames);
    const missing = [...required].filter((file) => !imported.has(file)).sort();
    expect(missing).toEqual([]);
  });

  it('imports transitive CSS and post-library overrides cleanly in every deferred src/plugins/el/*.ts module', () => {
    const coreSource = readFileSync('src/plugins/element.ts', 'utf8');
    const coreImported = new Set(
      [...coreSource.matchAll(/element-plus\/theme-chalk\/([^'"]+)/g)].map((match) => match[1]),
    );
    const files = readdirSync('src/plugins/el').filter((file) => file.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(join('src/plugins/el', file), 'utf8');
      const localCss = new Set(
        [...content.matchAll(/element-plus\/theme-chalk\/([^'"]+)/g)].map((match) => match[1]),
      );
      const exportMatch = content.match(/export\s*\{([^}]+)\}\s*from\s*'element-plus'/);
      expect(exportMatch, file).not.toBeNull();
      const exported = [...exportMatch![1]!.matchAll(/\bEl[A-Za-z]+\b/g)].map((m) => m[0]);
      const required = collectTransitiveElementCss(exported);
      const missing = [...required].filter((css) => !coreImported.has(css) && !localCss.has(css));
      expect(missing, `${file} missing transitive CSS`).toEqual([]);

      const lastThemeIndex = Math.max(
        -1,
        ...[...content.matchAll(/element-plus\/theme-chalk\/[^'"]+/g)].map((m) => m.index ?? -1),
      );
      for (const overrideMatch of content.matchAll(/@\/styles\/el-overrides\/[^'"]+/g)) {
        expect(overrideMatch.index ?? -1, `${file} override order`).toBeGreaterThan(lastThemeIndex);
      }
    }
  });

  it('enforces local imports for deferred Element Plus tags and blocks wildcard icon imports', () => {
    const deferredComponents: Record<string, string> = {
      'el-table': 'ElTable',
      'el-table-column': 'ElTableColumn',
      'el-tabs': 'ElTabs',
      'el-tab-pane': 'ElTabPane',
      'el-date-picker': 'ElDatePicker',
      'el-upload': 'ElUpload',
      'el-color-picker': 'ElColorPicker',
      'el-slider': 'ElSlider',
      'el-collapse': 'ElCollapse',
      'el-collapse-item': 'ElCollapseItem',
      'el-input-number': 'ElInputNumber',
      'el-drawer': 'ElDrawer',
      'el-popover': 'ElPopover',
      'el-popconfirm': 'ElPopconfirm',
      'el-scrollbar': 'ElScrollbar',
    };

    for (const file of collectSourceFiles('src')) {
      const content = readFileSync(file, 'utf8');
      expect(content, `${file} must not wildcard-import icons`).not.toMatch(
        /^\s*import\s+\*\s+as\s+\w+\s+from\s+['"]@element-plus\/icons-vue['"]/m,
      );
      if (file.endsWith('.vue')) {
        expect(content, `${file} must not use removed el-row/el-col/el-divider`).not.toMatch(
          /<el-(row|col|divider)\b/,
        );
        for (const [tag, component] of Object.entries(deferredComponents)) {
          if (new RegExp(`<${tag}\\b`).test(content)) {
            expect(content, `${file} uses <${tag}> and must import ${component}`).toContain(component);
          }
        }
      }
    }
  });
});
