// SPDX-License-Identifier: GPL-3.0-or-later
// License: GNU GPLv3 or later. See the license file in the project root for more information.
// Copyright © 2021 - present Aleksey Hoffman. All rights reserved.

import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { LanShareMode, LanShareResult, LanShareSession } from '@/types/lan-share';

/** The links and options of a backend result, in the shape of a session. */
export function sessionFieldsOf(result: LanShareResult): Pick<LanShareSession, 'address' | 'mdnsAddress' | 'iosAddress' | 'revision' | 'options'> {
  return {
    revision: result.revision,
    address: result.address,
    mdnsAddress: result.mdns_address ?? undefined,
    iosAddress: result.ios_address ?? undefined,
    options: {
      hasPassword: result.has_password,
      allowUpload: result.allow_upload,
      httpsOnly: result.https_only,
      httpsAvailable: result.https_available,
      stopAfterSecs: result.stop_after_secs,
    },
  };
}

function pickSessionFields(session: LanShareSession): Pick<LanShareSession, 'address' | 'mdnsAddress' | 'iosAddress' | 'revision' | 'options'> {
  return {
    address: session.address,
    mdnsAddress: session.mdnsAddress,
    iosAddress: session.iosAddress,
    revision: session.revision,
    options: session.options,
  };
}

function sameHubPaths(left?: string[], right?: string[]): boolean {
  return (left ?? []).join('\n') === (right ?? []).join('\n');
}

export const useLanShareStore = defineStore('lan-share', () => {
  const sessions = ref<LanShareSession[]>([]);
  const isPopoverOpen = ref(false);
  /** Shares with a running stop or mode switch; their controls are disabled. */
  const pendingIds = ref<string[]>([]);
  let queue: Promise<unknown> = Promise.resolve();

  /** Runs the LAN share commands one at a time, in the order they were asked for. */
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  }

  function isPending(id: string) {
    return pendingIds.value.includes(id);
  }

  async function whilePending<T>(id: string, task: () => Promise<T>): Promise<T> {
    pendingIds.value = [...pendingIds.value, id];

    try {
      return await task();
    }
    finally {
      pendingIds.value = pendingIds.value.filter(item => item !== id);
    }
  }

  /** Results of events for shares the app does not show yet; their start answer may be older. */
  const earlyResults = new Map<string, LanShareResult>();

  /** Adds a share, or puts it in the place of `replaceId` (mode switch). Newer links and options
   * from an event that came before the start answer win. */
  function upsertSession(session: LanShareSession, replaceId?: string) {
    const index = sessions.value.findIndex(item => item.id === (replaceId ?? session.id));
    const early = earlyResults.get(session.id);
    earlyResults.delete(session.id);

    if (early && early.revision > session.revision) {
      Object.assign(session, sessionFieldsOf(early));
    }

    const current = sessions.value[index];

    if (current && current.revision > session.revision) {
      Object.assign(session, pickSessionFields(current));
    }

    if (index === -1) {
      sessions.value.push(session);
    }
    else {
      sessions.value.splice(index, 1, session);
    }
  }

  function removeSession(id: string) {
    sessions.value = sessions.value.filter(session => session.id !== id);
  }

  function clearSessions() {
    sessions.value = [];
    earlyResults.clear();
  }

  /** Takes new links and options from the backend; the QR codes are set by the caller. */
  function applyResults(results: LanShareResult[]) {
    for (const result of results) {
      const session = sessions.value.find(item => item.id === result.id);

      // A late event must not bring back older links or options.
      if (!session) {
        earlyResults.set(result.id, result);
      }
      else if (result.revision > session.revision) {
        Object.assign(session, sessionFieldsOf(result));
      }
    }
  }

  /** A running share of the same item in the same mode. */
  function findSession(originalPath: string, mode: LanShareMode, hubPaths?: string[]) {
    return sessions.value.find(session =>
      session.originalPath === originalPath
      && session.mode === mode
      && sameHubPaths(session.hubPaths, hubPaths),
    );
  }

  return {
    sessions,
    isPopoverOpen,
    pendingIds,
    enqueue,
    isPending,
    whilePending,
    upsertSession,
    removeSession,
    clearSessions,
    applyResults,
    findSession,
  };
});
