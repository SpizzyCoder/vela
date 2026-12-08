// SPDX-License-Identifier: GPL-3.0-or-later
// License: GNU GPLv3 or later. See the license file in the project root for more information.
// Copyright © 2021 - present Aleksey Hoffman. All rights reserved.

// @vitest-environment jsdom

import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import TabBar from '../tab-bar.vue';
import type { Pane } from '@/types/workspaces';

const openNewTab = vi.hoisted(() => vi.fn());

vi.mock('vue-i18n', async importOriginal => ({
  ...await importOriginal<typeof import('vue-i18n')>(),
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock('@/stores/storage/workspaces', () => ({
  useWorkspacesStore: () => ({
    openNewTab,
    closeTab: vi.fn(),
  }),
}));
vi.mock('@/stores/runtime/shortcuts', () => ({ useShortcutsStore: () => ({ getShortcutLabel: () => '' }) }));
vi.mock('@/modules/home/composables/use-user-directories', () => ({ useUserDirectories: () => ({ userDirectories: [] }) }));
vi.mock('@/modules/tab-bar/composables/use-tab-drag', () => ({ useTabDrag: () => ({ handleTabStripTouchMove: vi.fn() }) }));

const pane = {
  id: 'pane-1',
  tabs: [],
} as unknown as Pane;

function renderTabBar() {
  return mount(TabBar, {
    props: {
      pane,
      isFocusedPane: true,
    },
    global: {
      stubs: {
        TabDraggable: { template: '<div><div class="tab">Documents</div></div>' },
        Tooltip: { template: '<div><slot /></div>' },
        TooltipTrigger: { template: '<div><slot /></div>' },
        TooltipContent: true,
        Button: { template: '<button type="button"><slot /></button>' },
      },
    },
  });
}

describe('tab bar', () => {
  it('opens a new tab on a middle click on the free space', async () => {
    const tabBar = renderTabBar();

    await tabBar.find('.tab-bar__base-container').trigger('mousedown', { button: 1 });

    expect(openNewTab).toHaveBeenCalledWith(undefined, { paneId: 'pane-1' });
  });

  it('leaves a middle click on a tab to the tab, which closes it', async () => {
    openNewTab.mockClear();
    const tabBar = renderTabBar();

    await tabBar.find('.tab').trigger('mousedown', { button: 1 });
    await tabBar.find('.tab-bar__base-container').trigger('mousedown', { button: 0 });

    expect(openNewTab).not.toHaveBeenCalled();
  });
});
