export interface MinecraftVersionItem {
  id: string;
  type: 'release' | 'snapshot';
  url: string;
  releaseTime: string;
}

export interface PaperBuild {
  build: number;
  time: string;
  downloads: {
    application: {
      name: string;
      sha256: string;
    };
  };
}

// Cache results in memory to make UI instant
let cachedMcVersions: MinecraftVersionItem[] | null = null;

export async function fetchMinecraftVersions(): Promise<MinecraftVersionItem[]> {
  if (cachedMcVersions) return cachedMcVersions;
  try {
    const res = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    if (!res.ok) throw new Error('Failed to fetch Mojang version manifest');
    const data = await res.json();
    cachedMcVersions = data.versions;
    return data.versions;
  } catch (err) {
    console.error('Error fetching Minecraft versions:', err);
    // Fallback to recent popular versions if offline
    return [
      { id: '1.21.4', type: 'release', url: '', releaseTime: '2024-12-03' },
      { id: '1.21.3', type: 'release', url: '', releaseTime: '2024-10-23' },
      { id: '1.21.1', type: 'release', url: '', releaseTime: '2024-08-08' },
      { id: '1.21', type: 'release', url: '', releaseTime: '2024-06-13' },
      { id: '1.20.4', type: 'release', url: '', releaseTime: '2023-12-07' },
      { id: '1.20.2', type: 'release', url: '', releaseTime: '2023-09-21' },
      { id: '1.20.1', type: 'release', url: '', releaseTime: '2023-06-12' },
      { id: '1.19.4', type: 'release', url: '', releaseTime: '2023-03-14' },
      { id: '1.19.2', type: 'release', url: '', releaseTime: '2022-08-05' },
      { id: '1.18.2', type: 'release', url: '', releaseTime: '2022-02-28' },
      { id: '1.16.5', type: 'release', url: '', releaseTime: '2021-01-15' },
      { id: '1.12.2', type: 'release', url: '', releaseTime: '2017-09-18' }
    ];
  }
}

export async function fetchFabricLoaders(gameVersion: string): Promise<Array<{ version: string; stable: boolean }>> {
  try {
    const res = await fetch(`https://meta.fabricmc.net/v2/versions/loader/${gameVersion}`);
    if (!res.ok) throw new Error('Failed to fetch Fabric loader versions');
    const data = await res.json();
    return data.map((item: any) => ({
      version: item.loader.version,
      stable: item.loader.stable ?? true
    }));
  } catch (err) {
    console.error('Error fetching Fabric loaders:', err);
    return [
      { version: '0.16.10', stable: true },
      { version: '0.16.9', stable: true },
      { version: '0.15.11', stable: true }
    ];
  }
}

let cachedFabricInstallerVersion: string | null = null;

export async function fetchFabricInstallerVersion(): Promise<string> {
  if (cachedFabricInstallerVersion) return cachedFabricInstallerVersion;
  try {
    const res = await fetch('https://meta.fabricmc.net/v2/versions/installer');
    if (!res.ok) throw new Error('Failed to fetch Fabric installer versions');
    const data = await res.json();
    const stable = (data || []).find((i: any) => i.stable && i.version);
    const ver = stable?.version || data?.[0]?.version || '1.0.1';
    cachedFabricInstallerVersion = ver;
    return ver;
  } catch (err) {
    console.warn('Error fetching Fabric installer version, using fallback:', err);
    return '1.0.1';
  }
}

export interface PaperBuildDownload {
  build: number;
  fileName: string;
  downloadUrl: string;
  channel: string;
}

export async function fetchLatestPaperDownload(gameVersion: string): Promise<PaperBuildDownload | null> {
  try {
    const res = await fetch(`https://fill.papermc.io/v3/projects/paper/versions/${gameVersion}/builds`, {
      headers: {
        'User-Agent': 'ServeMe/1.0.0'
      }
    });
    if (!res.ok) return null;
    const builds = await res.json();
    if (!Array.isArray(builds) || builds.length === 0) return null;

    const picked =
      builds.find((b: any) => b.channel === 'STABLE' && b.downloads?.['server:default']?.url) ||
      builds.find((b: any) => b.downloads?.['server:default']?.url);
    if (!picked) return null;

    const dl = picked.downloads['server:default'];
    return {
      build: picked.id,
      fileName: dl.name || `paper-${gameVersion}-${picked.id}.jar`,
      downloadUrl: dl.url,
      channel: picked.channel
    };
  } catch (err) {
    console.warn(`Could not fetch Paper build for ${gameVersion}:`, err);
    return null;
  }
}

