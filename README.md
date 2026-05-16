# Sistema de Gestión de Negocios

![Licencia](https://img.shields.io/badge/licencia-MIT-green)
![Estado](https://img.shields.io/badge/estado-En%20Desarrollo-orange)

Un sistema integral diseñado para facilitar la administración y el control de inventarios, ventas y flujo de caja en pequeños y medianos negocios.

## 🚀 Tecnologías

Este proyecto es una aplicación Full-Stack estructurada en dos partes:

### Frontend
- **Vue 3** (Composition API)
- **Vite** (Build Tool)
- **Tailwind CSS** (Framework de diseño)
- **Pinia** (Manejo de estado global)
- **Vue Router** (Enrutamiento)

### Backend
- **Node.js** con **Express**
- **MySQL2** (Base de datos relacional)
- **JWT** (Autenticación y Autorización)
- **Bcrypt.js** (Cifrado de contraseñas)
- **Helmet & Rate Limit** (Seguridad de producción)

## 📦 Funcionalidades Principales

- **Gestión de Inventario**: Control completo de productos, categorías y marcas.
- **Proveedores**: Administración del directorio de proveedores.
- **Roles y Permisos**: Accesos diferenciados (Ej. Administrador vs Empleado).
- **Dashboard**: Resumen en tiempo real de operaciones y métricas clave.

## 🛠️ Instalación y Configuración Local

Sigue estos pasos para levantar el entorno de desarrollo local.

### 1. Clonar el repositorio
```bash
git clone https://github.com/tu-usuario/proyecto-negocio.git
cd proyecto-negocio
```

### 2. Configurar la Base de Datos
- Asegúrate de tener MySQL corriendo.
- Crea una base de datos local (ej. `proyecto_negocio`).
- Ejecuta los scripts ubicados en `backend/database/schema.sql` y `backend/database/run-seed.js` para crear las tablas y rellenar datos base.

### 3. Configuración del Backend
```bash
cd backend
npm install
```
Renombra el archivo `.env.example` a `.env` y ajusta las credenciales de tu base de datos:
```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=proyecto_negocio
JWT_SECRET=tu_secreto_super_seguro
```
Luego inicia el servidor:
```bash
npm run dev
```

### 4. Configuración del Frontend
```bash
cd ../frontend
npm install
```
Renombra el archivo `.env.example` a `.env` y asegúrate de apuntar a la URL local del backend:
```env
VITE_API_URL=http://localhost:3000/api
```
Inicia la aplicación de Vue:
```bash
npm run dev
```

## 🔒 Seguridad

Para detalles sobre cómo reportar vulnerabilidades, revisa nuestra [Política de Seguridad](SECURITY.md).

## 📄 Licencia

Distribuido bajo la Licencia MIT. Consulta el archivo `LICENSE` si está disponible.
