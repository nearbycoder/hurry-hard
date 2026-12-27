// Quality tiers. The game starts on a guess and moves if frames run long.
export const tiers = {
  high: { name: 'high', scale: 1, maxPixels: 3.7e6, samples: 4, fxaa: false, mirror: .6, shadow: 2048, shadowTaps: 14, ao: 12, lens: true, iceLayers: 8, mirrorTaps: 7, aurora: 30, sky: 2048, skyEvery: 2, ice: 1024, ahead: 2600, crowdDetail: 1, motes: 1 },
  medium: { name: 'medium', scale: .85, maxPixels: 2.0e6, samples: 2, fxaa: false, mirror: .45, shadow: 1536, shadowTaps: 8, ao: 7, lens: true, iceLayers: 6, mirrorTaps: 5, aurora: 20, sky: 1536, skyEvery: 3, ice: 1024, ahead: 2200, crowdDetail: .7, motes: .6 },
  low: { name: 'low', scale: .72, maxPixels: 1.05e6, samples: 0, fxaa: true, mirror: .36, shadow: 1024, shadowTaps: 4, ao: 0, lens: false, iceLayers: 4, mirrorTaps: 3, aurora: 14, sky: 1024, skyEvery: 4, ice: 512, ahead: 1500, crowdDetail: .4, motes: .35 },
}