export async function fetchPaperBuilds(gameVersion: string): Promise<number[]> {
  try {
    const res = await fetch(`https://fill.papermc.io/v3/projects/paper/versions/${gameVersion}/builds`, {
      headers: {
        'User-Agent': 'ServeMe/1.0.0'
      }
    });
    if (!res.ok) throw new Error('Paper version not found');
    const builds = await res.json();
    return (Array.isArray(builds) ? builds : []).map((b: any) => b.id);
  } catch (err) {
    console.warn(`Could not fetch Paper builds for ${gameVersion}:`, err);
    return [];
  }
}

export interface LoaderInstallerInfo {
  loaderVersion: string;
  installerUrl: string;
  installerFileName: string;
}

export async function fetchForgeInstaller(gameVersion: string): Promise<LoaderInstallerInfo | null> {
  try {
    const res = await fetch('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json');
    if (!res.ok) throw new Error('Failed to fetch Forge promotions');
    const data = await res.json();
    const build = data?.promos?.[`${gameVersion}-recommended`] || data?.promos?.[`${gameVersion}-latest`];
    if (!build) return null;
    const forgeVersion = `${gameVersion}-${build}`;
    return {
      loaderVersion: forgeVersion,
      installerUrl: `https://maven.minecraftforge.net/net/minecraftforge/forge/${forgeVersion}/forge-${forgeVersion}-installer.jar`,
      installerFileName: `forge-${forgeVersion}-installer.jar`
    };
  } catch (err) {
    console.warn(`Could not resolve Forge installer for ${gameVersion}:`, err);
    return null;
  }
}

export async function fetchNeoForgeInstaller(gameVersion: string): Promise<LoaderInstallerInfo | null> {
  try {
    if (gameVersion === '1.20.1') {
      const res = await fetch('https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/forge');
      if (!res.ok) throw new Error('Failed to fetch NeoForge legacy versions');
      const data = await res.json();
      const matches: string[] = (data?.versions || []).filter((v: string) => v.startsWith('1.20.1-'));
      if (matches.length === 0) return null;
      const stable = matches.filter(v => !v.includes('-beta') && !v.includes('-alpha'));
      const ver = stable.length > 0 ? stable[stable.length - 1] : matches[matches.length - 1];
      return {
        loaderVersion: ver,
        installerUrl: `https://maven.neoforged.net/releases/net/neoforged/forge/${ver}/forge-${ver}-installer.jar`,
        installerFileName: `forge-${ver}-installer.jar`
      };
    }

    const res = await fetch('https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge');
    if (!res.ok) throw new Error('Failed to fetch NeoForge versions');
    const data = await res.json();
    const parts = gameVersion.split('.');
    const prefix =
      parts[0] === '1' && parts.length >= 2
        ? `${parts[1]}.${parts[2] || '0'}.`
        : `${parts[0]}.${parts[1] || '0'}.${parts[2] || '0'}.`;

    const matches: string[] = (data?.versions || []).filter((v: string) => v.startsWith(prefix));
    if (matches.length === 0) return null;
    const stable = matches.filter(v => !v.includes('-beta') && !v.includes('-alpha'));
    const ver = stable.length > 0 ? stable[stable.length - 1] : matches[matches.length - 1];
    return {
      loaderVersion: ver,
      installerUrl: `https://maven.neoforged.net/releases/net/neoforged/neoforge/${ver}/neoforge-${ver}-installer.jar`,
      installerFileName: `neoforge-${ver}-installer.jar`
    };
  } catch (err) {
    console.warn(`Could not resolve NeoForge installer for ${gameVersion}:`, err);
    return null;
  }
}

