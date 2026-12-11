# Almacén Montt en Amplify Gen 3

La cuenta de AWS y la suscripción de Amplify son planes separados. La prueba usa Amplify Basic, Vue/Vite, PostgreSQL y la API de Amplify. Las fotos de la prueba se comprimen y guardan como JPEG, hasta 240 KiB por producto.

## Despliegue de prueba

Amplify despliega automáticamente cada push a `almacen-mont-amplify`. La raíz de la app en Amplify es la del repositorio, donde están `amplify.jsonc` y `migrations/`. Para desplegar manualmente desde esa raíz con AWS CLI v2 actualizado y una sesión de la cuenta de la tienda:

```powershell
aws login --profile almacen-mont --region us-east-2
aws amplifygen3 deploy --env production --profile almacen-mont --region us-east-2
```

Para cargar los productos ficticios en una base de pruebas vacía, usar `aws amplifygen3 backend seed --file frontend/amplify-seed.sql` con el entorno correspondiente.

Para crear una cuenta del panel, usar `aws amplifygen3 backend user create --email CORREO --email-verified --env production --profile almacen-mont --region us-east-2`. El comando solicita su contraseña sin imprimirla. Obtener el identificador con `aws amplifygen3 backend user get --email CORREO --env production --profile almacen-mont --region us-east-2` y habilitar el primer acceso administrador.

```sql
insert into mont_private.staff (user_id, role) values ('ID_DE_AMPLIFY', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Ejecutar ese SQL mediante `aws amplifygen3 db query` sobre el mismo entorno. Las cuentas siguientes se crean en Amplify y reciben su rol desde Usuarios en el panel. La app detecta el backend asignado mediante `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Los pedidos se guardan en esa base y el stock se descuenta al confirmar desde el panel.

La ruta `/demo/` sigue siendo una simulación local. Para comprobar el piloto compartido, usar la portada del sitio de Amplify, hacer un pedido desde un navegador y confirmarlo en otro con la cuenta del panel.
