import { MediaPurposeCodes } from '../types/index.js';

export class PurposeRegistry {
  constructor() {
    this.purposes = this.initializePurposes();
    this.categoryRequirements = this.initializeCategoryRequirements();
  }

  initializePurposes() {
    return {
      [MediaPurposeCodes.FRONT_LEFT]: {
        code: MediaPurposeCodes.FRONT_LEFT,
        label: 'Front Left Corner',
        description: 'Photo taken from front left corner showing left side and front',
        required: true,
        order: 1,
        category: 'all',
        captureGuidance: {
          sampleImageUrl: '/samples/front_left.jpg',
          instructions: [
            'Stand at 45-degree angle to machine',
            'Include entire machine in frame',
            'Ensure good lighting on both front and left side',
            'Keep horizon level'
          ],
          cameraSettings: {
            orientation: 'landscape',
            flash: 'auto',
            gridLines: true
          },
          commonMistakes: [
            'Too close - machine cut off',
            'Poor angle - too much front or side',
            'Shadows obscuring details'
          ],
          idealConditions: {
            lighting: 'natural daylight',
            background: 'clear, uncluttered',
            distance: '15-25 feet from machine'
          }
        }
      },
      
      [MediaPurposeCodes.FRONT_RIGHT]: {
        code: MediaPurposeCodes.FRONT_RIGHT,
        label: 'Front Right Corner',
        description: 'Photo taken from front right corner showing right side and front',
        required: true,
        order: 2,
        category: 'all',
        captureGuidance: {
          sampleImageUrl: '/samples/front_right.jpg',
          instructions: [
            'Stand at 45-degree angle to machine',
            'Include entire machine in frame',
            'Ensure good lighting on both front and right side',
            'Keep horizon level'
          ],
          cameraSettings: {
            orientation: 'landscape',
            flash: 'auto',
            gridLines: true
          },
          commonMistakes: [
            'Too close - machine cut off',
            'Poor angle - too much front or side',
            'Shadows obscuring details'
          ],
          idealConditions: {
            lighting: 'natural daylight',
            background: 'clear, uncluttered',
            distance: '15-25 feet from machine'
          }
        }
      },

      [MediaPurposeCodes.REAR_LEFT]: {
        code: MediaPurposeCodes.REAR_LEFT,
        label: 'Rear Left Corner',
        description: 'Photo taken from rear left corner',
        required: true,
        order: 3,
        category: 'all',
        captureGuidance: this.createStandardGuidance('rear_left')
      },

      [MediaPurposeCodes.REAR_RIGHT]: {
        code: MediaPurposeCodes.REAR_RIGHT,
        label: 'Rear Right Corner',
        description: 'Photo taken from rear right corner',
        required: true,
        order: 4,
        category: 'all',
        captureGuidance: this.createStandardGuidance('rear_right')
      },

      [MediaPurposeCodes.OPERATOR_STATION]: {
        code: MediaPurposeCodes.OPERATOR_STATION,
        label: 'Operator Station/Cab',
        description: 'Interior view of operator station showing controls and seat',
        required: true,
        order: 5,
        category: 'all',
        captureGuidance: {
          sampleImageUrl: '/samples/operator_station.jpg',
          instructions: [
            'Open cab door fully',
            'Capture seat, controls, and dashboard',
            'Use flash if needed for interior',
            'Include hour meter in frame if visible'
          ],
          cameraSettings: {
            orientation: 'portrait',
            flash: 'on',
            gridLines: false
          },
          commonMistakes: [
            'Too dark - interior not visible',
            'Glare on glass surfaces',
            'Controls not clearly visible'
          ],
          idealConditions: {
            lighting: 'flash or bright daylight',
            background: 'N/A',
            distance: '3-5 feet from seat'
          }
        }
      },

      [MediaPurposeCodes.SERIAL_PLATE]: {
        code: MediaPurposeCodes.SERIAL_PLATE,
        label: 'Serial Number Plate',
        description: 'Close-up of serial number plate',
        required: true,
        order: 6,
        category: 'all',
        captureGuidance: {
          sampleImageUrl: '/samples/serial_plate.jpg',
          instructions: [
            'Get close enough to read all text clearly',
            'Ensure plate is clean and readable',
            'Avoid glare on metal plate',
            'Include entire plate in frame'
          ],
          cameraSettings: {
            orientation: 'auto',
            flash: 'off',
            macro: true
          },
          commonMistakes: [
            'Too far - text not readable',
            'Glare making text illegible',
            'Partial plate in frame'
          ],
          idealConditions: {
            lighting: 'indirect light',
            background: 'N/A',
            distance: '1-2 feet from plate'
          }
        }
      },

      [MediaPurposeCodes.HOUR_METER]: {
        code: MediaPurposeCodes.HOUR_METER,
        label: 'Hour Meter Reading',
        description: 'Clear photo of hour meter showing current hours',
        required: true,
        order: 7,
        category: 'all',
        captureGuidance: {
          sampleImageUrl: '/samples/hour_meter.jpg',
          instructions: [
            'Ensure meter display is clearly readable',
            'Avoid glare on display',
            'Include entire meter in frame',
            'Turn on machine if needed to illuminate display'
          ],
          cameraSettings: {
            orientation: 'auto',
            flash: 'off',
            macro: true
          },
          commonMistakes: [
            'Display not illuminated',
            'Glare obscuring numbers',
            'Blurry due to camera shake'
          ],
          idealConditions: {
            lighting: 'display backlight on',
            background: 'N/A',
            distance: '6-12 inches from display'
          }
        }
      },

      [MediaPurposeCodes.BUCKET_TEETH]: {
        code: MediaPurposeCodes.BUCKET_TEETH,
        label: 'Bucket Teeth Condition',
        description: 'Close-up showing bucket teeth wear',
        required: false,
        order: 8,
        category: 'excavator',
        captureGuidance: this.createSpecializedGuidance('bucket_teeth')
      },

      [MediaPurposeCodes.TRACK_CONDITION]: {
        code: MediaPurposeCodes.TRACK_CONDITION,
        label: 'Track/Undercarriage',
        description: 'Track pads and undercarriage condition',
        required: false,
        order: 9,
        category: 'excavator',
        captureGuidance: this.createSpecializedGuidance('track_condition')
      },

      [MediaPurposeCodes.TIRE_TREAD]: {
        code: MediaPurposeCodes.TIRE_TREAD,
        label: 'Tire Tread Depth',
        description: 'Close-up of tire showing tread condition',
        required: false,
        order: 8,
        category: 'wheelLoader',
        captureGuidance: this.createSpecializedGuidance('tire_tread')
      }
    };
  }

