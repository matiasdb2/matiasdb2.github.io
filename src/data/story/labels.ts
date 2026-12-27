/**
 * Spanish names of the boxes on the level diagrams. The designs are written in English; the canvas shows
 * them in the player's language, and the Spanish hints use the names from here.
 */
import type { Architecture } from '../../types';
import type { Locale } from '../../types/story';

export const LABELS_ES: Record<string, string> = {
  'Till export': 'Exportación de caja',
  'Stock export': 'Exportación de stock',
  'Online shop API': 'API de la tienda online',
  'Shop files': 'Archivos del negocio',
  'Load': 'Cargar',
  'Sales table': 'Tabla de ventas',
  'Raw data': 'Datos crudos',
  'Clean': 'Limpiar',
  'Clean data': 'Datos limpios',
  'Summarise': 'Resumir',
  'Daily totals': 'Totales diarios',
  'Daily job': 'Job diario',
  'Repair bookings API': 'API de reparaciones',
  'Check and clean': 'Revisar y limpiar',
  'Rejected rows': 'Filas rechazadas',
  'Supplier price list': 'Lista de precios del proveedor',
  'Prices and margins': 'Precios y márgenes',
  'Shop dashboard': 'Dashboard del negocio',
  'Website files': 'Archivos de la web',
  'Prepare': 'Preparar',
  'Visits by product': 'Visitas por producto',
  'Product search': 'Búsqueda de productos',
  'Online shop': 'Tienda online',
  'Orders to pack': 'Pedidos para preparar',
  'Warehouse screen': 'Pantalla del depósito',
  'Receive orders': 'Recibir pedidos',
  'Order events': 'Eventos de pedidos',
  'Raw orders': 'Pedidos crudos',
  'All orders': 'Todos los pedidos',
  'Sale dashboard': 'Dashboard del Hot Sale',
  'Daily pipeline': 'Pipeline diario',
  'Shop code': 'Código del negocio',
  'Test and deploy': 'Probar y desplegar',
  'Tests': 'Pruebas',
  'Shop bundle': 'Bundle del negocio',
  'Supplier API': 'API del proveedor',
  'Send orders': 'Enviar pedidos',
  'Customers': 'Clientes',
  'Shop screen': 'Pantalla del local',
};
const LABELS_EN = Object.fromEntries(Object.entries(LABELS_ES).map(([en, es]) => [es, en]));

/** "Till export · Palermo": the name of the place after the dot is not translated. */
const inWords = (label: string, names: Record<string, string>) => {
  const [name, ...place] = label.split(' · ');
  return [names[name] ?? name, ...place].join(' · ');
};

export const labelEs = (label: string) => inWords(label, LABELS_ES);

/** The design with the names of its boxes in this language, also when it was saved in the other one. Names the player wrote stay. */
export function relabel(arch: Architecture, locale: Locale): Architecture {
  const names = locale === 'es' ? LABELS_ES : LABELS_EN;
  return { ...arch, nodes: arch.nodes.map((n) => (n.label ? { ...n, label: inWords(n.label, names) } : n)) };
}
