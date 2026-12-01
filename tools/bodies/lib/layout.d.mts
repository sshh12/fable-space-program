export function linkDir(target: string, at: string, links: string[]): void;
export function unlinkDir(at: string): void;
export function linksUnder(dir: string): string[];
export function removeLayout(work: string, links: readonly string[], removeTree?: (dir: string) => void): void;
