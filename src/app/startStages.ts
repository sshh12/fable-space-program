/**
 * WHICH RENDER PACKAGES START BEFORE THE MENU PATH'S FIRST FRAME (stagedStart.ts; game.ts): those the title's
 * picture - the planet from the menu's orbit - is drawn with. Every other package starts behind the first frame.
 *
 *  - terrain: the globe's tiles (GPU time at the title 0.44 ms, run k2), and the land's and the regolith's BRDF
 *    chunks, which the core's lighting pass includes.
 *  - ocean: NOT BY ITS PASSES (0.00 ms from the menu's orbit) BUT BY ITS CHUNK: its start replaces `brdf_water`,
 *    which the core's deferred lighting includes - the sea of the title's planet is lit with it. Started behind
 *    the first frame it would rebuild the core's lighting pipeline in a frame and change the sea under the title.
 *  - sky: the stars' catalogue and the light probe the planet is lit by (0.05 ms).
 *  - atmosphere: the air and the cloud deck (1.52 ms).
 *
 * THE RULE THIS LIST IS HELD TO (tests/unit/app/startStages.test.ts reads the packages' sources): a package of
 * the second stage registers no shader chunk that the core or a package of the first stage registers or
 * includes. Such a chunk, registered behind the first frame, makes every pipeline that includes it not current:
 * the title's picture would lose that pipeline's passes, or build it anew inside a frame. A package that needs
 * to replace such a chunk belongs in this list.
 *
 * No import: the test reads this module without the renderer.
 */
export const TITLE_PICTURE_PACKAGES: readonly string[] = ['terrain', 'ocean', 'sky', 'atmosphere'];

/** True for a package whose features start before the menu path's first frame. */
export const startsBeforeFirstFrame = (pkg: string): boolean => TITLE_PICTURE_PACKAGES.includes(pkg);
