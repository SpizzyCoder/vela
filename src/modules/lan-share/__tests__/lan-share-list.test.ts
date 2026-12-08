// SPDX-License-Identifier: GPL-3.0-or-later
// License: GNU GPLv3 or later. See the license file in the project root for more information.
// Copyright © 2021 - present Aleksey Hoffman. All rights reserved.

// @vitest-environment jsdom

import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { i18n } from '@/localization';
import { useLanShareStore } from '@/stores/runtime/lan-share';
import type { LanShareSession } from '@/types/lan-share';
import LanShareList from '../lan-share-list.vue';

const copyLanShareAddress = vi.hoisted(() => vi.fn());
const setLanShareOptions = vi.hoisted(() => vi.fn());

vi.mock('@/stores/storage/user-settings', () => ({
  useUserSettingsStore: () => ({ userSettings: {} }),
}));

vi.mock('@/composables/use-lan-share', () => ({
  useLanShare: () => ({
    switchLanShareMode: vi.fn(),
    setLanShareOptions,
    stopShare: vi.fn(),
    stopAllShares: vi.fn(),
    copyLanShareAddress,
  }),
}));

function session(id: string, iosAddress?: string): LanShareSession {
  return {
    id,
    address: `http://192.168.1.5:55000/${id}/`,
    mdnsAddress: `http://explorer.local:55000/${id}/`,
    iosAddress,
    qrDataUrl: null,
    revision: 1,
    options: {
      hasPassword: false,
      allowUpload: false,
      httpsOnly: false,
      httpsAvailable: true,
      stopAfterSecs: null,
    },
    mode: 'ftp',
    sharedPath: `/tmp/${id}`,
    originalPath: `/tmp/${id}`,
    isFile: false,
  };
}

function chip(wrapper: VueWrapper, label: string) {
  return wrapper.findAll('.lan-share-list__chip').find(item => item.text() === i18n.global.t(label))!;
}

describe('LanShareList', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    copyLanShareAddress.mockReset();
    setLanShareOptions.mockReset();
  });

  function mountList() {
    const host = defineComponent({ render: () => h(TooltipProvider, () => h(LanShareList)) });
    return mount(host, {
      global: { plugins: [i18n] },
      attachTo: document.body,
    });
  }

  it('turns upload on and keeps the other options', async () => {
    useLanShareStore().sessions = [session('fotos')];
    const wrapper = mountList();

    await chip(wrapper, 'lanShare.optionUpload').trigger('click');

    expect(setLanShareOptions).toHaveBeenCalledWith('fotos', {
      allowUpload: true,
      httpsOnly: false,
      stopAfterSecs: null,
    });
    wrapper.unmount();
  });

  it('offers upload only in FTP mode and HTTPS only when HTTPS runs', () => {
    const stream = {
      ...session('film'),
      mode: 'stream' as const,
    };
    stream.options = {
      ...stream.options,
      httpsAvailable: false,
    };
    useLanShareStore().sessions = [stream];
    const wrapper = mountList();

    const labels = wrapper.findAll('.lan-share-list__chip').map(chip => chip.text());
    expect(labels).not.toContain(i18n.global.t('lanShare.optionUpload'));
    expect(labels).not.toContain(i18n.global.t('lanShare.optionHttpsOnly'));
    expect(labels).toContain(i18n.global.t('lanShare.optionPassword'));
    wrapper.unmount();
  });

  it('saves a password on Enter and removes it when the field is emptied', async () => {
    useLanShareStore().sessions = [session('fotos')];
    const wrapper = mountList();
    await chip(wrapper, 'lanShare.optionPassword').trigger('click');
    // Leaving the field changes nothing.
    await wrapper.find('.lan-share-list__password').setValue('halb');
    await wrapper.find('.lan-share-list__password').trigger('blur');
    expect(setLanShareOptions).not.toHaveBeenCalled();

    await chip(wrapper, 'lanShare.optionPassword').trigger('click');
    const field = wrapper.find('.lan-share-list__password');
    await field.setValue('geheim');
    await field.trigger('keydown', { key: 'Enter' });
    expect(setLanShareOptions).toHaveBeenLastCalledWith('fotos', {
      allowUpload: false,
      httpsOnly: false,
      stopAfterSecs: null,
      password: 'geheim',
    });
    expect(wrapper.find('.lan-share-list__password').exists()).toBe(false);

    useLanShareStore().sessions[0].options.hasPassword = true;
    await chip(wrapper, 'lanShare.optionPassword').trigger('click');
    await wrapper.find('.lan-share-list__password').trigger('keydown', { key: 'Enter' });
    expect(setLanShareOptions).toHaveBeenLastCalledWith('fotos', {
      allowUpload: false,
      httpsOnly: false,
      stopAfterSecs: null,
      password: '',
    });
    wrapper.unmount();
  });

  it('copies the HTTPS link of a share that has one', async () => {
    useLanShareStore().sessions = [
      session('fotos', 'https://explorer.local:55001/fotos/'),
      session('film'),
    ];
    const host = defineComponent({ render: () => h(TooltipProvider, () => h(LanShareList)) });
    const wrapper = mount(host, { global: { plugins: [i18n] } });

    const buttons = wrapper.findAll('.lan-share-list__https');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].text()).toBe('HTTPS');

    await buttons[0].trigger('click');
    expect(copyLanShareAddress).toHaveBeenCalledWith('https://explorer.local:55001/fotos/');
  });
});
