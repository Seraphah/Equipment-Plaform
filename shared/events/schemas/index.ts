import { EventSchema } from '../src/types.js';

// Import all schema JSON files
import catalogEquipmentCreated from './catalog.equipment.created.json' assert { type: 'json' };
import salesDealInitiated from './sales.deal.initiated.json' assert { type: 'json' };

export const defaultSchemas: EventSchema[] = [
  catalogEquipmentCreated as EventSchema,
  salesDealInitiated as EventSchema
];

export function loadDefaultSchemas(): EventSchema[] {
  return defaultSchemas;
}