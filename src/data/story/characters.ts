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
};