  initializeCategoryRequirements() {
    return {
      excavator: [
        MediaPurposeCodes.FRONT_LEFT,
        MediaPurposeCodes.FRONT_RIGHT,
        MediaPurposeCodes.REAR_LEFT,
        MediaPurposeCodes.REAR_RIGHT,
        MediaPurposeCodes.OPERATOR_STATION,
        MediaPurposeCodes.SERIAL_PLATE,
        MediaPurposeCodes.HOUR_METER,
        MediaPurposeCodes.BUCKET_TEETH,
        MediaPurposeCodes.TRACK_CONDITION
      ],
      wheelLoader: [
        MediaPurposeCodes.FRONT_LEFT,
        MediaPurposeCodes.FRONT_RIGHT,
        MediaPurposeCodes.REAR_LEFT,
        MediaPurposeCodes.REAR_RIGHT,
        MediaPurposeCodes.OPERATOR_STATION,
        MediaPurposeCodes.SERIAL_PLATE,
        MediaPurposeCodes.HOUR_METER,
        MediaPurposeCodes.BUCKET_EDGE,
        MediaPurposeCodes.TIRE_TREAD
      ],
      dozer: [
        MediaPurposeCodes.FRONT_LEFT,
        MediaPurposeCodes.FRONT_RIGHT,
        MediaPurposeCodes.REAR_LEFT,
        MediaPurposeCodes.REAR_RIGHT,
        MediaPurposeCodes.OPERATOR_STATION,
        MediaPurposeCodes.SERIAL_PLATE,
        MediaPurposeCodes.HOUR_METER,
        MediaPurposeCodes.BLADE_EDGE,
        MediaPurposeCodes.TRACK_CONDITION
      ],
      crane: [
        MediaPurposeCodes.FRONT_LEFT,
        MediaPurposeCodes.FRONT_RIGHT,
        MediaPurposeCodes.REAR_LEFT,
        MediaPurposeCodes.REAR_RIGHT,
        MediaPurposeCodes.OPERATOR_STATION,
        MediaPurposeCodes.SERIAL_PLATE,
        MediaPurposeCodes.HOUR_METER,
        MediaPurposeCodes.BOOM_EXTENSION,
        MediaPurposeCodes.HOOK_BLOCK,
        MediaPurposeCodes.LOAD_CHART
      ],
      default: [
        MediaPurposeCodes.FRONT_LEFT,
        MediaPurposeCodes.FRONT_RIGHT,
        MediaPurposeCodes.REAR_LEFT,
        MediaPurposeCodes.REAR_RIGHT,
        MediaPurposeCodes.OPERATOR_STATION,
        MediaPurposeCodes.SERIAL_PLATE,
        MediaPurposeCodes.HOUR_METER
      ]
    };
  }

