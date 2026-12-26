import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore, usedPanel } from '../stores/auth'
import { demoUrl, isDemo } from '../services/demoMode'
import { savesOrders, usesAmplify } from '../services/amplifyMode'

import PublicLayout from '../layouts/PublicLayout.vue'
import { canManageUsers } from '../services/roles';
import AdminLayout from '../layouts/AdminLayout.vue'
import { installAdminBack } from '../services/adminBack'

const router = createRouter({
  history: createWebHistory(isDemo ? demoUrl : import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: PublicLayout,
      children: [
        { path: '', name: 'home', component: () => import('../views/public/HomeView.vue') },
        { path: 'products/:id', name: 'product-detail', component: () => import('../views/public/ProductDetailView.vue') },
        { path: 'mis-pedidos', name: 'my-orders', component: () => import('../views/public/MyOrdersView.vue') },
        { path: 'pedido/:token', name: 'order-tracking', component: () => import('../views/public/OrderTrackingView.vue') }
      ]
    },
    {
      path: '/admin',
      component: AdminLayout,
      meta: { requiresAuth: true },
      children: [
        { path: '', name: 'admin-dashboard', component: () => import('../views/admin/DashboardView.vue') },
        ...(savesOrders ? [{ path: 'orders', name: 'shop-orders', component: () => import('../views/admin/OrdersView.vue') }] : []),
        { path: 'categories', name: 'admin-categories', component: () => import('../views/admin/CategoriesView.vue') },
        { path: 'brands', name: 'admin-brands', component: () => import('../views/admin/BrandsView.vue') },
        { path: 'products', name: 'admin-products', component: () => import('../views/admin/ProductsView.vue') },
        { path: 'products/new', name: 'admin-products-new', component: () => import('../views/admin/ProductFormView.vue') },
        { path: 'products/:id/edit', name: 'admin-products-edit', component: () => import('../views/admin/ProductFormView.vue') },
        { path: 'suppliers', name: 'admin-suppliers', component: () => import('../views/admin/SuppliersView.vue') },
        { path: 'settings', name: 'admin-settings', component: () => import('../views/admin/SettingsView.vue') },
        { 
          path: 'users', 
          name: 'admin-users', 
          component: usesAmplify ? () => import('../views/admin/AmplifyUsersView.vue') : () => import('../views/admin/UsersView.vue'),
          beforeEnter: (to, from, next) => {
             const authStore = useAuthStore()
             if (!canManageUsers(authStore.user?.role)) {
                next({ name: 'admin-dashboard' })
             } else {
                next()
             }
          }
        }
      ]
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
      meta: { requiresGuest: true }
    }
  ]
})

router.beforeEach(async (to, from, next) => {
  if (isDemo) return next(to.name === 'login' ? { name: 'admin-products' } : undefined)
  const authStore = useAuthStore()
  const needsSession = to.meta.requiresAuth || to.meta.requiresGuest
  if (needsSession) await authStore.restoreSession()
  // En la tienda la sesión solo sirve para mostrar el acceso al panel: no demora la página.
  else if (usedPanel()) authStore.restoreSession()
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next({ name: 'login' })
  } else if (to.meta.requiresGuest && authStore.isAuthenticated) {
    next({ name: 'admin-dashboard' })
  } else {
    next()
  }
})

installAdminBack(router)

export default router
