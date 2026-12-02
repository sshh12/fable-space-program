/**
 * A RECORDED calibration (capability-settings' CalibrationResult of src/bench/calibration.ts, as its browser spec
 * wrote it to out/capability-settings/calibration.json, entry "reference"): the reference machine (RTX 5090, Ryzen 9
 * 9950X3D, 2560 x 1440, Chrome 157), the four shots flown at Ultra, 27.7 s. A store fixture, as the menu's ships
 * and lobby are: the shell lab's Settings screen starts from it so that its rows carry MEASURED costs through
 * capability-settings' own model. The game's own start reads the record of the player's machine instead
 * (app-integration-1); nothing here is used outside a lab or a test. src/core imports nothing of src/bench, so
 * the result is plain data here and its user gives it its type.
 */

/** Wall time the recording was made at, ms since the Unix epoch. */
export const RECORDED_CALIBRATION_WALL_MS = 1796182661162;

/** The recorded result, as written. */
export const RECORDED_CALIBRATION: unknown = {
  "outcome": "calibrated",
  "profile": {
    "pixelCap": 1000,
    "renderScaleMin": 0.6,
    "pixelFloor": 0.9,
    "interiorPixelMin": 2.4,
    "targetFps": 60,
    "levels": {
      "shadows": "ultra",
      "ambientOcclusion": "ultra",
      "terrain": "ultra",
      "clouds": "ultra",
      "atmosphere": "ultra",
      "effects": "ultra"
    }
  },
  "preset": "ultra",
  // The canvas the recording was measured on and solved for (a member of the result since capability-settings'
  // review 2, commit 23085bdf: the store takes no result without it). The recording's own log: 2560 x 1440.
  "displayPx": [2560, 1440],
  "predicted": {
    "pad-dawn": 6.102656,
    "liftoff": 6.510432,
    "leo-terminator": 1.996352,
    "cockpit": 2.45296
  },
  "predictedWorstMs": 6.510432,
  "limitMs": 9.35,
  "probe": {
    "seed": "high",
    "preset": "ultra",
    "start": "ultra",
    "gpuP95": 4.87584,
    "frames": 60
  },
  "shots": [
    {
      "shotId": "pad-dawn",
      "interior": false,
      "pixels": 3686400,
      "levels": {
        "shadows": "ultra",
        "ambientOcclusion": "ultra",
        "terrain": "ultra",
        "clouds": "ultra",
        "atmosphere": "ultra",
        "effects": "ultra"
      },
      "frames": 150,
      "gpuP95": 6.102656,
      "gpuMean": 5.685436,
      "groups": {
        "fixed": 0.984419,
        "clouds": 1.067872,
        "atmosphere": 0.6044,
        "effects": 0.423596,
        "shadows": 0.837939,
        "terrain": 1.68941,
        "ambientOcclusion": 0.0778
      },
      "cpuP95": 4.6,
      "perPass": true
    },
    {
      "shotId": "liftoff",
      "interior": false,
      "pixels": 3686400,
      "levels": {
        "shadows": "ultra",
        "ambientOcclusion": "ultra",
        "terrain": "ultra",
        "clouds": "ultra",
        "atmosphere": "ultra",
        "effects": "ultra"
      },
      "frames": 240,
      "gpuP95": 6.510432,
      "gpuMean": 6.085628,
      "groups": {
        "fixed": 1.152882,
        "clouds": 1.066835,
        "atmosphere": 0.61729,
        "effects": 0.617449,
        "shadows": 0.834827,
        "terrain": 1.718825,
        "ambientOcclusion": 0.077521
      },
      "cpuP95": 9.27,
      "perPass": true
    },
    {
      "shotId": "leo-terminator",
      "interior": false,
      "pixels": 3686400,
      "levels": {
        "shadows": "ultra",
        "ambientOcclusion": "ultra",
        "terrain": "ultra",
        "clouds": "ultra",
        "atmosphere": "ultra",
        "effects": "ultra"
      },
      "frames": 150,
      "gpuP95": 1.996352,
      "gpuMean": 1.86399,
      "groups": {
        "fixed": 0.532354,
        "clouds": 0.585625,
        "atmosphere": 0.317497,
        "effects": 0.223419,
        "shadows": 0.042692,
        "terrain": 0.118466,
        "ambientOcclusion": 0.043937
      },
      "cpuP95": 2.685,
      "perPass": true
    },
    {
      "shotId": "cockpit",
      "interior": true,
      "pixels": 3686400,
      "levels": {
        "shadows": "ultra",
        "ambientOcclusion": "ultra",
        "terrain": "ultra",
        "clouds": "ultra",
        "atmosphere": "ultra",
        "effects": "ultra"
      },
      "frames": 150,
      "gpuP95": 2.45296,
      "gpuMean": 2.295825,
      "groups": {
        "fixed": 1.05727,
        "clouds": 0.406381,
        "atmosphere": 0.227885,
        "effects": 0.237063,
        "shadows": 0.086349,
        "terrain": 0.099603,
        "ambientOcclusion": 0.181274
      },
      "cpuP95": 2.96,
      "perPass": true
    }
  ],
  "confirm": {
    "measuredP95": 6.510432,
    "budgetMs": 11,
    "runs": 0,
    "reused": true,
    "steps": 0,
    "held": true,
    "resolved": "none"
  },
  "model": {
    "exponents": {
      "shadows": 0.35,
      "ambientOcclusion": 1,
      "terrain": 0.93,
      "clouds": 0.1,
      "atmosphere": 0.55,
      "effects": 0.5
    },
    "fixedExponent": 0.5,
    "refit": []
  },
  "belowMinimum": null,
  "cpuScore": 99.1,
  "cpu": {
    "frameP95Ms": 4.655,
    "simMs": 45.965,
    "probesMs": [
      51.92,
      49.755,
      47.105,
      45.965
    ]
  },
  "notes": [],
  "wallMs": 27708.74
};
