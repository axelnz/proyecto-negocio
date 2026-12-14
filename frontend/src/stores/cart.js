import { defineStore } from 'pinia';
import { storageKey } from '../services/demoMode';
import { cartLimit } from '../services/stock';

const cartKey = storageKey('cart_items');

function readItems() {
  try {
    const items = JSON.parse(localStorage.getItem(cartKey));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export const useCartStore = defineStore('cart', {
  state: () => ({
    items: readItems(),
    observations: ''
  }),

  getters: {
    totalCount: state => state.items.reduce((total, item) => total + item.quantity, 0),
    totalAmount: state => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
    isProductInCart: state => productId => state.items.some(item => item.id === productId),
    getItemQuantity: state => productId => state.items.find(item => item.id === productId)?.quantity ?? 0
  },

  actions: {
    addItem(product) {
      const availableStock = cartLimit(product);
      if (!(availableStock > 0)) return;

      const item = this.items.find(item => item.id === product.id);
      if (item) {
        item.availableStock = availableStock;
        item.price = product.price;
        if (item.quantity < availableStock) item.quantity++;
      } else {
        this.items.push({
          id: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
          availableStock
        });
      }
      this.saveToStorage();
    },

    refreshProducts(products, completeCatalog = false) {
      if (!this.items.length) return;
      const productsById = new Map(products.map(product => [product.id, product]));
      for (const item of this.items) {
        const product = productsById.get(item.id);
        if (product) {
          item.price = product.price;
          item.name = product.name;
          item.availableStock = cartLimit(product);
        } else if (completeCatalog) {
          item.availableStock = 0;
        }
      }
      this.saveToStorage();
    },

    removeItem(productId) {
      this.items = this.items.filter(item => item.id !== productId);
      this.saveToStorage();
    },

    updateQuantity(productId, delta) {
      const item = this.items.find(item => item.id === productId);
      if (!item) return;

      const quantity = item.quantity + delta;
      if (delta > 0 && (item.availableStock == null || quantity > item.availableStock)) return;

      if (quantity <= 0) {
        this.removeItem(productId);
      } else {
        item.quantity = quantity;
        this.saveToStorage();
      }
    },

    clearCart() {
      this.items = [];
      this.observations = '';
      this.saveToStorage();
    },

    saveToStorage() {
      localStorage.setItem(cartKey, JSON.stringify(this.items));
    }
  }
});
