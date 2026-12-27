/** Story Mode cast. Ids are used in level data and saves: never rename them. */
import type { Text } from '../../types/story';

export interface StoryCharacter {
  id: string;
  name: string;
  role: Text;
}

export const CHARACTERS: Record<string, StoryCharacter> = {
  ada: { id: 'ada', name: 'Ada Delta', role: { en: 'Data engineer', es: 'Ingeniera de datos' } },
  nico: { id: 'nico', name: 'Nico', role: { en: "Owner, Nico's Bikes", es: "Dueño de Nico's Bikes" } },
  marta: { id: 'marta', name: 'Marta Ríos', role: { en: 'Accountant', es: 'Contadora' } },
  vale: { id: 'vale', name: 'Vale', role: { en: 'Runs the online shop', es: 'Maneja la tienda online' } },
  victor: { id: 'victor', name: 'Victor Ledger', role: { en: 'Principal Architect', es: 'Principal Architect' } },
  rulo: { id: 'rulo', name: 'Rulo', role: { en: 'Warehouse keeper', es: 'Encargado del depósito' } },
};

/** The name shown next to a line. The player's character goes by the player's name once they change it. */
export const speakerName = (c: StoryCharacter, playerName: string) => (c.id === 'ada' && playerName !== 'Ada' ? playerName : c.name);
