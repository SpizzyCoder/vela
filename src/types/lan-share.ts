// SPDX-License-Identifier: GPL-3.0-or-later
// License: GNU GPLv3 or later. See the license file in the project root for more information.
// Copyright © 2021 - present Aleksey Hoffman. All rights reserved.

export type LanShareMode = 'stream' | 'ftp' | 'web';

/** Options of a running share, as the backend reports them. */
export type LanShareOptions = {
  hasPassword: boolean;
  allowUpload: boolean;
  httpsOnly: boolean;
  httpsAvailable: boolean;
  /** Stop time in seconds after it was set; null means no stop time. */
  stopAfterSecs: number | null;
};

/** New options for `set_lan_share_options`. `password`: undefined keeps it, empty removes it. */
export type LanShareOptionsUpdate = {
  allowUpload: boolean;
  httpsOnly: boolean;
  stopAfterSecs: number | null;
  password?: string;
};

/** Links of one running share, as `start_lan_share` and `set_lan_share_host_name` return them. */
export type LanShareResult = {
  id: string;
  /** Link name, e.g. `fotos-2`; it can be given to a new share once this one stops. */
  name: string;
  address: string;
  mdns_address: string | null;
  ios_address: string | null;
  /** Higher is newer; an older result is ignored. */
  revision: number;
  has_password: boolean;
  allow_upload: boolean;
  https_only: boolean;
  https_available: boolean;
  stop_after_secs: number | null;
};

export type LanShareSession = {
  /** Backend id of the share, never reused; stop and mode switch target it. */
  id: string;
  address: string;
  mdnsAddress?: string;
  iosAddress?: string;
  qrDataUrl: string | null;
  /** Revision of the backend result the links and options come from. */
  revision: number;
  options: LanShareOptions;
  mode: LanShareMode;
  sharedPath: string;
  originalPath: string;
  isFile: boolean;
  hubPaths?: string[];
};