  createStandardGuidance(angle) {
    return {
      sampleImageUrl: `/samples/${angle}.jpg`,
      instructions: [
        'Stand at 45-degree angle to machine',
        'Include entire machine in frame',
        'Ensure good lighting',
        'Keep horizon level'
      ],
      cameraSettings: {
        orientation: 'landscape',
        flash: 'auto',
        gridLines: true
      },
      commonMistakes: [
        'Machine partially cut off',
        'Poor lighting or shadows',
        'Tilted horizon'
      ],
      idealConditions: {
        lighting: 'natural daylight',
        background: 'clear',
        distance: '15-25 feet'
      }
    };
  }

  createSpecializedGuidance(type) {
    const guides = {
      bucket_teeth: {
        sampleImageUrl: `/samples/${type}.jpg`,
        instructions: [
          'Position bucket at ground level',
          'Get close to show tooth wear clearly',
          'Include all teeth in frame',
          'Clean excess dirt if needed'
        ],
        cameraSettings: {
          orientation: 'landscape',
          flash: 'auto',
          macro: false
        },
        commonMistakes: [
          'Too far to see wear detail',
          'Bucket positioned too high',
          'Excessive dirt obscuring teeth'
        ],
        idealConditions: {
          lighting: 'natural daylight',
          background: 'ground/concrete',
          distance: '3-6 feet'
        }
      },
      track_condition: {
        sampleImageUrl: `/samples/${type}.jpg`,
        instructions: [
          'Show track pad wear pattern',
          'Include sprocket if possible',
          'Check both tracks',
          'Look for missing pads or damage'
        ],
        cameraSettings: {
          orientation: 'landscape',
          flash: 'off',
          gridLines: false
        },
        commonMistakes: [
          'Not showing wear pattern',
          'Too dark under machine',
          'Missing damage areas'
        ],
        idealConditions: {
          lighting: 'bright daylight',
          background: 'N/A',
          distance: '2-4 feet'
        }
      },
      tire_tread: {
        sampleImageUrl: `/samples/${type}.jpg`,
        instructions: [
          'Show tread depth clearly',
          'Include sidewall condition',
          'Check for uneven wear',
          'Note any damage or repairs'
        ],
        cameraSettings: {
          orientation: 'portrait',
          flash: 'off',
          macro: false
        },
        commonMistakes: [
          'Not showing tread depth',
          'Missing sidewall damage',
          'Poor angle for wear pattern'
        ],
        idealConditions: {
          lighting: 'natural light',
          background: 'ground',
          distance: '2-3 feet'
        }
      }
    };

    return guides[type] || this.createStandardGuidance(type);
  }

  getPurposeByCode(code) {
    return this.purposes[code];
  }

  getPurposesForCategory(category) {
    const codes = this.categoryRequirements[category] || this.categoryRequirements.default;
    return codes.map(code => this.purposes[code]).filter(Boolean);
  }

  getRequiredPurposes(category) {
    return this.getPurposesForCategory(category).filter(p => p.required);
  }

  getOptionalPurposes(category) {
    return this.getPurposesForCategory(category).filter(p => !p.required);
  }

  validatePurposeCode(code) {
    return Object.values(MediaPurposeCodes).includes(code);
  }

  getSampleImageUrl(purposeCode) {
    const purpose = this.purposes[purposeCode];
    return purpose?.captureGuidance?.sampleImageUrl;
  }

  getCaptureGuidance(purposeCode) {
    const purpose = this.purposes[purposeCode];
    return purpose?.captureGuidance;
  }
}