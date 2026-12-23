import { defineStore } from 'pinia';
import { storageKey } from '../services/demoMode';
import { cartLimit } from '../services/stock';
import { maxOptionsOf, optionLabel, optionsOf, sortOptions, unitOf } from '../services/productExtras';

const cartKey = storageKey('cart_items');

// Cada renglón del carrito es un producto, o un producto con sus sabores si tiene opciones.
export const lineKey = (productId, option) => (option ? `${productId}|${option}` : productId);

// Los carritos guardados antes de poder elegir varios tienen un solo sabor en `option`.
export const chosenOptions = item => item.options ?? (item.option ? [item.option] : []);

function readItems() {
  try {
    const items = JSON.parse(localStorage.getItem(cartKey));
    return Array.isArray(items) ? items.map(item => ({ ...item, key: item.key ?? item.id })) : [];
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
    // Lo que se vende por litro cuenta como un producto, no como N litros.
    totalCount: state => state.items.reduce((total, item) => total + (item.unit === 'litro' ? 1 : item.quantity), 0),
    totalAmount: state => state.items.reduce((total, item) => total + item.price * item.quantity, 0),
    isProductInCart: state => productId => state.items.some(item => item.id === productId),
    getItemQuantity: state => key => state.items.find(item => item.key === key)?.quantity ?? 0,
    // El tope de unidades es por producto, sumando todos sus sabores.
    productQuantity: state => productId => state.items.reduce((total, item) => total + (item.id === productId ? item.quantity : 0), 0)
  },

  actions: {
    addItem(product, chosen = []) {
      const availableStock = cartLimit(product);
      if (!(availableStock > 0)) return;

      const options = sortOptions(product, chosen);
      const option = optionLabel(options);
      const key = lineKey(product.id, option);
      const canAdd = this.productQuantity(product.id) < availableStock;
      const item = this.items.find(item => item.key === key);
      if (item) {
        item.availableStock = availableStock;
        item.price = product.price;
        if (canAdd) item.quantity++;
      } else if (canAdd) {
        const line = { key, id: product.id, name: product.name, price: product.price, quantity: 1, availableStock };
        if (option) Object.assign(line, { option, options });
        if (unitOf(product) !== 'unidad') line.unit = unitOf(product);
        this.items.push(line);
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
          item.unit = unitOf(product) === 'unidad' ? undefined : unitOf(product);
          const chosen = chosenOptions(item);
          item.optionChanged = optionsOf(product).length
            ? !chosen.length || chosen.length > maxOptionsOf(product) || chosen.some(option => !optionsOf(product).includes(option))
            : chosen.length > 0;
        } else if (completeCatalog) {
          item.availableStock = 0;
        }
      }
      this.saveToStorage();
    },

    removeItem(key) {
      this.items = this.items.filter(item => item.key !== key);
      this.saveToStorage();
    },

    updateQuantity(key, delta) {
      const item = this.items.find(item => item.key === key);
      if (!item) return;

      const quantity = item.quantity + delta;
      if (delta > 0 && (item.availableStock == null || this.productQuantity(item.id) + delta > item.availableStock)) return;

      if (quantity <= 0) {
        this.removeItem(key);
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
