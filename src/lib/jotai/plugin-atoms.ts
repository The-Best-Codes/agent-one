import { atomWithStorage } from "jotai/utils";

export interface InstalledPlugin {
  name: string;
  displayName: string;
  description?: string;
  version?: string;
  author?: string;
  websiteUrl?: string;
  privacyPolicyUrl?: string;
  termsOfServiceUrl?: string;
  iconUrl?: string;
  root: string;
  enabled: boolean;
  skills: { name: string; description: string }[];
  issues: string[];
}

export const installedPluginsAtom = atomWithStorage<InstalledPlugin[]>(
  "agent-one-plugins",
  [],
  undefined,
  { getOnInit: true },
);
