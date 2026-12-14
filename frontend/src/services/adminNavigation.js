import {
  BookmarkIcon, ClipboardDocumentListIcon, Cog6ToothIcon, HomeIcon, ShoppingBagIcon, Squares2X2Icon, TruckIcon, UsersIcon
} from '@heroicons/vue/24/outline';
import { isDemo } from './demoMode';
import { savesOrders } from './amplifyMode';
import { canManageUsers } from './roles';

// Secciones del panel: las usan el menú de la compu y los accesos del inicio.
export const adminSections = role => [
  { to: '/admin', label: 'Inicio', icon: HomeIcon },
  ...(savesOrders ? [{ to: '/admin/orders', label: 'Pedidos', icon: ClipboardDocumentListIcon }] : []),
  { to: '/admin/products', label: 'Productos', icon: ShoppingBagIcon },
  ...(!isDemo ? [
    { to: '/admin/categories', label: 'Categorías', icon: Squares2X2Icon },
    { to: '/admin/brands', label: 'Marcas', icon: BookmarkIcon },
    { to: '/admin/suppliers', label: 'Proveedores', icon: TruckIcon },
    ...(canManageUsers(role) ? [{ to: '/admin/users', label: 'Usuarios', icon: UsersIcon }] : [])
  ] : []),
  { to: '/admin/settings', label: 'Configuración', icon: Cog6ToothIcon }
];