export function getFabricServerDownloadUrl(
  gameVersion: string,
  loaderVersion: string,
  installerVersion: string = '1.0.1'
): string {
  // Fabric provides direct installer server jar!
  // Format: https://meta.fabricmc.net/v2/versions/loader/{game_version}/{loader_version}/{installer_version}/server/jar
  return `https://meta.fabricmc.net/v2/versions/loader/${gameVersion}/${loaderVersion}/${installerVersion}/server/jar`;
}

export function getPaperServerDownloadUrl(gameVersion: string, build: number): string {
  return `https://api.papermc.io/v2/projects/paper/versions/${gameVersion}/builds/${build}/downloads/paper-${gameVersion}-${build}.jar`;
}

export function getPurpurServerDownloadUrl(gameVersion: string): string {
  return `https://api.purpurmc.org/v2/purpur/${gameVersion}/latest/download`;
}

export async function getVanillaServerDownloadUrl(gameVersion: string): Promise<string | null> {
  try {
    const versions = await fetchMinecraftVersions();
    const target = versions.find(v => v.id === gameVersion);
    if (!target || !target.url) return null;
    const res = await fetch(target.url);
    const data = await res.json();
    return data.downloads?.server?.url || null;
  } catch (err) {
    console.error('Failed to get vanilla server jar url:', err);
    return null;
  }
}

export interface RequiredJavaInfo {
  major: number;
  name: string;
  reason: string;
  downloadUrl: string;
}

export function getRequiredJavaVersion(mcVersion: string): RequiredJavaInfo {
  const clean = (mcVersion || '').trim().toLowerCase();

  // 1. Check for 26.x or snapshots for 26w... or 25w... (requires Java 25, class version 69.0)
  if (clean.startsWith('26') || clean.startsWith('25') || clean.startsWith('1.25')) {
    return {
      major: 25,
      name: 'Java 25 (LTS)',
      reason: 'Minecraft 26+ snapshots require Java 25 (class file version 69.0)',
      downloadUrl: 'https://learn.microsoft.com/en-us/java/openjdk/download'
    };
  }

  // 2. Parse semver like 1.20.5 or 1.21.x
  const parts = clean.split('.').map(p => parseInt(p, 10));
  if (parts.length >= 2 && parts[0] === 1) {
    const minor = parts[1];
    const patch = parts[2] || 0;

    // 1.20.5 and 1.21+ require Java 21 (class 65.0)
    if (minor > 20 || (minor === 20 && patch >= 5)) {
      return {
        major: 21,
        name: 'Java 21 (LTS)',
        reason: 'Minecraft 1.20.5+ requires Java 21 (class file version 65.0)',
        downloadUrl: 'https://adoptium.net/temurin/releases/?version=21'
      };
    }

    // 1.18 - 1.20.4 require Java 17 (class 61.0)
    if (minor >= 18) {
      return {
        major: 17,
        name: 'Java 17 (LTS)',
        reason: 'Minecraft 1.18 – 1.20.4 requires Java 17 (class file version 61.0)',
        downloadUrl: 'https://adoptium.net/temurin/releases/?version=17'
      };
    }

    // 1.17 requires Java 16
    if (minor === 17) {
      return {
        major: 16,
        name: 'Java 16+',
        reason: 'Minecraft 1.17 requires Java 16+ (class file version 60.0)',
        downloadUrl: 'https://adoptium.net/temurin/releases/?version=17'
      };
    }

    // <= 1.16.5 requires Java 8 (class 52.0)
    return {
      major: 8,
      name: 'Java 8',
      reason: 'Minecraft 1.16.5 and older requires Java 8 (class file version 52.0)',
      downloadUrl: 'https://adoptium.net/temurin/releases/?version=8'
    };
  }

  // Fallback to modern standard Java 21
  return {
    major: 21,
    name: 'Java 21 (LTS)',
    reason: 'Modern Minecraft standard runtime',
    downloadUrl: 'https://adoptium.net/temurin/releases/?version=21'
  };
}
