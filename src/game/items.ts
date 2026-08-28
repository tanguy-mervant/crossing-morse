import type { ItemId } from '@/core/types';

export interface ItemDef {
  id: ItemId;
  label: string;
  /** Caractere fixe quand la ponctuation est activee. */
  punctuationChar: string;
  /** Ordre d'affichage dans l'inventaire vertical. */
  order: number;
}

export const ITEMS: readonly ItemDef[] = [
  { id: 'water', label: 'Eau', punctuationChar: ',', order: 0 },
  { id: 'food', label: 'Nourriture', punctuationChar: '.', order: 1 },
  { id: 'fist', label: 'Poing', punctuationChar: '?', order: 2 },
  { id: 'shield', label: 'Bouclier', punctuationChar: '/', order: 3 },
  { id: 'bandage', label: 'Bandage', punctuationChar: '=', order: 4 },
];

export const ITEM_IDS: readonly ItemId[] = ITEMS.map((item) => item.id);

export function getItem(id: ItemId): ItemDef {
  const found = ITEMS.find((item) => item.id === id);
  if (!found) throw new Error(`Item inconnu : ${id}`);
  return found;
}
