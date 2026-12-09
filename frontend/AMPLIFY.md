# Almacén Montt en Amplify Gen 3

La cuenta de AWS y la suscripción de Amplify son planes separados. La prueba usa Amplify Basic, Vue/Vite, PostgreSQL y la API de Amplify. Las fotos de la prueba se comprimen y guardan como JPEG, hasta 240 KiB por producto.

## Primer despliegue de prueba

Desde `frontend`, con AWS CLI v2 actualizado y una sesión autorizada de la cuenta de la tienda:

```powershell
aws login --profile almacen-mont --region us-east-1
aws amplifygen3 deploy --env preview --profile almacen-mont --region us-east-1
aws amplifygen3 backend seed --file amplify-seed.sql --env preview --profile almacen-mont --region us-east-1
```

Crear la cuenta del panel con `aws amplifygen3 backend user create --email CORREO --email-verified --env preview --profile almacen-mont --region us-east-1`. El comando solicita su contraseña sin imprimirla. Obtener el identificador de la cuenta con `aws amplifygen3 backend user get --email CORREO --env preview --profile almacen-mont --region us-east-1` y habilitar el primer acceso administrador en la base de pruebas.

```sql
insert into mont_private.staff (user_id, role) values ('ID_DE_AMPLIFY', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Ejecutar ese SQL mediante `aws amplifygen3 db query` sobre `preview`. Las cuentas siguientes se crean en Amplify y reciben su rol desde Usuarios en el panel. La propia app usa el backend asignado por el despliegue por medio de las variables `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Los pedidos sin cuenta se guardan en esa base y el stock se descuenta al confirmar desde el panel.

La ruta `/demo/` sigue siendo una simulación local. Para comprobar el piloto compartido, usar la portada del sitio de Amplify, hacer un pedido desde un navegador y confirmarlo en otro con la cuenta del panel.
